import { JsonLogger } from './json.logger';
import { TSKVLogger } from './tskv.logger';

const channels = [
  ['log', 'log'],
  ['error', 'error'],
  ['warn', 'warn'],
  ['debug', 'debug'],
  ['verbose', 'info'],
  ['fatal', 'error'],
] as const;

afterEach(() => {
  jest.restoreAllMocks();
});

describe('JsonLogger', () => {
  const logger = new JsonLogger();

  it.each(channels)('writes a JSON record at level %s', (level, channel) => {
    const output = jest.spyOn(console, channel).mockImplementation(() => {});
    const message = { text: 'first\nsecond', count: 2 };

    logger[level](message, 'Catalog');

    expect(output).toHaveBeenCalledTimes(1);
    expect(output).toHaveBeenCalledWith(
      JSON.stringify({ level, message, optionalParams: ['Catalog'] }),
    );
  });

  it('includes the message and stack of logged errors', () => {
    const error = new Error('Database unavailable');

    expect(JSON.parse(logger.formatMessage('error', error))).toEqual({
      level: 'error',
      message: { name: 'Error', message: error.message, stack: error.stack },
      optionalParams: [],
    });
  });

  it('keeps unsupported JSON values valid in messages and parameters', () => {
    const record = logger.formatMessage(
      'warn',
      Symbol('id'),
      undefined,
      () => 1,
    );

    expect(JSON.parse(record)).toEqual({
      level: 'warn',
      message: null,
      optionalParams: [null, null],
    });
  });

  it('keeps the JSON record shape when a message contains a circular reference', () => {
    const message: { self?: unknown } = {};
    message.self = message;

    expect(
      JSON.parse(logger.formatMessage('debug', message, 'Catalog')),
    ).toEqual({
      level: 'debug',
      message: expect.stringContaining('Circular'),
      optionalParams: ['Catalog'],
    });
  });
});

describe('TSKVLogger', () => {
  const logger = new TSKVLogger();

  it.each(channels)('writes a TSKV record at level %s', (level, channel) => {
    const output = jest.spyOn(console, channel).mockImplementation(() => {});

    logger[level]('Catalog loaded', 'Catalog');

    expect(output).toHaveBeenCalledTimes(1);
    expect(output).toHaveBeenCalledWith(
      `level=${level}\tmessage=Catalog loaded\toptionalParams=["Catalog"]`,
    );
  });

  it('escapes control characters without adding fields or line breaks', () => {
    const record = logger.formatMessage('debug', 'a=b\\c\td\ne\rf\0');

    expect(record.split('\t')).toEqual([
      'level=debug',
      'message=a=b\\\\c\\td\\ne\\rf\\0',
      'optionalParams=[]',
    ]);
  });

  it('serializes an object as a single string field', () => {
    expect(logger.formatMessage('log', { count: 2 }).split('\t')).toEqual([
      'level=log',
      'message={"count":2}',
      'optionalParams=[]',
    ]);
  });
});
