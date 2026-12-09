import type { Prisma } from '../generated/prisma/client.js';

export const tokenSelect = { address: true, symbol: true, decimals: true } satisfies Prisma.TokenSelect;
