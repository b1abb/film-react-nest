import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_CONFIG, configProvider } from './app.config.provider';

@Module({
  imports: [ConfigModule.forRoot({ cache: true })],
  providers: [configProvider],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
