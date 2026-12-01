import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input';
import { ts } from '@/lib/i18n/sheet';
import { useSheetStore } from '../store';

type TextField = 'name' | 'className' | 'playerName' | 'origin';

const i = ts.identity;

function TextInput({ field, label }: { field: TextField; label: string }) {
  const value = useSheetStore((s) => s.sheet.identity[field]);
  const edit = useSheetStore((s) => s.edit);
  const id = useId();
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        maxLength={field === 'origin' ? 120 : 80}
        onChange={(e) => edit((d) => void (d.identity[field] = e.target.value))}
        data-testid={`identity.${field}`}
      />
    </div>
  );
}

/** Nome, classe, jogador, origem e descrição (na ficha em branco, preenchidos à mão). */
export default function IdentityDialog({ onClose }: { onClose: () => void }) {
  const description = useSheetStore((s) => s.sheet.identity.description);
  const edit = useSheetStore((s) => s.edit);
  const descId = useId();
  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={i.editTitle}
      footer={
        <Button variant="primary" onClick={onClose}>
          {i.done}
        </Button>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput field="name" label={i.name} />
        <TextInput field="className" label={i.className} />
        <TextInput field="playerName" label={i.player} />
        <TextInput field="origin" label={i.origin} />
      </div>
      <div className="mt-3 space-y-1">
        <Label htmlFor={descId}>{i.description}</Label>
        <Textarea
          id={descId}
          value={description}
          maxLength={4000}
          placeholder={i.descriptionPlaceholder}
          onChange={(e) => edit((d) => void (d.identity.description = e.target.value))}
          className="min-h-32"
        />
      </div>
    </Dialog>
  );
}
