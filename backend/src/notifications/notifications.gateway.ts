import { type OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { WsAuthenticator } from '@nestjs/authentication';
import type { Server, Socket } from 'socket.io';
import type { Notification } from '../generated/prisma/client.js';
import type { UserProfile } from '../users/user-profile.js';

const userRoom = (userId: string) => `user:${userId}`;

@WebSocketGateway()
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  private readonly server: Server;

  constructor(private readonly wsAuth: WsAuthenticator) {}

  async handleConnection(client: Socket) {
    const result = await this.wsAuth.authenticateConnection(client);
    if (result) await client.join(userRoom((result.user as UserProfile).id));
  }

  send(notification: Notification) {
    this.server.to(userRoom(notification.userId)).emit('notification', notification);
  }
}
