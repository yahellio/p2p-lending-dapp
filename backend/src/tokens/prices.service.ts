import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../config.js';

const CACHE_TTL_MS = 60_000;
const COINGECKO_URL = 'https://api.coingecko.com/api/v3/simple/price';

const responseSchema = z.record(z.string(), z.object({ usd: z.number() }));

@Injectable()
export class PricesService {
  private readonly logger = new Logger(PricesService.name);
  private readonly priceIds: string[];
  private prices: Record<string, number> = {};
  private fetchedAt = 0;

  constructor(config: ConfigService<Env, true>) {
    this.priceIds = config.get('TOKENS', { infer: true }).map((token) => token.priceId);
  }

  async getUsdPrices() {
    if (Date.now() - this.fetchedAt > CACHE_TTL_MS) {
      this.fetchedAt = Date.now();
      try {
        this.prices = await this.fetchPrices();
      } catch (error) {
        this.logger.warn(`CoinGecko is unavailable, keeping cached prices: ${(error as Error).message}`);
      }
    }
    return this.prices;
  }

  private async fetchPrices() {
    const url = `${COINGECKO_URL}?ids=${this.priceIds.join(',')}&vs_currencies=usd`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = responseSchema.parse(await response.json());
    return Object.fromEntries(Object.entries(body).map(([id, { usd }]) => [id, usd]));
  }
}
