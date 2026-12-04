import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './env.js';

describe('parseServerEnv', () => {
  it('parses valid environment variables with defaults', () => {
    const env = parseServerEnv({
      DATABASE_URL: 'postgresql://shopwave:pass@localhost:5432/shopwave',
      SESSION_SECRET: 'a-very-secure-session-secret-32-chars',
    });

    expect(env.NODE_ENV).toBe('development');
    expect(env.REDIS_URL).toBe('redis://localhost:6379');
  });

  it('rejects non-postgres DATABASE_URL', () => {
    expect(() =>
      parseServerEnv({
        DATABASE_URL: 'mysql://localhost:3306/db',
      }),
    ).toThrow(/DATABASE_URL must be a PostgreSQL connection string/);
  });

  it('rejects short SESSION_SECRET', () => {
    expect(() =>
      parseServerEnv({
        DATABASE_URL: 'postgresql://localhost:5432/db',
        SESSION_SECRET: 'too-short',
      }),
    ).toThrow(/SESSION_SECRET must be at least 32 characters/);
  });
});
