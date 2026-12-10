/**
 * Apoio por assinatura (docs/adr/019-apoio-apoiase.md): as contas que o site e a API fazem do
 * mesmo jeito. Valores em centavos; o mês e a carência seguem o horário de Brasília (UTC−3).
 */
export const SUPPORT_TIERS = ['truque', 'misseis', 'bola_de_fogo', 'desejo'] as const;
export type SupportTier = (typeof SUPPORT_TIERS)[number];

/** Do maior para o menor: vale o primeiro que o valor pago no mês alcança. */
const MINIMUM_CENTS: [SupportTier, number][] = [
  ['desejo', 5000],
  ['bola_de_fogo', 2000],
  ['misseis', 1000],
  ['truque', 500],
];

/** Dia do mês seguinte até quando o apoio vale (cartão no 1º dia útil, boleto em até 3 dias). */
export const SUPPORT_GRACE_DAY = 5;

const BRASILIA_OFFSET_HOURS = 3;

export function tierFromPaid(cents: number): SupportTier | null {
  return MINIMUM_CENTS.find(([, min]) => cents >= min)?.[0] ?? null;
}

/** Mês (`2026-12`) em que um instante cai, no horário de Brasília. */
export function supportPeriod(now: Date): string {
  const local = new Date(now.getTime() - BRASILIA_OFFSET_HOURS * 3_600_000);
  return local.toISOString().slice(0, 7);
}

export function previousPeriod(period: string): string {
  const [year, month] = period.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 2, 1)).toISOString().slice(0, 7);
}

/** Primeiro instante em que o apoio pago no mês `period` já não vale (fim do dia 5 seguinte). */
export function supportValidUntil(period: string): Date {
  const [year, month] = period.split('-').map(Number);
  // `month` começa em 1; como índice do Date, já é o mês seguinte.
  return new Date(Date.UTC(year!, month!, SUPPORT_GRACE_DAY + 1, BRASILIA_OFFSET_HOURS));
}

/** `GET /api/v1/me/support`. */
export interface SupportStatus {
  /** A API tem a chave do Apoia.se. Sem ela, o site não mostra a caixa. */
  enabled: boolean;
  /** Nível em vigor (já contando a carência), ou `null`. */
  tier: SupportTier | null;
  validUntil: string | null;
  checkedAt: string | null;
}

/**
 * `POST /api/v1/me/support/check`:
 * - `active`: achou pagamento do mês que dá um nível;
 * - `not_found`: o Apoia.se não conhece apoio deste e-mail;
 * - `not_paid`: há apoio, mas o pagamento do mês ainda não entrou (ou é menor que o 1º nível);
 * - `wait`: conferiu há pouco;
 * - `unavailable`: o Apoia.se não respondeu (o que já valia continua valendo).
 */
export type SupportCheckResult = 'active' | 'not_found' | 'not_paid' | 'wait' | 'unavailable';

export interface SupportCheck {
  result: SupportCheckResult;
  status: SupportStatus;
}
