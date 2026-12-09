import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { ChainService } from '../chain/chain.service.js';
import { LoanStatus, NotificationType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

const DAY_SECONDS = 86_400n;

@Injectable()
export class DeadlineScheduler {
  private readonly logger = new Logger(DeadlineScheduler.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly chain: ChainService,
    private readonly notifications: NotificationsService,
  ) {}

  @Interval(60_000)
  async notifyAboutDeadlines() {
    try {
      const now = await this.chain.getBlockTimestamp();
      const [soon, overdue] = await Promise.all([
        this.prisma.loan.findMany({
          where: { status: LoanStatus.ACTIVE, deadline: { gt: now.toString(), lte: (now + DAY_SECONDS).toString() } },
          select: { id: true, borrower: true },
        }),
        this.prisma.loan.findMany({
          where: { status: LoanStatus.ACTIVE, deadline: { lte: now.toString() } },
          select: { id: true, lender: true },
        }),
      ]);
      const created = await this.prisma.$transaction((tx) =>
        this.notifications.create(tx, [
          ...soon.map((loan) => ({ address: loan.borrower!, type: NotificationType.DEADLINE_SOON, loanId: loan.id })),
          ...overdue.map((loan) => ({ address: loan.lender, type: NotificationType.LOAN_OVERDUE, loanId: loan.id })),
        ]),
      );
      this.notifications.send(created);
    } catch (error) {
      this.logger.error(`Deadline check failed: ${(error as Error).message}`);
    }
  }
}
