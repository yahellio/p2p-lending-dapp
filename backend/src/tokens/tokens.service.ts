import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Address } from 'viem';
import { ChainService } from '../chain/chain.service.js';
import type { Env } from '../config.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PricesService } from './prices.service.js';

const UNKNOWN_TOKEN = { symbol: 'UNKNOWN', name: 'Unknown token', decimals: 18 };

@Injectable()
export class TokensService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chain: ChainService,
    private readonly prices: PricesService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async syncListed() {
    for (const { address, priceId } of this.config.get('TOKENS', { infer: true })) {
      const metadata = await this.chain.readTokenMetadata(address);
      await this.prisma.token.upsert({
        where: { address },
        create: { address, priceId, ...metadata },
        update: { priceId, ...metadata },
      });
    }
  }

  async ensureKnown(addresses: Address[]) {
    const known = await this.prisma.token.findMany({
      where: { address: { in: addresses } },
      select: { address: true },
    });
    const knownAddresses = new Set(known.map((token) => token.address));
    for (const address of new Set(addresses)) {
      if (knownAddresses.has(address)) continue;
      const metadata = await this.chain.readTokenMetadata(address).catch(() => UNKNOWN_TOKEN);
      await this.prisma.token.create({ data: { address, ...metadata } });
    }
  }

  async isListed(address: string) {
    const token = await this.prisma.token.findUnique({ where: { address }, select: { priceId: true } });
    return Boolean(token?.priceId);
  }

  async findListed() {
    const [tokens, prices] = await Promise.all([
      this.prisma.token.findMany({ where: { priceId: { not: null } }, orderBy: { symbol: 'asc' } }),
      this.prices.getUsdPrices(),
    ]);
    return tokens.map((token) => ({ ...token, priceUsd: token.priceId ? (prices[token.priceId] ?? null) : null }));
  }
}
