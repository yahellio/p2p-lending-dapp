import { type Address, isAddress } from 'viem';
import { z } from 'zod';

export const addressSchema = z
  .string()
  .refine((value) => isAddress(value), 'Invalid address')
  .transform((value) => value.toLowerCase() as Address);

export const amountSchema = z.string().regex(/^[1-9]\d{0,76}$/, 'Must be a positive integer in token base units');

export const idSchema = z.coerce.number().int().min(0);

export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type PageQuery = z.infer<typeof pageSchema>;

export const paginate = ({ page, limit }: PageQuery) => ({ skip: (page - 1) * limit, take: limit });

export const toPage = <T>(items: T[], total: number, { page, limit }: PageQuery) => ({ items, total, page, limit });
