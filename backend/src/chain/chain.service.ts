import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Address, createPublicClient, erc20Abi, http, type PublicClient } from 'viem';
import type { Env } from '../config.js';
import { p2pLendingAbi } from './p2p-lending.abi.js';

@Injectable()
export class ChainService {
  readonly client: PublicClient;
  readonly contractAddress: Address;

  constructor(config: ConfigService<Env, true>) {
    this.client = createPublicClient({ transport: http(config.get('RPC_URL', { infer: true })) });
    this.contractAddress = config.get('CONTRACT_ADDRESS', { infer: true });
  }

  getContractLogs(fromBlock: bigint, toBlock: bigint) {
    return this.client.getContractEvents({
      address: this.contractAddress,
      abi: p2pLendingAbi,
      fromBlock,
      toBlock,
      strict: true,
    });
  }

  calculateRepayment(principal: bigint, rateBps: number, duration: bigint) {
    return this.client.readContract({
      address: this.contractAddress,
      abi: p2pLendingAbi,
      functionName: 'calculateRepayment',
      args: [principal, rateBps, duration],
    });
  }

  async getBlockTimestamp(blockNumber?: bigint) {
    const block = await this.client.getBlock(blockNumber === undefined ? {} : { blockNumber });
    return block.timestamp;
  }

  async readTokenMetadata(address: Address) {
    const read = <T extends 'symbol' | 'name' | 'decimals'>(functionName: T) =>
      this.client.readContract({ address, abi: erc20Abi, functionName });
    const [symbol, name, decimals] = await Promise.all([read('symbol'), read('name'), read('decimals')]);
    return { symbol, name, decimals };
  }
}
