import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Connection, createConnection } from 'mongoose';
import * as request from 'supertest';
import { APP_CONFIG } from '../src/app.config.provider';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { FilmRecord } from '../src/repository/film.schema';
import { FilmsRepository } from '../src/repository/films.repository';
import { MongoFilmsRepository } from '../src/repository/mongo-films.repository';

const fixture = JSON.parse(
  readFileSync(join(__dirname, 'mongodb_initial_stub.json'), 'utf8'),
) as FilmRecord[];
const [film, otherFilm] = fixture;
const [session, nextSession] = film.schedule;
const [otherSession] = otherFilm.schedule;
const api = '/api/afisha';
const contacts = { email: 'test@example.com', phone: '+79999999999' };
const ticket = { film: film.id, session: session.id, row: 1, seat: 1 };

describe('FILM! API', () => {
  let app: INestApplication;
  let database: Connection;

  beforeAll(async () => {
    const url = process.env.TEST_DATABASE_URL;
    if (!url) {
      throw new Error('Укажите TEST_DATABASE_URL для тестовой MongoDB');
    }
    const dbName = `film_e2e_${randomUUID()}`;
    database = await createConnection(url, {
      dbName,
      serverSelectionTimeoutMS: 3000,
    }).asPromise();
    await database.collection<FilmRecord>('films').insertMany(fixture);

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(APP_CONFIG)
      .useValue({ port: 3000, database: { url } })
      .overrideProvider(FilmsRepository)
      .useValue(new MongoFilmsRepository(database))
      .compile();

    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (database) {
      await database.dropDatabase();
    }
    await app?.close();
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
    expect(body.total).toBe(fixture.length);
    expect(body.items[0]).toMatchObject({
      title: film.title,
      image: film.image,
    });
    expect(body.items[0]).not.toHaveProperty('schedule');
    expect(body.items[0]).not.toHaveProperty('bookings');
  });

  it('validates ticket data and rejects the entire invalid order', async () => {
    const free = { ...ticket, seat: 7 };
    await order([free, { ...ticket, seat: session.seats + 1 }]).expect(400);
    await order([free, free]).expect(400);
    await order([{ film: film.id, row: 1, seat: 1 }]).expect(400);

    const { body } = await getSchedule().expect(200);
    expect(body.items[0].taken).not.toContain('1:7');
  });

  it('confirms tickets from multiple sessions and uses prices from MongoDB', async () => {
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

    const saved = await database
      .collection<FilmRecord>('films')
      .findOne({ id: film.id });
    if (!saved) throw new Error('В тестовой базе отсутствует фильм');
    expect(saved.schedule[0].taken).toContain('1:1');
    expect(saved.schedule[1].taken).toContain('1:1');
    expect(saved.bookings).toContainEqual({ ...contacts, tickets: body.items });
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

  it('books different films together on a replica set', async () => {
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
