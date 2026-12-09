import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthModule } from './auth/auth.module.js';
import { type Env, envSchema } from './config.js';
import { IndexerModule } from './indexer/indexer.module.js';
import { LoansModule } from './loans/loans.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { RequestsModule } from './requests/requests.module.js';
import { TokensModule } from './tokens/tokens.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: process.env.NODE_ENV === 'test' ? '.env.test' : '.env',
      validate: (env) => envSchema.parse(env),
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        accessToken: { key: config.get('JWT_SECRET', { infer: true }), ttl: '1d' },
        refreshToken: false,
      }),
    }),
    ScheduleModule.forRoot(),
    AuthModule,
    UsersModule,
    TokensModule,
    LoansModule,
    RequestsModule,
    NotificationsModule,
    IndexerModule,
  ],
})
export class AppModule {}
