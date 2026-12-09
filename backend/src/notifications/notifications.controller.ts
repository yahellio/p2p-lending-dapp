import { Controller, Get, HttpCode, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { idSchema } from '../common/schemas.js';
import type { UserProfile } from '../users/user-profile.js';
import { type NotificationsQuery, notificationsQuerySchema } from './notifications.schemas.js';
import { NotificationsService } from './notifications.service.js';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: UserProfile, @Query({ schema: notificationsQuerySchema }) query: NotificationsQuery) {
    return this.notifications.list(user.id, query);
  }

  @Patch('read-all')
  @HttpCode(204)
  markAllRead(@CurrentUser() user: UserProfile) {
    return this.notifications.markAllRead(user.id);
  }

  @Patch(':id/read')
  @HttpCode(204)
  markRead(@CurrentUser() user: UserProfile, @Param('id', { schema: idSchema }) id: number) {
    return this.notifications.markRead(user.id, id);
  }
}
