import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const APP_CONFIG = 'CONFIG';

export interface AppConfig {
  port: number;
  database: { url: string };
}

export const configProvider: Provider<AppConfig> = {
  provide: APP_CONFIG,
  inject: [ConfigService],
  useFactory: (config: ConfigService): AppConfig => {
    const driver = config.get('DATABASE_DRIVER', 'mongodb');
    if (driver !== 'mongodb') {
      throw new Error('DATABASE_DRIVER должен быть mongodb');
    }

    const port = Number(config.get('PORT', '3000'));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('PORT должен быть целым числом от 1 до 65535');
    }

    return {
      port,
      database: { url: config.getOrThrow<string>('DATABASE_URL') },
    };
  },
};
