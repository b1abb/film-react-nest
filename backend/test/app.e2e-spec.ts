import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { APP_CONFIG, AppConfig } from '../src/app.config.provider';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { Film } from '../src/films/film.entity';
import { Schedule } from '../src/films/schedule.entity';
import { TicketRequestDto } from '../src/order/dto/order.dto';

const api = '/api/afisha';
const contacts = { email: 'test@example.com', phone: '+79999999999' };

describe('FILM! API', () => {
  let app: INestApplication;
  let database: DataSource;
  let admin: DataSource;
  let catalog: Film[];
  let film: Film;
  let otherFilm: Film;
  let session: Schedule;
  let nextSession: Schedule;
  let otherSession: Schedule;
  let ticket: TicketRequestDto;
  const schema = 'film_e2e_' + randomUUID().replace(/-/g, '');

  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;
    if (!url) {
      throw new Error('Укажите TEST_DATABASE_URL для тестовой PostgreSQL');
    }

    admin = await new DataSource({ type: 'postgres', url }).initialize();
    await admin.query(`CREATE SCHEMA "${schema}"`);

    const config: AppConfig = {
      port: 3000,
      database: {
        type: 'postgres',
        url,
        schema,
        extra: { options: `-c search_path=${schema}` },
      },
    };
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(APP_CONFIG)
      .useValue(config)
      .compile();

    app = module.createNestApplication();
    configureApp(app);
    await app.init();

    database = app.get(DataSource);
    await database.query(
      readFileSync(join(__dirname, 'postgres_initial_stub.sql'), 'utf8'),
    );

    catalog = await database.getRepository(Film).find({ order: { id: 'ASC' } });
    [film, otherFilm] = catalog;
    const schedules = (filmId: string) =>
      database.getRepository(Schedule).find({
        where: { filmId },
        order: { daytime: 'ASC', hall: 'ASC', id: 'ASC' },
      });
    [session, nextSession] = await schedules(film.id);
    [otherSession] = await schedules(otherFilm.id);
    ticket = { film: film.id, session: session.id, row: 1, seat: 1 };
  });

  afterAll(async () => {
    await app?.close();
    if (admin?.isInitialized) {
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.destroy();
      }
    }
  });

  const getSchedule = (id = film.id) =>
    request(app.getHttpServer()).get(`${api}/films/${id}/schedule`);

  const order = (tickets: (Partial<typeof ticket> & { price?: number })[]) =>
    request(app.getHttpServer())
      .post(`${api}/order`)
      .send({ ...contacts, tickets });

  it('returns the film catalog without booking or schedule data', async () => {
    const { body } = await request(app.getHttpServer())
      .get(`${api}/films`)
      .expect(200);
    expect(body.total).toBe(catalog.length);
    expect(body.items[0]).toMatchObject({
      title: film.title,
      image: film.image,
    });
    expect(body.items[0]).not.toHaveProperty('schedule');
    expect(body.items[0]).not.toHaveProperty('bookings');
  });

  it('returns the documented schedule shape and rejects an unknown film', async () => {
    const { body } = await getSchedule().expect(200);
    expect(body.items[0]).toEqual({
      id: session.id,
      daytime: session.daytime,
      hall: session.hall,
      rows: session.rows,
      seats: session.seats,
      price: session.price,
      taken: session.taken,
    });
    expect(typeof body.items[0].hall).toBe('string');
    await getSchedule(randomUUID()).expect(404);
  });

  it('rejects invalid schedule data read from PostgreSQL', async () => {
    const schedules = database.getRepository(Schedule);
    await schedules.update(session.id, { daytime: '2024-02-31T10:00:00Z' });
    try {
      await getSchedule().expect(500);
    } finally {
      await schedules.update(session.id, { daytime: session.daytime });
    }
  });

  it('validates ticket data and rejects the entire invalid order', async () => {
    const free = { ...ticket, seat: 7 };
    await order([free, { ...ticket, seat: session.seats + 1 }]).expect(400);
    await order([free, free]).expect(400);
    await order([{ film: film.id, row: 1, seat: 1 }]).expect(400);

    const { body } = await getSchedule().expect(200);
    expect(body.items[0].taken).not.toContain('1:7');
  });

  it('confirms tickets from multiple sessions and uses prices from PostgreSQL', async () => {
    const nextTicket = { ...ticket, session: nextSession.id };
    const { body } = await order([{ ...ticket, price: 1 }, nextTicket]).expect(
      200,
    );
    expect(body.total).toBe(2);
    expect(body.items).toMatchObject([
      {
        ...ticket,
        id: expect.any(String),
        daytime: session.daytime,
        price: session.price,
      },
      { ...nextTicket, id: expect.any(String), price: nextSession.price },
    ]);
    await order([ticket]).expect(400);

    const saved = await database
      .getRepository(Schedule)
      .createQueryBuilder('schedule')
      .addSelect('schedule.bookings')
      .where('schedule.id IN (:...ids)', { ids: [session.id, nextSession.id] })
      .getMany();
    expect(saved).toHaveLength(2);
    for (const [index, screening] of [session, nextSession].entries()) {
      const row = saved.find(({ id }) => id === screening.id);
      expect(row?.taken).toContain('1:1');
      expect(row?.bookings).toContainEqual({
        ...contacts,
        tickets: [body.items[index]],
      });
    }
  });

  it('allows only one concurrent request for the same seat', async () => {
    const bookedSeat = { ...ticket, seat: 2 };
    const first = order([bookedSeat]);
    const second = order([bookedSeat, { ...ticket, seat: 3 }]);
    const [a, b] = await Promise.all([first, second]);

    expect([a.status, b.status].sort()).toEqual([200, 400]);

    const { body } = await getSchedule().expect(200);
    expect(
      body.items[0].taken.filter((seat: string) => seat === '1:2'),
    ).toEqual(['1:2']);
    expect(body.items[0].taken.includes('1:3')).toBe(b.status === 200);
  });

  it('books different films in one order', async () => {
    await order([
      { ...ticket, seat: 4 },
      { film: otherFilm.id, session: otherSession.id, row: 1, seat: 4 },
    ]).expect(200);

    const a = await getSchedule().expect(200);
    const b = await getSchedule(otherFilm.id).expect(200);
    expect(a.body.items[0].taken).toContain('1:4');
    expect(b.body.items[0].taken).toContain('1:4');
  });

  it('does not leave a partial booking on a cross-film conflict', async () => {
    const contested = {
      film: otherFilm.id,
      session: otherSession.id,
      row: 1,
      seat: 5,
    };
    const [a, b] = await Promise.all([
      order([{ ...ticket, seat: 5 }, contested]),
      order([{ ...ticket, seat: 6 }, contested]),
    ]);

    expect([a.status, b.status].sort()).toEqual([200, 400]);
    const { body } = await getSchedule().expect(200);
    expect(body.items[0].taken.includes('1:5')).toBe(a.status === 200);
    expect(body.items[0].taken.includes('1:6')).toBe(b.status === 200);
  });
});
