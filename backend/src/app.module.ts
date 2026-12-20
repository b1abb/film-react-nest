import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import { AppConfigModule } from './app.config.module';
import { FilmsModule } from './films/films.module';
import { OrderModule } from './order/order.module';

@Module({
  imports: [
    AppConfigModule,
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'public', 'content'),
      serveRoot: '/content',
      serveStaticOptions: { index: false, fallthrough: false },
    }),
    FilmsModule,
    OrderModule,
  ],
})
export class AppModule {}
