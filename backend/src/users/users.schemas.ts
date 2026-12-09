import type { Hex } from 'viem';
import { z } from 'zod';
import { addressSchema } from '../common/schemas.js';

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(40),
});

export const linkWalletSchema = z.object({
  address: addressSchema,
  signature: z
    .string()
    .regex(/^0x[0-9a-fA-F]+$/, 'Invalid signature')
    .transform((value) => value as Hex),
});

export type UpdateProfile = z.infer<typeof updateProfileSchema>;
export type LinkWallet = z.infer<typeof linkWalletSchema>;
