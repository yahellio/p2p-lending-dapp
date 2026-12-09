import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createHttpApp, registerUser, resetDatabase, seedTokens, USDC, WETH } from './support.js';

const validRequest = {
  loanToken: USDC,
  principal: '1000000000',
  collateralToken: WETH,
  collateralAmount: '500000000000000000',
  maxRateBps: 1200,
  durationDays: 30,
  comment: 'Need liquidity for a month',
};

describe('Loan requests', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDatabase(prisma);
    await seedTokens(prisma);
  });

  afterAll(() => app.close());

  const borrower = async (name: string, wallet: string) => {
    const session = await registerUser(app, name);
    await prisma.user.update({ where: { id: session.user.id }, data: { walletAddress: wallet } });
    return session;
  };

  const create = (token: string, body: object) =>
    request(app.getHttpServer()).post('/requests').auth(token, { type: 'bearer' }).send(body);

  it('requires a signed-in user with a linked wallet', async () => {
    await request(app.getHttpServer()).post('/requests').send(validRequest).expect(401);

    const { accessToken } = await registerUser(app, 'nowallet');
    await create(accessToken, validRequest).expect(403);
  });

  it('creates a request and returns it with author and token details', async () => {
    const { accessToken } = await borrower('alice', '0x00000000000000000000000000000000000000a1');

    const response = await create(accessToken, validRequest).expect(201);

    expect(response.body).toMatchObject({
      principal: '1000000000',
      collateralAmount: '500000000000000000',
      maxRateBps: 1200,
      author: { displayName: 'alice', walletAddress: '0x00000000000000000000000000000000000000a1' },
      loanToken: { symbol: 'tUSDC', decimals: 6 },
      collateralToken: { symbol: 'tWETH', decimals: 18 },
    });
  });

  it('validates amounts, rates, terms and tokens', async () => {
    const { accessToken } = await borrower('alice', '0x00000000000000000000000000000000000000a1');

    await create(accessToken, { ...validRequest, principal: '-5' }).expect(400);
    await create(accessToken, { ...validRequest, principal: '1.5' }).expect(400);
    await create(accessToken, { ...validRequest, maxRateBps: 70_000 }).expect(400);
    await create(accessToken, { ...validRequest, durationDays: 0 }).expect(400);
    await create(accessToken, { ...validRequest, loanToken: 'not-an-address' }).expect(400);
    await create(accessToken, { ...validRequest, loanToken: '0x00000000000000000000000000000000000000ff' }).expect(400);
  });

  it('lets only the author update and delete a request', async () => {
    const alice = await borrower('alice', '0x00000000000000000000000000000000000000a1');
    const bob = await borrower('bob', '0x00000000000000000000000000000000000000b2');
    const { body: created } = await create(alice.accessToken, validRequest).expect(201);
    const server = app.getHttpServer();

    await request(server)
      .patch(`/requests/${created.id}`)
      .auth(bob.accessToken, { type: 'bearer' })
      .send({ maxRateBps: 100 })
      .expect(403);
    await request(server).delete(`/requests/${created.id}`).auth(bob.accessToken, { type: 'bearer' }).expect(403);

    const updated = await request(server)
      .patch(`/requests/${created.id}`)
      .auth(alice.accessToken, { type: 'bearer' })
      .send({ maxRateBps: 900, comment: '' })
      .expect(200);
    expect(updated.body).toMatchObject({ maxRateBps: 900, comment: null, durationDays: 30 });

    await request(server)
      .patch(`/requests/${created.id}`)
      .auth(alice.accessToken, { type: 'bearer' })
      .send({})
      .expect(400);

    await request(server).delete(`/requests/${created.id}`).auth(alice.accessToken, { type: 'bearer' }).expect(204);
    await request(server).get(`/requests/${created.id}`).expect(404);
  });

  it('filters, searches, sorts and paginates the public list', async () => {
    const alice = await borrower('alice', '0x00000000000000000000000000000000000000a1');
    const bob = await borrower('bob', '0x00000000000000000000000000000000000000b2');
    await create(alice.accessToken, { ...validRequest, maxRateBps: 500, comment: 'House renovation' }).expect(201);
    await create(alice.accessToken, { ...validRequest, maxRateBps: 1500, comment: 'Car' }).expect(201);
    await create(bob.accessToken, { ...validRequest, loanToken: WETH, collateralToken: USDC, maxRateBps: 900 }).expect(
      201,
    );
    const server = app.getHttpServer();

    const byRate = await request(server).get('/requests').query({ sort: 'maxRateBps', order: 'asc' }).expect(200);
    expect(byRate.body.total).toBe(3);
    expect(byRate.body.items.map((item: { maxRateBps: number }) => item.maxRateBps)).toEqual([500, 900, 1500]);

    const byToken = await request(server).get('/requests').query({ loanToken: WETH }).expect(200);
    expect(byToken.body.items).toHaveLength(1);
    expect(byToken.body.items[0].author.displayName).toBe('bob');

    const byComment = await request(server).get('/requests').query({ search: 'renovation' }).expect(200);
    expect(byComment.body.items.map((item: { comment: string }) => item.comment)).toEqual(['House renovation']);

    const byAuthorName = await request(server).get('/requests').query({ search: 'BOB' }).expect(200);
    expect(byAuthorName.body.total).toBe(1);

    const page = await request(server).get('/requests').query({ limit: 2, page: 2 }).expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, limit: 2 });
    expect(page.body.items).toHaveLength(1);

    await request(server).get('/requests').query({ sort: 'password' }).expect(400);
  });
});
