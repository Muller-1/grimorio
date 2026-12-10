import { describe, expect, it } from 'vitest';
import { apoiaseSource } from './source';

const answering = (status: number, body: unknown) => {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const impl = (async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string> });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { source: apoiaseSource('chave', 'segredo', impl), calls };
};

describe('apoiaseSource', () => {
  it('manda a chave e o segredo, e lê o valor em reais', async () => {
    const { source, calls } = answering(200, {
      isBacker: true,
      isPaidThisMonth: true,
      thisMonthPaidValue: 20,
    });
    expect(await source.check('a+b@exemplo.com')).toEqual({
      ok: true,
      backer: true,
      paid: true,
      paidCents: 2000,
    });
    expect(calls[0]!.url).toBe('https://api.apoia.se/backers/charges/a%2Bb%40exemplo.com');
    expect(calls[0]!.headers).toMatchObject({
      'x-api-key': 'chave',
      authorization: 'Bearer segredo',
    });
  });

  it('e-mail desconhecido vem sem o valor', async () => {
    const { source } = answering(200, { isBacker: false, isPaidThisMonth: false });
    expect(await source.check('x@exemplo.com')).toEqual({
      ok: true,
      backer: false,
      paid: false,
      paidCents: 0,
    });
  });

  it.each([
    [401, 'unauthorized'],
    [429, 'rate_limited'],
    [500, 'unavailable'],
  ] as const)('status %i → %s', async (status, reason) => {
    expect(await answering(status, {}).source.check('x@exemplo.com')).toEqual({
      ok: false,
      reason,
    });
  });

  it('resposta fora do formato ou rede caída não vira "não apoia"', async () => {
    expect(await answering(200, { message: 'oi' }).source.check('x@exemplo.com')).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    const down = apoiaseSource('k', 's', (async () => {
      throw new Error('rede');
    }) as unknown as typeof fetch);
    expect(await down.check('x@exemplo.com')).toEqual({ ok: false, reason: 'unavailable' });
  });
});
