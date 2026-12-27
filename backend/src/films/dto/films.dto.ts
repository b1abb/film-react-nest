import {
  IsArray,
  IsDateString,
  IsInt,
  IsNumber,
  IsString,
  IsUUID,
} from 'class-validator';

export class FilmDto {
  @IsUUID()
  id: string;

  @IsNumber()
  rating: number;

  @IsString()
  director: string;

  @IsArray()
  @IsString({ each: true })
  tags: string[];

  @IsString()
  title: string;

  @IsString()
  about: string;

  @IsString()
  description: string;

  @IsString()
  image: string;

  @IsString()
  cover: string;
}

export class SessionDto {
  @IsUUID()
  id: string;

  @IsDateString({ strict: true })
  daytime: string;

  @IsString()
  hall: string;

  @IsInt()
  rows: number;

  @IsInt()
  seats: number;

  @IsNumber()
  price: number;

  @IsArray()
  @IsString({ each: true })
  taken: string[];
}
