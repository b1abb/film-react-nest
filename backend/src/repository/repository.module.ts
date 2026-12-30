import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigModule } from '../app.config.module';
import { APP_CONFIG, AppConfig } from '../app.config.provider';
import { Film } from '../films/film.entity';
import { Schedule } from '../films/schedule.entity';
import { BookingEntity } from '../order/booking.entity';
import { FilmsRepository } from './films.repository';
import { CreateCatalog1767000000000 } from './migrations/1767000000000-create-catalog';
import { CreateBookings1767000001000 } from './migrations/1767000001000-create-bookings';
import { PostgresFilmsRepository } from './postgres-films.repository';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [APP_CONFIG],
      useFactory: ({ database }: AppConfig) => ({
        ...database,
        autoLoadEntities: true,
        migrations: [CreateCatalog1767000000000, CreateBookings1767000001000],
        migrationsRun: true,
      }),
    }),
    TypeOrmModule.forFeature([Film, Schedule, BookingEntity]),
  ],
  providers: [{ provide: FilmsRepository, useClass: PostgresFilmsRepository }],
  exports: [FilmsRepository],
})
export class RepositoryModule {}
