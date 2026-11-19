import type { LocalSheet } from '@grimorio/shared';
import { hasLocalSheet, loadSheet } from '@/features/sheet/store';

/**
 * A ficha avulsa deste navegador, pronta para ir para a conta (já migrada para o formato atual).
 * `null` quando não há o que enviar: ficha em branco ou dado ilegível (que fica guardado como
 * cópia pela própria leitura, nunca é descartado).
 */
export function localSheetForAccount(): LocalSheet | null {
  if (!hasLocalSheet()) return null;
  const { sheet, recoveredFromBadData } = loadSheet();
  return recoveredFromBadData ? null : sheet;
}
