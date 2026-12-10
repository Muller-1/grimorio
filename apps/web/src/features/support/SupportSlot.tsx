import { lazy, Suspense } from 'react';
import { useAuthStore } from '@/features/auth/store';

const SupportBox = lazy(() => import('./SupportBox'));

/** Só baixa a caixa "Seu apoio" para quem está na conta. */
export function SupportSlot() {
  const signedIn = useAuthStore((s) => s.status === 'signed-in');
  return signedIn ? (
    <Suspense fallback={null}>
      <SupportBox />
    </Suspense>
  ) : null;
}
