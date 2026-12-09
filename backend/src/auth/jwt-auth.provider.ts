import { Injectable } from '@nestjs/common';
import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service.js';
import { type UserProfile, userProfileSelect } from '../users/user-profile.js';

declare module '@nestjs/authentication' {
  interface AuthenticationTypes {
    user: UserProfile;
    refreshTokens: false;
  }
}

@Injectable()
export class JwtAuth extends JwtBearerProvider<UserProfile> {
  constructor(
    private readonly prisma: PrismaService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected validate({ sub }: JwtClaims) {
    return sub ? this.prisma.user.findUnique({ where: { id: sub }, select: userProfileSelect }) : null;
  }
}
