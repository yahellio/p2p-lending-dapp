import { Module } from '@nestjs/common';
import { ChainModule } from '../chain/chain.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { DeadlineScheduler } from './deadline.scheduler.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationsService } from './notifications.service.js';

@Module({
  imports: [PrismaModule, ChainModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsGateway, DeadlineScheduler],
  exports: [NotificationsService],
})
export class NotificationsModule {}
