import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';

export const APP_CONFIG = 'CONFIG';

export interface AppConfig {
  port: number;
  database: PostgresConnectionOptions;
}

export const configProvider: Provider<AppConfig> = {
  provide: APP_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): AppConfig => {
    const driver = config.get('DATABASE_DRIVER', 'postgres');
    if (driver !== 'postgres') {
      throw new Error('DATABASE_DRIVER должен быть postgres');
    }

    const port = Number(config.get('PORT', '3000'));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('PORT должен быть целым числом от 1 до 65535');
    }

    const url = new URL(config.getOrThrow<string>('DATABASE_URL'));
    url.username = config.getOrThrow<string>('DATABASE_USERNAME');
    url.password = config.getOrThrow<string>('DATABASE_PASSWORD');

    return {
      port,
      database: {
        type: driver,
        url: url.toString(),
      },
    };
  },
};
