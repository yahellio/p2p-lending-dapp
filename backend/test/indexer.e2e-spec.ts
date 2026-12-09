import { type ChildProcess, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { TestingModule } from '@nestjs/testing';
import {
  type Abi,
  type Address,
  createPublicClient,
  createTestClient,
  createWalletClient,
  type Hex,
  http,
  maxUint256,
  zeroAddress,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { foundry } from 'viem/chains';
import { p2pLendingAbi } from '../src/chain/p2p-lending.abi.js';
import { IndexerService } from '../src/indexer/indexer.service.js';
import { DeadlineScheduler } from '../src/notifications/deadline.scheduler.js';
import { NotificationsGateway } from '../src/notifications/notifications.gateway.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { resetDatabase, testModule, USDC, WETH } from './support.js';

const RPC_URL = 'http://127.0.0.1:8546';
const CONTRACT = '0x5fbdb2315678afecb367f032d93f642f64180aa3';
const DAY = 86_400;

const deployer = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const lender = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
const borrower = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a');

const artifact = (name: string) => {
  const path = join(import.meta.dirname, '../../contracts/out', `${name}.sol`, `${name}.json`);
  const json = JSON.parse(readFileSync(path, 'utf8'));
  return { abi: json.abi as Abi, bytecode: json.bytecode.object as Hex };
};

const transport = http(RPC_URL);
const publicClient = createPublicClient({ chain: foundry, transport, pollingInterval: 50 });
const testClient = createTestClient({ chain: foundry, mode: 'anvil', transport });
const walletOf = (account: typeof lender) => createWalletClient({ account, chain: foundry, transport });
const tokenAbi = artifact('TestToken').abi;

async function send(account: typeof lender, address: Address, abi: Abi, functionName: string, args: unknown[]) {
  const hash = await walletOf(account).writeContract({ address, abi, functionName, args });
  await publicClient.waitForTransactionReceipt({ hash });
}

const lend = (account: typeof lender, functionName: string, args: unknown[]) =>
  send(account, CONTRACT, p2pLendingAbi, functionName, args);

async function startAnvil() {
  const anvil = spawn(join(homedir(), '.foundry', 'bin', 'anvil'), ['--port', '8546', '--silent']);
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      await publicClient.getBlockNumber();
      return anvil;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error('anvil did not start');
}

async function deployContracts() {
  const wallet = walletOf(deployer);
  const deploy = async (name: string, args: unknown[]) => {
    const { abi, bytecode } = artifact(name);
    const hash = await wallet.deployContract({ abi, bytecode, args });
    const { contractAddress } = await publicClient.waitForTransactionReceipt({ hash });
    return contractAddress!.toLowerCase();
  };
  return [
    await deploy('P2PLending', []),
    await deploy('TestToken', ['Test USDC', 'tUSDC', 6]),
    await deploy('TestToken', ['Test WETH', 'tWETH', 18]),
    await deploy('TestToken', ['Test WBTC', 'tWBTC', 8]),
  ];
}

describe('Indexer on a local chain', () => {
  let anvil: ChildProcess;
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let indexer: IndexerService;
  const pushed = vi.fn();

  const offer = (allowedBorrower: Address) =>
    lend(lender, 'createLoanOffer', [USDC, 1_000_000_000n, WETH, 10n ** 18n, 1000, BigInt(30 * DAY), allowedBorrower]);

  const statusOf = async (id: number) => (await prisma.loan.findUniqueOrThrow({ where: { id } })).status;

  const notificationsOf = (walletAddress: string) =>
    prisma.notification.findMany({ where: { user: { walletAddress } }, orderBy: { id: 'asc' } });

  beforeAll(async () => {
    anvil = await startAnvil();
    expect(await deployContracts()).toEqual([CONTRACT, USDC, WETH, '0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9']);

    for (const [account, token] of [
      [lender, USDC],
      [borrower, USDC],
      [borrower, WETH],
    ] as const) {
      await send(account, token, tokenAbi, 'mint', [account.address, 10n ** 30n]);
      await send(account, token, tokenAbi, 'approve', [CONTRACT, maxUint256]);
    }

    moduleRef = await testModule().overrideProvider(NotificationsGateway).useValue({ send: pushed }).compile();
    prisma = moduleRef.get(PrismaService);
    indexer = moduleRef.get(IndexerService);
    await resetDatabase(prisma);
    await prisma.user.createMany({
      data: [
        {
          email: 'lender@test.dev',
          passwordHash: '-',
          displayName: 'Lender',
          walletAddress: lender.address.toLowerCase(),
        },
        {
          email: 'borrower@test.dev',
          passwordHash: '-',
          displayName: 'Borrower',
          walletAddress: borrower.address.toLowerCase(),
        },
      ],
    });
  });

  afterAll(async () => {
    await moduleRef?.close();
    anvil?.kill();
  });

  it('indexes offers, acceptance and cancellation, and notifies the participants', async () => {
    await offer(borrower.address);
    await offer(zeroAddress);
    await lend(lender, 'cancelLoanOffer', [1n]);
    await lend(borrower, 'acceptLoan', [0n]);

    await indexer.sync();

    const loan = await prisma.loan.findUniqueOrThrow({ where: { id: 0 }, include: { events: true } });
    expect(loan).toMatchObject({
      status: 'ACTIVE',
      lender: lender.address.toLowerCase(),
      borrower: borrower.address.toLowerCase(),
      loanTokenAddress: USDC,
      rateBps: 1000,
    });
    expect(loan.principal.toString()).toBe('1000000000');
    expect(loan.repaymentAmount.toString()).toBe('1008219178');
    expect(loan.deadline).not.toBeNull();
    expect(loan.events.map((event) => event.type)).toEqual(['CREATED', 'ACCEPTED']);
    expect(await statusOf(1)).toBe('CANCELLED');

    const tokens = await prisma.token.findMany({ orderBy: { symbol: 'asc' } });
    expect(tokens.map((token) => [token.symbol, token.decimals])).toEqual([
      ['tUSDC', 6],
      ['tWBTC', 8],
      ['tWETH', 18],
    ]);

    expect((await notificationsOf(borrower.address.toLowerCase())).map((n) => n.type)).toEqual(['OFFER_RECEIVED']);
    expect((await notificationsOf(lender.address.toLowerCase())).map((n) => n.type)).toEqual(['OFFER_ACCEPTED']);
    expect(pushed).toHaveBeenCalledTimes(2);
  });

  it('does not process the same blocks twice', async () => {
    const eventsBefore = await prisma.loanEvent.count();
    await indexer.sync();
    expect(await prisma.loanEvent.count()).toBe(eventsBefore);
  });

  it('indexes a repayment', async () => {
    await lend(borrower, 'repay', [0n]);
    await indexer.sync();

    expect(await statusOf(0)).toBe('REPAID');
    expect((await notificationsOf(lender.address.toLowerCase())).map((n) => n.type)).toContain('LOAN_REPAID');
  });

  it('warns about deadlines by chain time and indexes a collateral claim', async () => {
    await offer(zeroAddress);
    await lend(borrower, 'acceptLoan', [2n]);
    await indexer.sync();
    const scheduler = moduleRef.get(DeadlineScheduler);

    await testClient.increaseTime({ seconds: 29 * DAY + 1 });
    await testClient.mine({ blocks: 1 });
    await scheduler.notifyAboutDeadlines();
    expect((await notificationsOf(borrower.address.toLowerCase())).map((n) => n.type)).toContain('DEADLINE_SOON');

    await testClient.increaseTime({ seconds: DAY });
    await testClient.mine({ blocks: 1 });
    await scheduler.notifyAboutDeadlines();
    await scheduler.notifyAboutDeadlines();
    const overdue = (await notificationsOf(lender.address.toLowerCase())).filter((n) => n.type === 'LOAN_OVERDUE');
    expect(overdue).toHaveLength(1);

    await lend(lender, 'claimCollateralOnDefault', [2n]);
    await indexer.sync();

    expect(await statusOf(2)).toBe('DEFAULTED');
    expect((await notificationsOf(borrower.address.toLowerCase())).map((n) => n.type)).toContain('COLLATERAL_CLAIMED');
  });
});
