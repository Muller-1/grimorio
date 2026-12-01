import type { RollEntry } from '../store';
import { RollResultView } from './RollResultView';

export function RollList({ entries, testId }: { entries: RollEntry[]; testId: string }) {
  return (
    <ol className="divide-y divide-border">
      {entries.map((entry, i) => (
        <li key={entry.id} className="py-2.5" data-testid={`${testId}.${i}`}>
          <RollResultView entry={entry} compact />
        </li>
      ))}
    </ol>
  );
}
