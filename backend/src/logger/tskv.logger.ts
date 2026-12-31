import { Injectable, LogLevel } from '@nestjs/common';
import { StructuredLogger } from './structured.logger';

@Injectable()
export class TSKVLogger extends StructuredLogger {
  formatMessage(
    level: LogLevel,
    message: unknown,
    ...optionalParams: unknown[]
  ) {
    const value =
      typeof message === 'string' ? message : this.stringify(message);
    return [
      `level=${level}`,
      `message=${this.escape(value)}`,
      `optionalParams=${this.escape(this.stringify(optionalParams))}`,
    ].join('\t');
  }

  private escape(value: string) {
    return value
      .replace(/\\/g, '\\\\')
      .replace(/\t/g, '\\t')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\0/g, '\\0');
  }
}
