import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TokensModule } from '../tokens/tokens.module.js';
import { RequestsController } from './requests.controller.js';
import { RequestsService } from './requests.service.js';

@Module({
  imports: [PrismaModule, TokensModule],
  controllers: [RequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
