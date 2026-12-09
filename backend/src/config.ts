import { z } from 'zod';
import { addressSchema } from './common/schemas.js';

const tokensSchema = z
  .string()
  .transform((value) => value.split(',').filter(Boolean))
  .pipe(
    z.array(
      z
        .string()
        .transform((entry) => entry.split(':'))
        .pipe(z.tuple([addressSchema, z.string().min(1)]))
        .transform(([address, priceId]) => ({ address, priceId })),
    ),
  );

export const envSchema = z.object({
  PORT: z.coerce.number().int().default(3000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z.url(),
  JWT_SECRET: z.string().min(32),
  RPC_URL: z.url(),
  CHAIN_ID: z.coerce.number().int().positive(),
  CONTRACT_ADDRESS: addressSchema,
  START_BLOCK: z.coerce.number().int().min(0),
  CONFIRMATIONS: z.coerce.number().int().min(0).default(0),
  POLL_INTERVAL_MS: z.coerce.number().int().positive().default(4000),
  LOG_BLOCK_RANGE: z.coerce.number().int().positive().default(500),
  TOKENS: tokensSchema,
});

export type Env = z.infer<typeof envSchema>;
