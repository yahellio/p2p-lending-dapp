import { z } from 'zod';

const email = z
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  email,
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(2).max(40),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export type Register = z.infer<typeof registerSchema>;
export type Login = z.infer<typeof loginSchema>;
