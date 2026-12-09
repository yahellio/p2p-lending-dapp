import { Module } from '@nestjs/common';
import { ChainModule } from '../chain/chain.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PricesService } from './prices.service.js';
import { TokensController } from './tokens.controller.js';
import { TokensService } from './tokens.service.js';

@Module({
  imports: [PrismaModule, ChainModule],
  controllers: [TokensController],
  providers: [TokensService, PricesService],
  exports: [TokensService],
})
export class TokensModule {}
