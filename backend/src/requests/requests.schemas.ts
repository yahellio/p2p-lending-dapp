import { z } from 'zod';
import { addressSchema, amountSchema, pageSchema } from '../common/schemas.js';

const requestBodySchema = z.object({
  loanToken: addressSchema,
  principal: amountSchema,
  collateralToken: addressSchema,
  collateralAmount: amountSchema,
  maxRateBps: z.number().int().min(0).max(65_535),
  durationDays: z.number().int().min(1).max(3650),
  comment: z
    .string()
    .trim()
    .max(500)
    .transform((value) => value || null)
    .optional(),
});

export const createRequestSchema = requestBodySchema;

export const updateRequestSchema = requestBodySchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update');

export const requestsQuerySchema = pageSchema.extend({
  loanToken: addressSchema.optional(),
  collateralToken: addressSchema.optional(),
  authorId: z.uuid().optional(),
  search: z.string().trim().min(1).max(100).optional(),
  sort: z.enum(['createdAt', 'principal', 'maxRateBps', 'durationDays']).default('createdAt'),
});

export type CreateRequest = z.infer<typeof createRequestSchema>;
export type UpdateRequest = z.infer<typeof updateRequestSchema>;
export type RequestsQuery = z.infer<typeof requestsQuerySchema>;
