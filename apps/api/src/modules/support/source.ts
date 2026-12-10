/**
 * De onde vem a resposta "esta pessoa apoia?". Hoje, a API pública do Apoia.se (versão 0.1):
 * `GET /backers/charges/<email>` com `x-api-key` e `authorization: Bearer <segredo>`. Os testes
 * usam uma fonte falsa.
 *
 * O e-mail vai no endereço do pedido, então nada daqui registra o endereço nem o e-mail no log.
 */
export type SupportAnswer =
  | { ok: true; backer: boolean; paid: boolean; paidCents: number }
  | { ok: false; reason: 'unauthorized' | 'rate_limited' | 'unavailable' };

export interface SupportSource {
  check(email: string): Promise<SupportAnswer>;
}

const BASE_URL = 'https://api.apoia.se/backers/charges/';
const TIMEOUT_MS = 8_000;

export function apoiaseSource(
  key: string,
  secret: string,
  fetchImpl: typeof fetch = fetch,
): SupportSource {
  return {
    async check(email) {
      try {
        const response = await fetchImpl(BASE_URL + encodeURIComponent(email), {
          headers: {
            accept: 'application/json',
            'x-api-key': key,
            authorization: `Bearer ${secret}`,
          },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 401 || response.status === 403) {
          return { ok: false, reason: 'unauthorized' };
        }
        if (response.status === 429) return { ok: false, reason: 'rate_limited' };
        if (!response.ok) return { ok: false, reason: 'unavailable' };
        const body = (await response.json()) as Record<string, unknown> | null;
        if (typeof body?.isBacker !== 'boolean') return { ok: false, reason: 'unavailable' };
        const value = body.thisMonthPaidValue;
        return {
          ok: true,
          backer: body.isBacker,
          paid: body.isPaidThisMonth === true,
          // A documentação só diz "inteiro": lido em reais. Conferir no primeiro apoio real.
          paidCents: typeof value === 'number' && value > 0 ? Math.round(value * 100) : 0,
        };
      } catch {
        return { ok: false, reason: 'unavailable' };
      }
    },
  };
}
