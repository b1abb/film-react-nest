import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { SessionDto } from '../films/dto/films.dto';
import { ListDto } from '../list.dto';
import {
  FilmsRepository,
  ReservationResult,
} from '../repository/films.repository';
import { OrderRequestDto, TicketDto } from './dto/order.dto';

@Injectable()
export class OrderService {
  constructor(private readonly repository: FilmsRepository) {}

  async create({ email, phone, tickets }: OrderRequestDto) {
    const filmIds = [...new Set(tickets.map(({ film }) => film))];
    const schedules = new Map<string, SessionDto[] | null>(
      await Promise.all(
        filmIds.map(
          async (id) => [id, await this.repository.findSchedule(id)] as const,
        ),
      ),
    );

    const selected = new Set<string>();
    const confirmed = tickets.map(({ film, session, row, seat }): TicketDto => {
      const screening = schedules.get(film)?.find(({ id }) => id === session);
      if (!screening) {
        throw new BadRequestException({ error: 'Фильм или сеанс не найден' });
      }
      if (row > screening.rows || seat > screening.seats) {
        throw new BadRequestException({ error: 'Место вне зала' });
      }

      const place = `${row}:${seat}`;
      const key = `${film}:${session}:${place}`;
      if (selected.has(key) || screening.taken.includes(place)) {
        throw new BadRequestException({ error: 'Место уже забронировано' });
      }
      selected.add(key);

      return {
        id: randomUUID(),
        film,
        session,
        daytime: screening.daytime,
        row,
        seat,
        price: screening.price,
      };
    });

    const result = await this.repository.reserve({
      email,
      phone,
      tickets: confirmed,
    });
    if (result === ReservationResult.Unavailable) {
      throw new BadRequestException({ error: 'Место уже забронировано' });
    }
    if (result === ReservationResult.TransactionsRequired) {
      throw new ServiceUnavailableException({
        error:
          'Для заказа на разные фильмы MongoDB должна работать в режиме replica set',
      });
    }

    return new ListDto(confirmed);
  }
}
