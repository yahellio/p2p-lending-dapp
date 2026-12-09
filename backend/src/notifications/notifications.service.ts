import { Injectable, NotFoundException } from '@nestjs/common';
import { paginate, toPage } from '../common/schemas.js';
import type { Notification, NotificationType, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsGateway } from './notifications.gateway.js';
import type { NotificationsQuery } from './notifications.schemas.js';

export interface NotificationDraft {
  address: string;
  type: NotificationType;
  loanId: number;
}

@Injectable()
export class NotificationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async create(tx: Prisma.TransactionClient, drafts: NotificationDraft[]) {
    if (drafts.length === 0) return [];
    const users = await tx.user.findMany({
      where: { walletAddress: { in: drafts.map((draft) => draft.address) } },
      select: { id: true, walletAddress: true },
    });
    const userIdByAddress = new Map(users.map((user) => [user.walletAddress, user.id]));
    const data = drafts.flatMap(({ address, type, loanId }) => {
      const userId = userIdByAddress.get(address);
      return userId ? [{ userId, type, loanId }] : [];
    });
    return tx.notification.createManyAndReturn({ data, skipDuplicates: true });
  }

  send(notifications: Notification[]) {
    notifications.forEach((notification) => this.gateway.send(notification));
  }

  async list(userId: string, query: NotificationsQuery) {
    const where: Prisma.NotificationWhereInput = { userId, ...(query.unreadOnly && { read: false }) };
    const [items, total, unread] = await this.prisma.$transaction([
      this.prisma.notification.findMany({ where, orderBy: { createdAt: query.order }, ...paginate(query) }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, read: false } }),
    ]);
    return { ...toPage(items, total, query), unread };
  }

  async markRead(userId: string, id: number) {
    const { count } = await this.prisma.notification.updateMany({ where: { id, userId }, data: { read: true } });
    if (count === 0) throw new NotFoundException('Notification not found');
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } });
  }
}
