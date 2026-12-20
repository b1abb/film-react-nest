import { Injectable, NotFoundException } from '@nestjs/common';
import { ListDto } from '../list.dto';
import { FilmsRepository } from '../repository/films.repository';

@Injectable()
export class FilmsService {
  constructor(private readonly repository: FilmsRepository) {}

  async list() {
    return new ListDto(await this.repository.list());
  }

  async schedule(id: string) {
    const schedule = await this.repository.findSchedule(id);
    if (!schedule) {
      throw new NotFoundException({ error: 'Фильм не найден' });
    }

    return new ListDto(schedule);
  }
}
