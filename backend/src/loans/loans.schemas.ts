import { z } from 'zod';
import { addressSchema, pageSchema } from '../common/schemas.js';
import { LoanStatus } from '../generated/prisma/enums.js';

export const loansQuerySchema = pageSchema.extend({
  status: z.enum(LoanStatus).optional(),
  loanToken: addressSchema.optional(),
  collateralToken: addressSchema.optional(),
  address: addressSchema.optional(),
  sort: z.enum(['createdAt', 'principal', 'rateBps', 'duration', 'deadline']).default('createdAt'),
});

export type LoansQuery = z.infer<typeof loansQuerySchema>;
