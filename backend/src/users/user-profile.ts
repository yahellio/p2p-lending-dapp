import type { Prisma } from '../generated/prisma/client.js';

export const userProfileSelect = {
  id: true,
  email: true,
  displayName: true,
  walletAddress: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export type UserProfile = Prisma.UserGetPayload<{ select: typeof userProfileSelect }>;
