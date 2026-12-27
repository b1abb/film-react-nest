import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import type { Booking } from '../repository/films.repository';
import { SessionDto } from './dto/films.dto';
import { Film } from './film.entity';

@Entity('schedules')
export class Schedule implements SessionDto {
  @PrimaryColumn('uuid')
  id: string;

  @Index('schedules_film_id_idx')
  @Column('uuid', { name: 'film_id' })
  filmId: string;

  @ManyToOne(() => Film, (film) => film.schedule, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({
    name: 'film_id',
    foreignKeyConstraintName: 'schedules_film_id_fkey',
  })
  film: Film;

  @Column('text')
  daytime: string;

  @Column('text')
  hall: string;

  @Column('integer')
  rows: number;

  @Column('integer')
  seats: number;

  @Column('double precision')
  price: number;

  @Column('text', { array: true, default: '{}' })
  taken: string[];

  @Column('jsonb', { default: () => "'[]'::jsonb", select: false })
  bookings: Booking[];
}
