import { describe, expect, it } from 'vitest';
import { keepApiAwake } from './keep-awake';

const env = { API_ORIGIN: 'https://api.onrender.com/', API_PROXY_SECRET: 'segredo' };

describe('manter a API acordada', () => {
  it('chama só /health, sem o segredo do repasse', async () => {
    const calls: { url: string; headers: HeadersInit | undefined }[] = [];
    const fake = (async (url: URL, init?: RequestInit) => {
      calls.push({ url: url.toString(), headers: init?.headers });
      return new Response('{"status":"ok"}');
    }) as unknown as typeof fetch;
    expect(await keepApiAwake(env, fake)).toEqual({ ok: true, status: 200 });
    expect(calls.map((c) => c.url)).toEqual(['https://api.onrender.com/health']);
    expect(JSON.stringify(calls[0]?.headers)).not.toContain('segredo');
  });

  it('sem API_ORIGIN (ou inválida) não chama nada', async () => {
    const fake = (async () => {
      throw new Error('não deveria chamar');
    }) as unknown as typeof fetch;
    expect(await keepApiAwake({}, fake)).toEqual({ ok: false, reason: 'not-configured' });
    expect(await keepApiAwake({ API_ORIGIN: 'ftp://x' }, fake)).toEqual({
      ok: false,
      reason: 'not-configured',
    });
  });

  it('API fora do ar ou lenta não derruba o gatilho', async () => {
    const down = (async () => new Response('', { status: 503 })) as unknown as typeof fetch;
    expect(await keepApiAwake(env, down)).toEqual({ ok: false, reason: 'failed', status: 503 });
    const boom = (async () => {
      throw new Error('rede');
    }) as unknown as typeof fetch;
    expect(await keepApiAwake(env, boom)).toEqual({ ok: false, reason: 'failed' });
  });
});
