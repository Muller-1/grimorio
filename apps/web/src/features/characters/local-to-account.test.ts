import { createBlankSheet } from '@grimorio/shared';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';

/** localStorage em memória (os testes rodam no Node). */
const memory = new Map<string, string>();
beforeAll(() => {
  Object.assign(globalThis, {
    localStorage: {
      getItem: (k: string) => memory.get(k) ?? null,
      setItem: (k: string, v: string) => void memory.set(k, v),
      removeItem: (k: string) => void memory.delete(k),
    },
  });
});
beforeEach(() => memory.clear());

describe('ficha avulsa → conta', () => {
  it('sem nada salvo, não há o que enviar', async () => {
    const { localSheetForAccount } = await import('./local-to-account');
    expect(localSheetForAccount()).toBeNull();
  });

  it('ficha em branco não é enviada', async () => {
    const { SHEET_STORAGE_KEY } = await import('@/features/sheet/store');
    const { localSheetForAccount } = await import('./local-to-account');
    memory.set(SHEET_STORAGE_KEY, JSON.stringify(createBlankSheet()));
    expect(localSheetForAccount()).toBeNull();
  });

  it('ficha com nome é enviada como está', async () => {
    const { SHEET_STORAGE_KEY } = await import('@/features/sheet/store');
    const { localSheetForAccount } = await import('./local-to-account');
    const sheet = createBlankSheet();
    sheet.identity.name = 'Thalindra';
    memory.set(SHEET_STORAGE_KEY, JSON.stringify(sheet));
    expect(localSheetForAccount()?.identity.name).toBe('Thalindra');
  });

  it('dado ilegível não é enviado e continua guardado', async () => {
    const { SHEET_STORAGE_KEY, SHEET_BACKUP_KEY } = await import('@/features/sheet/store');
    const { localSheetForAccount } = await import('./local-to-account');
    memory.set(SHEET_STORAGE_KEY, '{"schemaVersion": 99, "coisa": true}');
    expect(localSheetForAccount()).toBeNull();
    expect(memory.get(SHEET_BACKUP_KEY)).toContain('coisa');
  });
});
