import { randomBytes } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { verifyMessage } from 'viem';
import { isUniqueViolation } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { userProfileSelect } from './user-profile.js';
import type { LinkWallet, UpdateProfile } from './users.schemas.js';

export const walletLinkMessage = (email: string, nonce: string) =>
  `Link this wallet to the P2P Lending account ${email}.\n\nNonce: ${nonce}`;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  updateProfile(userId: string, data: UpdateProfile) {
    return this.prisma.user.update({ where: { id: userId }, data, select: userProfileSelect });
  }

  async createWalletChallenge(userId: string) {
    const nonce = randomBytes(16).toString('hex');
    const { email } = await this.prisma.user.update({
      where: { id: userId },
      data: { walletNonce: nonce },
      select: { email: true },
    });
    return { message: walletLinkMessage(email, nonce) };
  }

  async linkWallet(userId: string, { address, signature }: LinkWallet) {
    const { email, walletNonce } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { email: true, walletNonce: true },
    });
    if (!walletNonce) throw new BadRequestException('Request a message to sign first');

    const message = walletLinkMessage(email, walletNonce);
    const valid = await verifyMessage({ address, message, signature }).catch(() => false);
    if (!valid) throw new BadRequestException('Signature does not match the address');

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data: { walletAddress: address, walletNonce: null },
        select: userProfileSelect,
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('This wallet is linked to another account');
      throw error;
    }
  }

  async unlinkWallet(userId: string) {
    await this.prisma.user.update({ where: { id: userId }, data: { walletAddress: null } });
  }
}
