import { LoggerService, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { DevLogger } from './dev.logger';
import { JsonLogger } from './json.logger';
import { TSKVLogger } from './tskv.logger';

export const APP_LOGGER = Symbol('APP_LOGGER');

@Module({
  imports: [ConfigModule],
  providers: [
    DevLogger,
    JsonLogger,
    TSKVLogger,
    {
      provide: APP_LOGGER,
      inject: [ConfigService, DevLogger, JsonLogger, TSKVLogger],
      useFactory(
        config: ConfigService,
        dev: DevLogger,
        json: JsonLogger,
        tskv: TSKVLogger,
      ): LoggerService {
        const format = config.get('LOG_FORMAT', 'dev');
        switch (format) {
          case 'dev':
            return dev;
          case 'json':
            return json;
          case 'tskv':
            return tskv;
          default:
            throw new Error('LOG_FORMAT должен быть dev, json или tskv');
        }
      },
    },
  ],
  exports: [APP_LOGGER],
})
export class LoggerModule {}
