import { Schema } from 'mongoose';
import { FilmDto, SessionDto } from '../films/dto/films.dto';
import { TicketDto } from '../order/dto/order.dto';
import { Booking } from './films.repository';

export interface FilmRecord extends FilmDto {
  schedule: SessionDto[];
  bookings: Booking[];
}

const sessionSchema = new Schema<SessionDto>(
  {
    id: String,
    daytime: String,
    hall: String,
    rows: Number,
    seats: Number,
    price: Number,
    taken: [String],
  },
  { _id: false },
);

const ticketSchema = new Schema<TicketDto>(
  {
    id: String,
    film: String,
    session: String,
    daytime: String,
    row: Number,
    seat: Number,
    price: Number,
  },
  { _id: false },
);

const bookingSchema = new Schema<Booking>(
  { email: String, phone: String, tickets: [ticketSchema] },
  { _id: false },
);

export const filmSchema = new Schema<FilmRecord>(
  {
    id: { type: String, required: true, unique: true },
    rating: Number,
    director: String,
    tags: [String],
    title: String,
    about: String,
    description: String,
    image: String,
    cover: String,
    schedule: [sessionSchema],
    bookings: [bookingSchema],
  },
  { collection: 'films', versionKey: false },
);
