import { PasswordHasher } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupApp } from '../src/app.setup.js';
import { IndexerService } from '../src/indexer/indexer.service.js';
import { DeadlineScheduler } from '../src/notifications/deadline.scheduler.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { PricesService } from '../src/tokens/prices.service.js';

export const USDC = '0xe7f1725e7734ce288f8367e1bb143e90bb3f0512';
export const WETH = '0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0';

export const testModule = () =>
  Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(PricesService)
    .useValue({ getUsdPrices: async () => ({ 'usd-coin': 1, ethereum: 3000 }) });

export async function createHttpApp() {
  const moduleRef = await testModule()
    .overrideProvider(IndexerService)
    .useValue({})
    .overrideProvider(DeadlineScheduler)
    .useValue({})
    .compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();
  return app;
}

export async function resetDatabase(prisma: PrismaService) {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Notification", "LoanEvent", "LoanRequest", "Loan", "Token", "User", "IndexerState" RESTART IDENTITY CASCADE',
  );
}

export async function seedTokens(prisma: PrismaService) {
  await prisma.token.createMany({
    data: [
      { address: USDC, symbol: 'tUSDC', name: 'Test USDC', decimals: 6, priceId: 'usd-coin' },
      { address: WETH, symbol: 'tWETH', name: 'Test WETH', decimals: 18, priceId: 'ethereum' },
    ],
  });
}

export async function registerUser(app: INestApplication<App>, name: string) {
  const response = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ email: `${name}@test.dev`, password: 'password123', displayName: name })
    .expect(201);
  return response.body as { accessToken: string; user: { id: string } };
}
