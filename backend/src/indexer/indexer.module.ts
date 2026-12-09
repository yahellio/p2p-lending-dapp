import { Module } from '@nestjs/common';
import { ChainModule } from '../chain/chain.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { TokensModule } from '../tokens/tokens.module.js';
import { IndexerService } from './indexer.service.js';

@Module({
  imports: [PrismaModule, ChainModule, TokensModule, NotificationsModule],
  providers: [IndexerService],
})
export class IndexerModule {}
