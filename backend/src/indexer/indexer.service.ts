import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Address, zeroAddress } from 'viem';
import { ChainService } from '../chain/chain.service.js';
import type { Env } from '../config.js';
import type { Prisma } from '../generated/prisma/client.js';
import { LoanEventType, LoanStatus, NotificationType } from '../generated/prisma/enums.js';
import type { NotificationDraft } from '../notifications/notifications.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TokensService } from '../tokens/tokens.service.js';

type ContractLog = Awaited<ReturnType<ChainService['getContractLogs']>>[number];

const lower = (address: Address) => address.toLowerCase() as Address;

@Injectable()
export class IndexerService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(IndexerService.name);
  private timer?: NodeJS.Timeout;
  private stopped = false;
  private tokensSynced = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chain: ChainService,
    private readonly tokens: TokensService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap() {
    void this.poll();
  }

  onApplicationShutdown() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  async sync() {
    if (!this.tokensSynced) {
      await this.tokens.syncListed();
      this.tokensSynced = true;
    }

    const latest = await this.chain.client.getBlockNumber({ cacheTime: 0 });
    const target = latest - BigInt(this.config.get('CONFIRMATIONS', { infer: true }));
    const range = BigInt(this.config.get('LOG_BLOCK_RANGE', { infer: true }));

    for (let from = (await this.lastIndexedBlock()) + 1n; from <= target; from += range) {
      const to = from + range - 1n < target ? from + range - 1n : target;
      await this.indexRange(from, to);
    }
  }

  private async poll() {
    try {
      await this.sync();
    } catch (error) {
      this.logger.error(`Indexing failed, will retry: ${(error as Error).message}`);
    }
    if (!this.stopped) {
      this.timer = setTimeout(() => void this.poll(), this.config.get('POLL_INTERVAL_MS', { infer: true }));
    }
  }

  private async lastIndexedBlock() {
    const state = await this.prisma.indexerState.findUnique({ where: { id: 1 } });
    return BigInt(state?.lastBlock ?? this.config.get('START_BLOCK', { infer: true }) - 1);
  }

  private async indexRange(from: bigint, to: bigint) {
    const logs = await this.chain.getContractLogs(from, to);
    const offers = logs.filter((log) => log.eventName === 'LoanOfferCreated');

    await this.tokens.ensureKnown(offers.flatMap(({ args }) => [lower(args.loanToken), lower(args.collateralToken)]));
    const repayments = new Map(
      await Promise.all(
        offers.map(
          async ({ args }) =>
            [args.loanId, await this.chain.calculateRepayment(args.principal, args.rateBps, args.duration)] as const,
        ),
      ),
    );
    const timestamps = await this.blockTimestamps(logs);

    const created = await this.prisma.$transaction(async (tx) => {
      const drafts: NotificationDraft[] = [];
      for (const log of logs) {
        drafts.push(...(await this.apply(tx, log, timestamps.get(log.blockNumber)!, repayments)));
      }
      await tx.indexerState.upsert({
        where: { id: 1 },
        create: { id: 1, lastBlock: Number(to) },
        update: { lastBlock: Number(to) },
      });
      return this.notifications.create(tx, drafts);
    });

    this.notifications.send(created);
    if (logs.length > 0) this.logger.log(`Indexed ${logs.length} events in blocks ${from}-${to}`);
  }

  private async blockTimestamps(logs: ContractLog[]) {
    const blockNumbers = [...new Set(logs.map((log) => log.blockNumber))];
    const timestamps = await Promise.all(blockNumbers.map((blockNumber) => this.chain.getBlockTimestamp(blockNumber)));
    return new Map(blockNumbers.map((blockNumber, index) => [blockNumber, new Date(Number(timestamps[index]) * 1000)]));
  }

  private async apply(
    tx: Prisma.TransactionClient,
    log: ContractLog,
    timestamp: Date,
    repayments: Map<bigint, bigint>,
  ): Promise<NotificationDraft[]> {
    const loanId = Number(log.args.loanId);
    const record = (type: LoanEventType) =>
      tx.loanEvent.create({
        data: {
          loanId,
          type,
          txHash: log.transactionHash,
          logIndex: log.logIndex,
          blockNumber: Number(log.blockNumber),
          timestamp,
        },
      });

    switch (log.eventName) {
      case 'LoanOfferCreated': {
        const { args } = log;
        const borrower = args.borrower === zeroAddress ? null : lower(args.borrower);
        await tx.loan.create({
          data: {
            id: loanId,
            lender: lower(args.lender),
            borrower,
            loanTokenAddress: lower(args.loanToken),
            principal: args.principal.toString(),
            collateralTokenAddress: lower(args.collateralToken),
            collateralAmount: args.collateralAmount.toString(),
            rateBps: args.rateBps,
            duration: args.duration.toString(),
            repaymentAmount: repayments.get(args.loanId)!.toString(),
            status: LoanStatus.OPEN,
            createdAt: timestamp,
          },
        });
        await record(LoanEventType.CREATED);
        return borrower ? [{ address: borrower, type: NotificationType.OFFER_RECEIVED, loanId }] : [];
      }
      case 'LoanAccepted': {
        const { args } = log;
        await tx.loan.update({
          where: { id: loanId },
          data: { borrower: lower(args.borrower), deadline: args.deadline.toString(), status: LoanStatus.ACTIVE },
        });
        await record(LoanEventType.ACCEPTED);
        return [{ address: lower(args.lender), type: NotificationType.OFFER_ACCEPTED, loanId }];
      }
      case 'LoanRepaid': {
        await tx.loan.update({ where: { id: loanId }, data: { status: LoanStatus.REPAID } });
        await record(LoanEventType.REPAID);
        return [{ address: lower(log.args.lender), type: NotificationType.LOAN_REPAID, loanId }];
      }
      case 'CollateralClaimed': {
        await tx.loan.update({ where: { id: loanId }, data: { status: LoanStatus.DEFAULTED } });
        await record(LoanEventType.COLLATERAL_CLAIMED);
        return [{ address: lower(log.args.borrower), type: NotificationType.COLLATERAL_CLAIMED, loanId }];
      }
      case 'LoanOfferCancelled': {
        await tx.loan.update({ where: { id: loanId }, data: { status: LoanStatus.CANCELLED } });
        await record(LoanEventType.CANCELLED);
        return [];
      }
    }
  }
}
