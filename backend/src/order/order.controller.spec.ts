import { BadRequestException, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { configureApp } from '../configure-app';
import { OrderRequestDto } from './dto/order.dto';
import { OrderController } from './order.controller';
import { OrderService } from './order.service';

describe('OrderController', () => {
  const baseUrl = '/api/afisha/order';
  const order: OrderRequestDto = {
    email: 'test@example.com',
    phone: '+79999999999',
    tickets: [
      {
        film: '826ea43e-a0b1-42b8-a88e-da738ece9c8b',
        session: '7d1b3bb6-c352-4def-b895-d02549166462',
        row: 1,
        seat: 2,
      },
    ],
  };
  const orders = { create: jest.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OrderController],
      providers: [{ provide: OrderService, useValue: orders }],
    }).compile();

    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => jest.resetAllMocks());

  afterAll(async () => {
    await app?.close();
  });

  it('returns the confirmed order and strips client-supplied ticket prices', async () => {
    const ticket = order.tickets[0];
    const confirmed = {
      total: 1,
      items: [
        {
          ...ticket,
          price: 350,
          id: '2de13471-8a3d-41aa-bac2-36c08282750d',
          daytime: '2026-12-20T19:00:00Z',
        },
      ],
    };
    orders.create.mockResolvedValue(confirmed);

    await request(app.getHttpServer())
      .post(baseUrl)
      .send({ ...order, tickets: [{ ...ticket, price: 1 }] })
      .expect(200, confirmed);

    expect(orders.create).toHaveBeenCalledTimes(1);
    expect(orders.create).toHaveBeenCalledWith(order);
    expect(orders.create.mock.calls[0][0]).toBeInstanceOf(OrderRequestDto);
  });

  it.each([
    ['invalid email', { ...order, email: 'invalid' }],
    ['empty ticket list', { ...order, tickets: [] }],
    ['invalid seat', { ...order, tickets: [{ ...order.tickets[0], seat: 0 }] }],
  ])(
    'rejects a request with %s before calling the service',
    async (_, body) => {
      await request(app.getHttpServer())
        .post(baseUrl)
        .send(body)
        .expect(400, { error: 'Некорректные данные запроса' });
      expect(orders.create).not.toHaveBeenCalled();
    },
  );

  it('returns the booking error if the service rejects the order', async () => {
    const error = { error: 'Место уже забронировано' };
    orders.create.mockRejectedValue(new BadRequestException(error));

    await request(app.getHttpServer())
      .post(baseUrl)
      .send(order)
      .expect(400, error);
  });
});
