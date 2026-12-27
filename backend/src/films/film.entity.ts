import { Column, Entity, OneToMany, PrimaryColumn } from 'typeorm';
import { FilmDto } from './dto/films.dto';
import { Schedule } from './schedule.entity';

@Entity('films')
export class Film implements FilmDto {
  @PrimaryColumn('uuid')
  id: string;

  @Column('double precision')
  rating: number;

  @Column('text')
  director: string;

  @Column('text', { array: true })
  tags: string[];

  @Column('text')
  title: string;

  @Column('text')
  about: string;

  @Column('text')
  description: string;

  @Column('text')
  image: string;

  @Column('text')
  cover: string;

  @OneToMany(() => Schedule, (schedule) => schedule.film)
  schedule: Schedule[];
}
