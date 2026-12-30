import { Injectable, LogLevel } from '@nestjs/common';
import { StructuredLogger } from './structured.logger';

@Injectable()
export class JsonLogger extends StructuredLogger {
  formatMessage(
    level: LogLevel,
    message: unknown,
    ...optionalParams: unknown[]
  ) {
    const fields = [
      `"level":${this.stringify(level)}`,
      `"message":${this.stringify(message ?? null)}`,
      `"optionalParams":[${optionalParams.map((param) => this.stringify(param)).join(',')}]`,
    ];
    return `{${fields.join(',')}}`;
  }
}
