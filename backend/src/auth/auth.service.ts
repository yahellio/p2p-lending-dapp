import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { type UserProfile, userProfileSelect } from '../users/user-profile.js';
import type { Login, Register } from './auth.schemas.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async register({ email, password, displayName }: Register) {
    const passwordHash = await this.passwordHasher.hash(password);
    try {
      const user = await this.prisma.user.create({
        data: { email, passwordHash, displayName },
        select: userProfileSelect,
      });
      return this.signIn(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Email is already registered');
      throw error;
    }
  }

  async login({ email, password }: Login) {
    const found = await this.prisma.user.findUnique({
      where: { email },
      select: { ...userProfileSelect, passwordHash: true },
    });
    const valid = await this.passwordHasher.verify(password, found?.passwordHash);
    if (!found || !valid) throw new UnauthorizedException('Invalid email or password');

    const { passwordHash: _, ...user } = found;
    return this.signIn(user);
  }

  private async signIn(user: UserProfile) {
    const { accessToken } = await this.tokens.issue(user.id);
    return { accessToken, user };
  }
}
