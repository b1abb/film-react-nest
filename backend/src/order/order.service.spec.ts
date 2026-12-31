import { BadRequestException } from '@nestjs/common';
import { SessionDto } from '../films/dto/films.dto';
import {
  FilmsRepository,
  ReservationResult,
} from '../repository/films.repository';
import { OrderRequestDto } from './dto/order.dto';
import { OrderService } from './order.service';

const session: SessionDto = {
  id: '7d1b3bb6-c352-4def-b895-d02549166462',
  daytime: '2026-12-20T19:00:00Z',
  hall: '1',
  rows: 5,
  seats: 8,
  price: 350,
  taken: ['2:3'],
};

const order: OrderRequestDto = {
  email: 'test@example.com',
  phone: '+79999999999',
  tickets: [
    {
      film: '826ea43e-a0b1-42b8-a88e-da738ece9c8b',
      session: session.id,
      row: 1,
      seat: 2,
    },
  ],
};

describe('OrderService', () => {
  let repository: jest.Mocked<FilmsRepository>;
  let service: OrderService;

  beforeEach(() => {
    repository = {
      list: jest.fn().mockResolvedValue([]),
      findSchedule: jest.fn().mockResolvedValue([session]),
      reserve: jest.fn().mockResolvedValue(ReservationResult.Reserved),
    };
    service = new OrderService(repository);
  });

  it('uses the price and date from the schedule in the saved ticket', async () => {
    const result = await service.create(order);

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      ...order.tickets[0],
      id: expect.any(String),
      price: session.price,
      daytime: session.daytime,
    });
    expect(repository.reserve).toHaveBeenCalledWith({
      email: order.email,
      phone: order.phone,
      tickets: result.items,
    });
  });

  it('validates every seat before writing any tickets', async () => {
    const occupied = { ...order.tickets[0], row: 2, seat: 3 };

    await expect(
      service.create({ ...order, tickets: [...order.tickets, occupied] }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.reserve).not.toHaveBeenCalled();
  });

  it('returns a booking error if the seat was taken after validation', async () => {
    repository.reserve.mockResolvedValue(ReservationResult.Unavailable);

    await expect(service.create(order)).rejects.toMatchObject({
      response: { error: 'Место уже забронировано' },
      status: 400,
    });
  });
});
