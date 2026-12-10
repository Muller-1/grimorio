/**
 * Apoio da conta (ADR-019). Consulta o Apoia.se pouco: ao tocar em "conferir" (no máximo 1 vez
 * a cada 10 minutos) e, sozinho, depois da carência de quem pagou no mês anterior (no máximo
 * 3 vezes no mês, uma por dia). Erro deles nunca tira o nível de ninguém.
 */
import {
  previousPeriod,
  supportPeriod,
  supportValidUntil,
  tierFromPaid,
  type SupportCheck,
  type SupportStatus,
} from '@grimorio/shared/support';
import { eq, lt, sql } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import type { Orm } from '../../db/client';
import { supportApiUsage, supporters } from '../../db/schema';
import type { Ports } from '../../ports';
import type { SupportSource } from './source';

export const CHECK_COOLDOWN_MS = 10 * 60_000;
const AUTO_RETRY_MS = 24 * 3_600_000;
const AUTO_ATTEMPTS = 3;
/** O limite do Apoia.se é 5.000 por mês; as consultas automáticas param antes. */
export const MONTHLY_LIMIT = 5000;
export const MONTHLY_AUTO_LIMIT = 4500;

type Row = typeof supporters.$inferSelect;

export function supportService(
  orm: Orm,
  ports: Ports,
  source: SupportSource | null,
  log: FastifyBaseLogger,
) {
  const find = async (userId: string): Promise<Row | undefined> =>
    (await orm.select().from(supporters).where(eq(supporters.userId, userId)))[0];

  function toStatus(row: Row | undefined): SupportStatus {
    const until = row?.paidPeriod ? supportValidUntil(row.paidPeriod) : null;
    const active = Boolean(row?.tier && until && ports.clock.now() < until);
    return {
      enabled: source !== null,
      tier: active ? row!.tier : null,
      validUntil: active ? until!.toISOString() : null,
      checkedAt: row?.checkedAt.toISOString() ?? null,
    };
  }

  /** Reserva uma consulta no contador do mês; `false` se o limite acabou. */
  async function takeQuota(limit: number): Promise<boolean> {
    const rows = await orm
      .insert(supportApiUsage)
      .values({ period: supportPeriod(ports.clock.now()), count: 1 })
      .onConflictDoUpdate({
        target: supportApiUsage.period,
        set: { count: sql`${supportApiUsage.count} + 1` },
        setWhere: lt(supportApiUsage.count, limit),
      })
      .returning();
    if (rows.length === 0) log.warn({ limit }, 'apoiase: limite de consultas do mês atingido');
    return rows.length > 0;
  }

  /** Pergunta à fonte e grava o que mudou. A linha da conta já tem que existir. */
  async function ask(userId: string, email: string): Promise<SupportCheck['result']> {
    const answer = await source!.check(email);
    if (!answer.ok) {
      const level = answer.reason === 'unauthorized' ? 'error' : 'warn';
      log[level]({ reason: answer.reason }, 'apoiase: consulta falhou');
      return 'unavailable';
    }
    const tier = answer.paid ? tierFromPaid(answer.paidCents) : null;
    if (!tier) return answer.backer ? 'not_paid' : 'not_found';
    // Só o valor, sem nada de quem é: serve para conferir a unidade que o Apoia.se manda.
    log.info({ paidCents: answer.paidCents, tier }, 'apoiase: apoio confirmado');
    await orm
      .update(supporters)
      .set({ tier, paidCents: answer.paidCents, paidPeriod: supportPeriod(ports.clock.now()) })
      .where(eq(supporters.userId, userId));
    return 'active';
  }

  return {
    /** O que vale agora; confere de novo sozinho se o mês virou para quem apoiava. */
    async status(userId: string, email: string): Promise<SupportStatus> {
      const row = await find(userId);
      if (!source || !row?.paidPeriod) return toStatus(row);
      const now = ports.clock.now();
      const period = supportPeriod(now);
      const attempts = row.attemptsPeriod === period ? row.attempts : 0;
      const due =
        row.paidPeriod === previousPeriod(period) &&
        now >= supportValidUntil(row.paidPeriod) &&
        attempts < AUTO_ATTEMPTS &&
        now.getTime() - row.checkedAt.getTime() >= AUTO_RETRY_MS;
      if (!due || !(await takeQuota(MONTHLY_AUTO_LIMIT))) return toStatus(row);
      await orm
        .update(supporters)
        .set({ checkedAt: now, attempts: attempts + 1, attemptsPeriod: period })
        .where(eq(supporters.userId, userId));
      await ask(userId, email);
      return toStatus(await find(userId));
    },

    /** O botão "Já apoio — conferir". */
    async check(userId: string, email: string): Promise<SupportCheck> {
      const done = async (result: SupportCheck['result']) => ({
        result,
        status: toStatus(await find(userId)),
      });
      if (!source) return done('unavailable');
      const now = ports.clock.now();
      // Marca a hora antes de perguntar, numa operação só: dois toques seguidos viram uma consulta.
      const claimed = await orm
        .insert(supporters)
        .values({ userId, checkedAt: now })
        .onConflictDoUpdate({
          target: supporters.userId,
          set: { checkedAt: now },
          setWhere: lt(supporters.checkedAt, new Date(now.getTime() - CHECK_COOLDOWN_MS + 1)),
        })
        .returning();
      if (claimed.length === 0) return done('wait');
      if (!(await takeQuota(MONTHLY_LIMIT))) return done('unavailable');
      return done(await ask(userId, email));
    },
  };
}
