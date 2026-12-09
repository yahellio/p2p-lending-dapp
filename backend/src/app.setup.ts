import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import type { Env } from './config.js';

class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplication,
    private readonly origin: string,
  ) {
    super(app);
  }

  createIOServer(port: number, options: ServerOptions) {
    return super.createIOServer(port, { ...options, cors: { origin: this.origin } });
  }
}

export function setupApp(app: INestApplication) {
  const origin = app.get(ConfigService<Env, true>).get('CORS_ORIGIN', { infer: true });
  app.enableCors({ origin });
  app.useWebSocketAdapter(new CorsIoAdapter(app, origin));
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
}
