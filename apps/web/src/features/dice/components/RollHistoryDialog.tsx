import { Dialog } from '@/components/ui/dialog';
import { t } from '@/lib/i18n';
import type { RollEntry } from '../store';
import { RollList } from './RollList';

/** O histórico inteiro da sessão, rolando dentro do diálogo. */
export default function RollHistoryDialog({
  entries,
  onClose,
}: {
  entries: RollEntry[];
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={t.dice.historyTitle}>
      <RollList entries={entries} testId="roll.history-all" />
    </Dialog>
  );
}
