import { FilmDto, SessionDto } from '../films/dto/films.dto';
import { OrderRequestDto, TicketDto } from '../order/dto/order.dto';

export type Booking = Omit<OrderRequestDto, 'tickets'> & {
  tickets: TicketDto[];
};

export enum ReservationResult {
  Reserved,
  Unavailable,
  TransactionsRequired,
}

export abstract class FilmsRepository {
  abstract list(): Promise<FilmDto[]>;
  abstract findSchedule(id: string): Promise<SessionDto[] | null>;
  abstract reserve(booking: Booking): Promise<ReservationResult>;
}
