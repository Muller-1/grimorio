import { lazy, Suspense, useState } from 'react';
import { Button } from '@/components/ui/button';
import { t } from '@/lib/i18n';
import type { RollEntry } from '../store';
import { RollList } from './RollList';

// O diálogo só carrega quando a pessoa pede o histórico inteiro (a /dados fica leve).
const RollHistoryDialog = lazy(() => import('./RollHistoryDialog'));

/**
 * Lista de rolagens, a mais recente em cima. Com `limit`, mostra só as últimas e um
 * "Exibir tudo" que abre o histórico inteiro num diálogo (a página não cresce sem fim).
 */
export function RollHistory({ entries, limit }: { entries: RollEntry[]; limit?: number }) {
  const [all, setAll] = useState(false);
  if (entries.length === 0) return <p className="text-sm text-muted">{t.dice.historyEmpty}</p>;
  const cut = limit !== undefined && entries.length > limit;
  return (
    <>
      <RollList entries={cut ? entries.slice(0, limit) : entries} testId="roll.history" />
      {cut ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 w-full"
          onClick={() => setAll(true)}
          data-testid="roll.history-show-all"
        >
          {t.dice.historyShowAll(entries.length)}
        </Button>
      ) : null}
      {cut && all ? (
        <Suspense fallback={null}>
          <RollHistoryDialog entries={entries} onClose={() => setAll(false)} />
        </Suspense>
      ) : null}
    </>
  );
}
