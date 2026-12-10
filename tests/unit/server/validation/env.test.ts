import { describe, expect, it } from 'vitest';
import { parseAggregatorEnv, parseServerEnv } from '../../../../server/validation/env';

const VALID = {
  DATABASE_URL: 'postgres://veyro:s3cret@db:5432/veyro',
  NODE_ENV: 'development',
};

describe('parseServerEnv', () => {
  it('returns the typed configuration of a valid environment', () => {
    expect(parseServerEnv({ ...VALID, UNRELATED: 'ignored' })).toEqual(VALID);
  });

  it('accepts the postgresql:// scheme', () => {
    const url = 'postgresql://veyro:s3cret@db:5432/veyro';
    expect(parseServerEnv({ ...VALID, DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it.each(['development', 'production', 'test'])('accepts NODE_ENV=%s', (nodeEnv) => {
    expect(parseServerEnv({ ...VALID, NODE_ENV: nodeEnv }).NODE_ENV).toBe(nodeEnv);
  });

  it('names a missing variable', () => {
    expect(() => parseServerEnv({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL/);
  });

  it('names every invalid variable at once', () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL[\s\S]*NODE_ENV/);
  });

  it('rejects a database URL with another scheme', () => {
    expect(() => parseServerEnv({ ...VALID, DATABASE_URL: 'mysql://veyro:s3cret@db:3306/veyro' })).toThrow(
      /DATABASE_URL: must be a postgres/,
    );
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => parseServerEnv({ ...VALID, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('never includes a value in the error, which would leak the database password', () => {
    let message = '';
    try {
      parseServerEnv({ DATABASE_URL: 'mysql://veyro:s3cret@db/veyro', NODE_ENV: 'staging' });
    } catch (error) {
      if (error instanceof Error) {
        message = error.message;
      }
    }
    expect(message).toMatch(/DATABASE_URL[\s\S]*NODE_ENV/);
    expect(message).not.toMatch(/s3cret|staging/);
  });
});

describe('parseAggregatorEnv', () => {
  it('reads the public URL included in the User-Agent (AGG-02)', () => {
    expect(parseAggregatorEnv({ ...VALID, PUBLIC_URL: 'https://veyro.example' })).toEqual({ ...VALID, PUBLIC_URL: 'https://veyro.example' });
  });

  it('requires PUBLIC_URL', () => {
    expect(() => parseAggregatorEnv(VALID)).toThrow(/PUBLIC_URL/);
  });

  it('rejects a PUBLIC_URL that is not http(s)', () => {
    expect(() => parseAggregatorEnv({ ...VALID, PUBLIC_URL: 'ftp://veyro.example' })).toThrow(/PUBLIC_URL: must be an http/);
  });
});
