/**
 * Mantém a API acordada (Render grátis dorme depois de 15 min sem pedido e leva ~40 s para voltar).
 * O gatilho agendado do Worker (`triggers.crons` em wrangler.jsonc) chama `/health` de tempos em
 * tempos. `/health` só diz "estou de pé": não abre conexão com o banco, então não gasta a cota do
 * Neon (docs/monitoramento.md, seção 3).
 */
import { parseOrigin, type ApiProxyEnv } from './api-proxy';

/** Acordar leva até ~1 min; esperar mais que isso não adianta. */
const WAKE_TIMEOUT_MS = 70_000;

export type KeepAwakeResult =
  | { ok: true; status: number }
  | { ok: false; reason: 'not-configured' | 'failed'; status?: number };

export async function keepApiAwake(
  env: ApiProxyEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<KeepAwakeResult> {
  const origin = parseOrigin(env.API_ORIGIN);
  if (!origin) return { ok: false, reason: 'not-configured' };
  try {
    const res = await fetchImpl(new URL('/health', origin), {
      method: 'GET',
      headers: { 'user-agent': 'grimorio-keep-awake' },
      signal: AbortSignal.timeout(WAKE_TIMEOUT_MS),
    });
    return res.ok
      ? { ok: true, status: res.status }
      : { ok: false, reason: 'failed', status: res.status };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
