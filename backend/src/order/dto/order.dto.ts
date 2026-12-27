import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsEmail,
  IsInt,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';

export class TicketRequestDto {
  @IsUUID()
  film: string;

  @IsUUID()
  session: string;

  @IsInt()
  @Min(1)
  row: number;

  @IsInt()
  @Min(1)
  seat: number;
}

export class OrderRequestDto {
  @IsEmail()
  email: string;

  @Matches(/^(?=(?:\D*\d){7,15}\D*$)\+?[\d ()-]+$/)
  phone: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => TicketRequestDto)
  tickets: TicketRequestDto[];
}

export class TicketDto extends TicketRequestDto {
  id: string;
  daytime: string;
  price: number;
}
