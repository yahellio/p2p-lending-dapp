import { Injectable, NotFoundException } from '@nestjs/common';
import { paginate, toPage } from '../common/schemas.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { tokenSelect } from '../tokens/token-select.js';
import type { LoansQuery } from './loans.schemas.js';

const loanInclude = {
  loanToken: { select: tokenSelect },
  collateralToken: { select: tokenSelect },
} satisfies Prisma.LoanInclude;

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: LoansQuery) {
    const where: Prisma.LoanWhereInput = {
      status: query.status,
      loanTokenAddress: query.loanToken,
      collateralTokenAddress: query.collateralToken,
      ...(query.address && { OR: [{ lender: query.address }, { borrower: query.address }] }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.loan.findMany({
        where,
        include: loanInclude,
        orderBy: [{ [query.sort]: query.order }, { id: 'desc' }],
        ...paginate(query),
      }),
      this.prisma.loan.count({ where }),
    ]);
    return toPage(items, total, query);
  }

  async findOne(id: number) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: { ...loanInclude, events: { orderBy: [{ blockNumber: 'asc' }, { logIndex: 'asc' }] } },
    });
    if (!loan) throw new NotFoundException('Loan not found');
    return loan;
  }
}
