import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { DataSource, Repository } from 'typeorm';
import { FilmDto, SessionDto } from '../films/dto/films.dto';
import { Film } from '../films/film.entity';
import { Schedule } from '../films/schedule.entity';
import { BookingEntity } from '../order/booking.entity';
import { TicketDto } from '../order/dto/order.dto';
import {
  Booking,
  FilmsRepository,
  ReservationResult,
} from './films.repository';

function validateDtos<T extends object>(
  dto: ClassConstructor<T>,
  records: T[],
): T[] {
  const items = plainToInstance(dto, records);
  for (const item of items) {
    const errors = validateSync(item, { whitelist: true });
    if (errors.length > 0) {
      const fields = errors.map(({ property }) => property).join(', ');
      Logger.error(
        `Некорректные данные ${dto.name} в БД: ${fields}`,
        PostgresFilmsRepository.name,
      );
      throw new InternalServerErrorException({
        error: 'Внутренняя ошибка сервера',
      });
    }
  }
  return items;
}

@Injectable()
export class PostgresFilmsRepository extends FilmsRepository {
  constructor(
    @InjectRepository(Film) private readonly films: Repository<Film>,
    private readonly dataSource: DataSource,
  ) {
    super();
  }

  async list(): Promise<FilmDto[]> {
    const films = await this.films.find({ order: { id: 'ASC' } });
    return validateDtos(FilmDto, films);
  }

  async findSchedule(id: string): Promise<SessionDto[] | null> {
    const film = await this.films
      .createQueryBuilder('film')
      .select('film.id')
      .leftJoinAndSelect('film.schedule', 'schedule')
      .where('film.id = :id', { id })
      .orderBy('schedule.daytime', 'ASC')
      .addOrderBy('schedule.hall', 'ASC')
      .addOrderBy('schedule.id', 'ASC')
      .getOne();

    return film ? validateDtos(SessionDto, film.schedule) : null;
  }

  async reserve({ tickets, ...contacts }: Booking): Promise<ReservationResult> {
    const ticketsBySession = new Map<string, TicketDto[]>();
    for (const ticket of tickets) {
      const sessionTickets = ticketsBySession.get(ticket.session) ?? [];
      sessionTickets.push(ticket);
      ticketsBySession.set(ticket.session, sessionTickets);
    }

    return this.dataSource.transaction('READ COMMITTED', async (manager) => {
      const schedules = manager.getRepository(Schedule);
      // Lock sessions in the same order for overlapping multi-session bookings.
      const screenings = await schedules
        .createQueryBuilder('schedule')
        .where('schedule.id IN (:...ids)', {
          ids: [...ticketsBySession.keys()],
        })
        .orderBy('schedule.id', 'ASC')
        .setLock('pessimistic_write')
        .getMany();

      if (screenings.length !== ticketsBySession.size) {
        return ReservationResult.Unavailable;
      }

      for (const screening of screenings) {
        const sessionTickets = ticketsBySession.get(screening.id) ?? [];
        const taken = new Set(screening.taken);
        for (const ticket of sessionTickets) {
          const place = `${ticket.row}:${ticket.seat}`;
          if (ticket.film !== screening.filmId || taken.has(place)) {
            return ReservationResult.Unavailable;
          }
          taken.add(place);
        }

        screening.taken = [...taken];
      }

      await schedules.save(screenings);
      const orderId = randomUUID();
      await manager.insert(
        BookingEntity,
        tickets.map(({ id, session, row, seat, daytime, price }) => ({
          id,
          orderId,
          scheduleId: session,
          row,
          seat,
          daytime,
          price,
          ...contacts,
        })),
      );
      return ReservationResult.Reserved;
    });
  }
}
