import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { paginate, toPage } from '../common/schemas.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { tokenSelect } from '../tokens/token-select.js';
import { TokensService } from '../tokens/tokens.service.js';
import type { UserProfile } from '../users/user-profile.js';
import type { CreateRequest, RequestsQuery, UpdateRequest } from './requests.schemas.js';

const requestInclude = {
  author: { select: { id: true, displayName: true, walletAddress: true } },
  loanToken: { select: tokenSelect },
  collateralToken: { select: tokenSelect },
} satisfies Prisma.LoanRequestInclude;

const toData = ({ loanToken, collateralToken, ...rest }: UpdateRequest) => ({
  ...rest,
  loanTokenAddress: loanToken,
  collateralTokenAddress: collateralToken,
});

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
  ) {}

  async list(query: RequestsQuery) {
    const where: Prisma.LoanRequestWhereInput = {
      loanTokenAddress: query.loanToken,
      collateralTokenAddress: query.collateralToken,
      authorId: query.authorId,
      ...(query.search && {
        OR: [
          { comment: { contains: query.search, mode: 'insensitive' } },
          { author: { displayName: { contains: query.search, mode: 'insensitive' } } },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.loanRequest.findMany({
        where,
        include: requestInclude,
        orderBy: [{ [query.sort]: query.order }, { id: 'desc' }],
        ...paginate(query),
      }),
      this.prisma.loanRequest.count({ where }),
    ]);
    return toPage(items, total, query);
  }

  async findOne(id: number) {
    const request = await this.prisma.loanRequest.findUnique({ where: { id }, include: requestInclude });
    if (!request) throw new NotFoundException('Request not found');
    return request;
  }

  async create(user: UserProfile, body: CreateRequest) {
    if (!user.walletAddress) throw new ForbiddenException('Link a wallet before publishing a request');
    await this.assertListed(body);
    const { loanToken, collateralToken, ...rest } = body;
    return this.prisma.loanRequest.create({
      data: { ...rest, loanTokenAddress: loanToken, collateralTokenAddress: collateralToken, authorId: user.id },
      include: requestInclude,
    });
  }

  async update(userId: string, id: number, body: UpdateRequest) {
    await this.assertOwner(userId, id);
    await this.assertListed(body);
    return this.prisma.loanRequest.update({ where: { id }, data: toData(body), include: requestInclude });
  }

  async remove(userId: string, id: number) {
    await this.assertOwner(userId, id);
    await this.prisma.loanRequest.delete({ where: { id } });
  }

  private async assertOwner(userId: string, id: number) {
    const request = await this.prisma.loanRequest.findUnique({ where: { id }, select: { authorId: true } });
    if (!request) throw new NotFoundException('Request not found');
    if (request.authorId !== userId) throw new ForbiddenException('Only the author can change this request');
  }

  private async assertListed({ loanToken, collateralToken }: UpdateRequest) {
    for (const address of [loanToken, collateralToken]) {
      if (address && !(await this.tokens.isListed(address))) {
        throw new BadRequestException(`Token ${address} is not supported`);
      }
    }
  }
}
