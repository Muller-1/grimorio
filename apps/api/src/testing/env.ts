import type { Env } from '../config/env';

export const TEST_TOKEN = 'token-de-teste-com-mais-de-32-caracteres';

/** Ambiente de teste já validado; `overrides` troca o que o teste precisar. */
export function testEnv(overrides: Partial<Env> = {}): Env {
  return {
    APP_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: 0,
    LOG_LEVEL: 'silent',
    DATABASE_URL: 'postgres://app:app@localhost:5432/app_test',
    DATABASE_POOL_MAX: 10,
    SITE_URL: 'http://localhost:5173',
    TRUSTED_ORIGINS: [],
    AUTH_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres',
    GOOGLE_CLIENT_ID: undefined,
    GOOGLE_CLIENT_SECRET: undefined,
    APOIASE_API_KEY: undefined,
    APOIASE_API_SECRET: undefined,
    ENABLE_TEST_API: false,
    ...overrides,
  };
}
