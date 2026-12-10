import { randomUUID } from 'node:crypto';
import type { SupportCheck, SupportStatus } from '@grimorio/shared/support';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { supportApiUsage, supporters, users } from '../../db/schema';
import { controllableClock } from '../../ports';
import { TEST_TOKEN } from '../../testing/env';
import { loginAs, startApp, testDatabase } from '../../testing/int-helpers';
import { MONTHLY_LIMIT } from './service';
import type { SupportAnswer } from './source';

const paid = (reais: number): SupportAnswer => ({
  ok: true,
  backer: true,
  paid: true,
  paidCents: reais * 100,
});
const unknown: SupportAnswer = { ok: true, backer: false, paid: false, paidCents: 0 };
const down: SupportAnswer = { ok: false, reason: 'unavailable' };

describe('apoio', () => {
  const clock = controllableClock();
  const db = testDatabase();
  let answer: SupportAnswer = unknown;
  const asked: string[] = [];
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await startApp(
      { ENABLE_TEST_API: true, TEST_API_TOKEN: TEST_TOKEN },
      {
        ports: { clock },
        supportSource: {
          async check(email) {
            asked.push(email);
            return answer;
          },
        },
      },
    );
  });
  afterAll(async () => {
    await app.close();
    await db.close();
  });
  beforeEach(async () => {
    await db.orm.delete(supportApiUsage);
    clock.set('2026-12-10T12:00:00Z');
    answer = unknown;
    asked.length = 0;
  });

  async function person() {
    const email = `apoio-${randomUUID()}@exemplo.com`;
    const { cookie, userId } = await loginAs(app, { email });
    return {
      email,
      userId,
      status: async () =>
        (
          await app.inject({ url: '/api/v1/me/support', headers: { cookie } })
        ).json<SupportStatus>(),
      check: async () =>
        (
          await app.inject({
            method: 'POST',
            url: '/api/v1/me/support/check',
            headers: { cookie },
          })
        ).json<SupportCheck>(),
    };
  }

  it('sem login responde 401', async () => {
    expect((await app.inject({ url: '/api/v1/me/support' })).statusCode).toBe(401);
    const res = await app.inject({ method: 'POST', url: '/api/v1/me/support/check' });
    expect(res.statusCode).toBe(401);
  });

  it('antes de conferir não há nível e o Apoia.se não é consultado', async () => {
    const me = await person();
    expect(await me.status()).toEqual({
      enabled: true,
      tier: null,
      validUntil: null,
      checkedAt: null,
    });
    expect(asked).toEqual([]);
  });

  it('conferir com apoio pago dá o nível até o dia 5, com o e-mail da própria conta', async () => {
    const me = await person();
    answer = paid(20);
    const done = await me.check();
    expect(done.result).toBe('active');
    expect(done.status).toMatchObject({
      tier: 'bola_de_fogo',
      validUntil: '2027-01-06T03:00:00.000Z',
    });
    expect(asked).toEqual([me.email]);
  });

  it('quem não apoia ou ainda não pagou fica sem nível', async () => {
    expect((await (await person()).check()).result).toBe('not_found');
    answer = { ok: true, backer: true, paid: false, paidCents: 0 };
    expect((await (await person()).check()).result).toBe('not_paid');
  });

  it('só consulta de novo depois de 10 minutos', async () => {
    const me = await person();
    await me.check();
    expect((await me.check()).result).toBe('wait');
    expect(asked).toHaveLength(1);
    clock.advance(10 * 60_000);
    answer = paid(5);
    expect((await me.check()).status.tier).toBe('truque');
  });

  it('Apoia.se fora do ar não tira o nível', async () => {
    const me = await person();
    answer = paid(10);
    await me.check();
    clock.advance(11 * 60_000);
    answer = down;
    const done = await me.check();
    expect(done.result).toBe('unavailable');
    expect(done.status.tier).toBe('misseis');
  });

  it('depois da carência confere sozinho: renova quem pagou', async () => {
    const me = await person();
    answer = paid(50);
    await me.check();
    clock.set('2027-01-03T12:00:00Z');
    expect((await me.status()).tier).toBe('desejo');
    expect(asked).toHaveLength(1);
    clock.set('2027-01-07T12:00:00Z');
    expect((await me.status()).validUntil).toBe('2027-02-06T03:00:00.000Z');
    expect(asked).toHaveLength(2);
  });

  it('quem parou de apoiar perde o nível, com no máximo 3 consultas no mês', async () => {
    const me = await person();
    answer = paid(5);
    await me.check();
    answer = unknown;
    for (const day of ['07', '07', '08', '09', '10', '11']) {
      clock.set(`2027-01-${day}T12:00:00Z`);
      expect((await me.status()).tier).toBe(null);
    }
    expect(asked).toHaveLength(4);
  });

  it('com o limite do mês esgotado, não consulta', async () => {
    const me = await person();
    await db.orm.insert(supportApiUsage).values({ period: '2026-12', count: MONTHLY_LIMIT });
    expect((await me.check()).result).toBe('unavailable');
    expect(asked).toEqual([]);
  });

  it('o apoio de uma conta não aparece em outra, e some junto com a conta', async () => {
    const backer = await person();
    answer = paid(20);
    await backer.check();
    expect((await (await person()).status()).tier).toBe(null);
    const rows = () => db.orm.select().from(supporters).where(eq(supporters.userId, backer.userId));
    expect(await rows()).toHaveLength(1);
    await db.orm.delete(users).where(eq(users.id, backer.userId));
    expect(await rows()).toHaveLength(0);
  });
});
