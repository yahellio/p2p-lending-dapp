import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createHttpApp, registerUser, resetDatabase } from './support.js';

describe('Auth and profile', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createHttpApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(() => resetDatabase(prisma));

  afterAll(() => app.close());

  it('registers a user and stores only a password hash', async () => {
    const { accessToken, user } = await registerUser(app, 'alice');

    expect(accessToken).toEqual(expect.any(String));
    expect(user).toMatchObject({ email: 'alice@test.dev', displayName: 'alice', walletAddress: null });
    expect(user).not.toHaveProperty('passwordHash');

    const stored = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(stored.passwordHash).not.toContain('password123');
  });

  it('rejects an invalid body with readable messages', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'short', displayName: 'A', role: 'admin' })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        expect.stringContaining('email'),
        expect.stringContaining('password'),
        expect.stringContaining('displayName'),
      ]),
    );
  });

  it('does not allow the same email twice, ignoring case', async () => {
    await registerUser(app, 'alice');
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'ALICE@test.dev', password: 'password123', displayName: 'Alice 2' })
      .expect(409);
  });

  it('logs in with the right password and answers the same for a wrong password and an unknown email', async () => {
    await registerUser(app, 'alice');
    const server = app.getHttpServer();

    const ok = await request(server)
      .post('/auth/login')
      .send({ email: 'alice@test.dev', password: 'password123' })
      .expect(200);
    expect(ok.body.accessToken).toEqual(expect.any(String));

    const wrongPassword = await request(server)
      .post('/auth/login')
      .send({ email: 'alice@test.dev', password: 'wrong-password' })
      .expect(401);
    const unknownEmail = await request(server)
      .post('/auth/login')
      .send({ email: 'nobody@test.dev', password: 'password123' })
      .expect(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it('protects private routes and returns the profile for a valid token', async () => {
    const { accessToken } = await registerUser(app, 'alice');
    const server = app.getHttpServer();

    await request(server).get('/users/me').expect(401);
    await request(server).get('/users/me').auth('forged.token.value', { type: 'bearer' }).expect(401);

    const me = await request(server).get('/users/me').auth(accessToken, { type: 'bearer' }).expect(200);
    expect(me.body.email).toBe('alice@test.dev');

    const renamed = await request(server)
      .patch('/users/me')
      .auth(accessToken, { type: 'bearer' })
      .send({ displayName: 'Alice Cooper' })
      .expect(200);
    expect(renamed.body.displayName).toBe('Alice Cooper');
  });

  describe('wallet linking', () => {
    const account = privateKeyToAccount(generatePrivateKey());

    const requestMessage = async (token: string) => {
      const response = await request(app.getHttpServer())
        .post('/users/me/wallet/nonce')
        .auth(token, { type: 'bearer' })
        .expect(200);
      return response.body.message as string;
    };

    it('links a wallet when the signature matches the address', async () => {
      const { accessToken } = await registerUser(app, 'alice');
      const signature = await account.signMessage({ message: await requestMessage(accessToken) });

      const response = await request(app.getHttpServer())
        .put('/users/me/wallet')
        .auth(accessToken, { type: 'bearer' })
        .send({ address: account.address, signature })
        .expect(200);
      expect(response.body.walletAddress).toBe(account.address.toLowerCase());
    });

    it('rejects a signature made by another key and a reused nonce', async () => {
      const { accessToken } = await registerUser(app, 'alice');
      const message = await requestMessage(accessToken);
      const intruder = privateKeyToAccount(generatePrivateKey());
      const server = app.getHttpServer();

      await request(server)
        .put('/users/me/wallet')
        .auth(accessToken, { type: 'bearer' })
        .send({ address: account.address, signature: await intruder.signMessage({ message }) })
        .expect(400);

      const signature = await account.signMessage({ message });
      await request(server)
        .put('/users/me/wallet')
        .auth(accessToken, { type: 'bearer' })
        .send({ address: account.address, signature })
        .expect(200);
      await request(server)
        .put('/users/me/wallet')
        .auth(accessToken, { type: 'bearer' })
        .send({ address: account.address, signature })
        .expect(400);
    });

    it('does not link one wallet to two accounts', async () => {
      const alice = await registerUser(app, 'alice');
      const bob = await registerUser(app, 'bob');
      const server = app.getHttpServer();

      for (const [user, status] of [
        [alice, 200],
        [bob, 409],
      ] as const) {
        const signature = await account.signMessage({ message: await requestMessage(user.accessToken) });
        await request(server)
          .put('/users/me/wallet')
          .auth(user.accessToken, { type: 'bearer' })
          .send({ address: account.address, signature })
          .expect(status);
      }

      await request(server).delete('/users/me/wallet').auth(alice.accessToken, { type: 'bearer' }).expect(204);
      const me = await request(server).get('/users/me').auth(alice.accessToken, { type: 'bearer' }).expect(200);
      expect(me.body.walletAddress).toBeNull();
    });
  });
});
