import type { SupportCheck, SupportCheckResult, SupportStatus } from '@grimorio/shared/support';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Panel } from '@/components/ui/panel';
import { useAuthStore } from '@/features/auth/store';
import { tsu } from '@/lib/i18n/support';
import { api } from '@/lib/api';

/** O último dia em que o apoio vale (a API manda o primeiro instante em que já não vale). */
function lastDay(validUntil: string): string {
  return new Date(Date.parse(validUntil) - 1).toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
  });
}

/**
 * Caixa "Seu apoio" (ADR-019), para quem está na conta. Não aparece se a API não tiver a chave
 * do Apoia.se ou não responder.
 */
export default function SupportBox() {
  const email = useAuthStore((s) => s.user?.email);
  const [status, setStatus] = useState<SupportStatus | null>(null);
  const [result, setResult] = useState<SupportCheckResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void api<SupportStatus>('/api/v1/me/support').then((res) => {
      if (alive && res.ok) setStatus(res.data);
    });
    return () => {
      alive = false;
    };
  }, [email]);

  if (!email || !status?.enabled) return null;

  async function check() {
    setBusy(true);
    setResult(null);
    const res = await api<SupportCheck>('/api/v1/me/support/check', { method: 'POST', body: {} });
    setBusy(false);
    if (res.ok) {
      setStatus(res.data.status);
      setResult(res.data.result);
    } else {
      setResult('unavailable');
    }
  }

  return (
    <Panel title={tsu.title}>
      <div className="space-y-2 text-sm" data-testid="support.box">
        {status.tier && status.validUntil ? (
          <>
            <p className="font-display text-lg font-bold">{tsu.active(tsu.tiers[status.tier])}</p>
            <p className="text-muted">{tsu.until(lastDay(status.validUntil))}</p>
          </>
        ) : (
          <p>{tsu.none}</p>
        )}
        <p className="break-words text-muted">{tsu.email(email)}</p>
        <Button onClick={() => void check()} disabled={busy} data-testid="support.check">
          {busy ? tsu.checking : tsu.check}
        </Button>
        <p role="status" className="font-bold">
          {result ? tsu.results[result] : null}
        </p>
      </div>
    </Panel>
  );
}
