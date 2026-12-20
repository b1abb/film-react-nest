import { OnModuleDestroy } from '@nestjs/common';
import { ClientSession, Connection, Model, mongo } from 'mongoose';
import { FilmDto, SessionDto } from '../films/dto/films.dto';
import { TicketDto } from '../order/dto/order.dto';
import { FilmRecord, filmSchema } from './film.schema';
import {
  Booking,
  FilmsRepository,
  ReservationResult,
} from './films.repository';

class SeatUnavailableError extends Error {}

export class MongoFilmsRepository
  extends FilmsRepository
  implements OnModuleDestroy
{
  private readonly films: Model<FilmRecord>;

  constructor(private readonly connection: Connection) {
    super();
    this.films = connection.model('Film', filmSchema);
  }

  onModuleDestroy() {
    return this.connection.close();
  }

  list(): Promise<FilmDto[]> {
    return this.films
      .find(
        {},
        'id rating director tags title about description image cover -_id',
      )
      .lean<FilmDto[]>()
      .exec();
  }

  async findSchedule(id: string): Promise<SessionDto[] | null> {
    const film = await this.films
      .findOne({ id }, 'schedule -_id')
      .lean()
      .exec();
    if (!film) {
      return null;
    }

    return film.schedule.map(
      ({ id, daytime, hall, rows, seats, price, taken }) => ({
        id,
        daytime,
        hall: String(hall),
        rows,
        seats,
        price,
        taken,
      }),
    );
  }

  async reserve(booking: Booking): Promise<ReservationResult> {
    const ticketsByFilm = new Map<string, TicketDto[]>();
    for (const ticket of booking.tickets) {
      const existing = ticketsByFilm.get(ticket.film) ?? [];
      existing.push(ticket);
      ticketsByFilm.set(ticket.film, existing);
    }

    const save = async (session?: ClientSession) => {
      for (const [filmId, tickets] of ticketsByFilm) {
        await this.reserveFilm(filmId, { ...booking, tickets }, session);
      }
    };

    try {
      if (ticketsByFilm.size === 1) {
        await save();
      } else {
        await this.connection.transaction(save);
      }
      return ReservationResult.Reserved;
    } catch (error) {
      if (error instanceof SeatUnavailableError) {
        return ReservationResult.Unavailable;
      }
      if (
        ticketsByFilm.size > 1 &&
        error instanceof mongo.MongoServerError &&
        error.code === 20
      ) {
        return ReservationResult.TransactionsRequired;
      }
      throw error;
    }
  }

  private async reserveFilm(
    filmId: string,
    booking: Booking,
    session?: ClientSession,
  ) {
    const placesBySession = new Map<string, string[]>();
    for (const ticket of booking.tickets) {
      const places = placesBySession.get(ticket.session) ?? [];
      places.push(`${ticket.row}:${ticket.seat}`);
      placesBySession.set(ticket.session, places);
    }

    // The filter checks availability again in the same operation that books the seats.
    const available = [];
    const arrayFilters: Record<string, string>[] = [];
    const addToSet: Record<string, { $each: string[] }> = {};
    for (const [id, places] of placesBySession) {
      const element = `s${arrayFilters.length}`;
      available.push({
        schedule: { $elemMatch: { id, taken: { $nin: places } } },
      });
      arrayFilters.push({ [`${element}.id`]: id });
      addToSet[`schedule.$[${element}].taken`] = { $each: places };
    }

    const result = await this.films.updateOne(
      { id: filmId, $and: available },
      { $addToSet: addToSet, $push: { bookings: booking } },
      { arrayFilters, session },
    );
    if (result.matchedCount !== 1) {
      throw new SeatUnavailableError();
    }
  }
}
