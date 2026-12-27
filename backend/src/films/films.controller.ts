import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { FilmsService } from './films.service';

@Controller('films')
export class FilmsController {
  constructor(private readonly films: FilmsService) {}

  @Get()
  list() {
    return this.films.list();
  }

  @Get(':id/schedule')
  schedule(@Param('id', ParseUUIDPipe) id: string) {
    return this.films.schedule(id);
  }
}
