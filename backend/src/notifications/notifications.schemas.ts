import { z } from 'zod';
import { pageSchema } from '../common/schemas.js';

export const notificationsQuerySchema = pageSchema.extend({
  unreadOnly: z.stringbool().default(false),
});

export type NotificationsQuery = z.infer<typeof notificationsQuerySchema>;
