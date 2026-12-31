import { LoggerService, LogLevel } from '@nestjs/common';
import { inspect } from 'node:util';

export abstract class StructuredLogger implements LoggerService {
  abstract formatMessage(
    level: LogLevel,
    message: unknown,
    ...optionalParams: unknown[]
  ): string;

  log(message: unknown, ...params: unknown[]) {
    console.log(this.formatMessage('log', message, ...params));
  }

  error(message: unknown, ...params: unknown[]) {
    console.error(this.formatMessage('error', message, ...params));
  }

  warn(message: unknown, ...params: unknown[]) {
    console.warn(this.formatMessage('warn', message, ...params));
  }

  debug(message: unknown, ...params: unknown[]) {
    console.debug(this.formatMessage('debug', message, ...params));
  }

  verbose(message: unknown, ...params: unknown[]) {
    console.info(this.formatMessage('verbose', message, ...params));
  }

  fatal(message: unknown, ...params: unknown[]) {
    console.error(this.formatMessage('fatal', message, ...params));
  }

  protected stringify(value: unknown): string {
    try {
      return (
        JSON.stringify(value, (_key, field: unknown) => {
          if (field instanceof Error) {
            return {
              name: field.name,
              message: field.message,
              stack: field.stack,
            };
          }
          return typeof field === 'bigint' ? field.toString() : field;
        }) ?? 'null'
      );
    } catch {
      return JSON.stringify(
        inspect(value, { getters: false, customInspect: false }),
      );
    }
  }
}
