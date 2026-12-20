import { Module } from '@nestjs/common';
import { createConnection } from 'mongoose';
import { AppConfigModule } from '../app.config.module';
import { APP_CONFIG, AppConfig } from '../app.config.provider';
import { FilmsRepository } from './films.repository';
import { MongoFilmsRepository } from './mongo-films.repository';

@Module({
  imports: [AppConfigModule],
  providers: [
    {
      provide: FilmsRepository,
      inject: [APP_CONFIG],
      useFactory: async (config: AppConfig): Promise<FilmsRepository> => {
        const connection = createConnection(config.database.url, {
          serverSelectionTimeoutMS: 5000,
        });
        await connection.asPromise();
        return new MongoFilmsRepository(connection);
      },
    },
  ],
  exports: [FilmsRepository],
})
export class RepositoryModule {}
