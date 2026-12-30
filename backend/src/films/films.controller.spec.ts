import { INestApplication, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { configureApp } from '../configure-app';
import { FilmsController } from './films.controller';
import { FilmsService } from './films.service';

describe('FilmsController', () => {
  const filmId = '826ea43e-a0b1-42b8-a88e-da738ece9c8b';
  const baseUrl = '/api/afisha/films';
  const films = { list: jest.fn(), schedule: jest.fn() };
  let app: INestApplication;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [FilmsController],
      providers: [{ provide: FilmsService, useValue: films }],
    }).compile();

    app = module.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(() => jest.resetAllMocks());

  afterAll(async () => {
    await app?.close();
  });

  it('returns the catalog from the films service', async () => {
    const catalog = { total: 1, items: [{ id: filmId, title: 'FILM!' }] };
    films.list.mockResolvedValue(catalog);

    await request(app.getHttpServer()).get(baseUrl).expect(200, catalog);
    expect(films.list).toHaveBeenCalledTimes(1);
  });

  it('passes the film UUID to the service and returns its schedule', async () => {
    const schedule = { total: 0, items: [] };
    films.schedule.mockResolvedValue(schedule);

    await request(app.getHttpServer())
      .get(`${baseUrl}/${filmId}/schedule`)
      .expect(200, schedule);
    expect(films.schedule).toHaveBeenCalledWith(filmId);
  });

  it('rejects a malformed film ID before calling the service', async () => {
    await request(app.getHttpServer())
      .get(`${baseUrl}/invalid/schedule`)
      .expect(400);
    expect(films.schedule).not.toHaveBeenCalled();
  });

  it('returns 404 when the requested film does not exist', async () => {
    const error = { error: 'Фильм не найден' };
    films.schedule.mockRejectedValue(new NotFoundException(error));

    await request(app.getHttpServer())
      .get(`${baseUrl}/${filmId}/schedule`)
      .expect(404, error);
  });
});
