'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/**
 * Polls the status endpoint every 4 s for up to 5 minutes and refreshes
 * the page as soon as the payment reaches a final state.
 */
export function StatusPoller({ reference }: { reference: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const started = Date.now();
    const tick = async () => {
      if (stopped || Date.now() - started > 5 * 60_000) return;
      try {
        const res = await fetch(`/api/payments/${reference}/status`, { cache: 'no-store' });
        const body = (await res.json()) as { final?: boolean };
        if (body.final) {
          router.refresh();
          return;
        }
      } catch {
        /* network blip: try again next tick */
      }
      setTimeout(tick, 4000);
    };
    const first = setTimeout(tick, 4000);
    return () => {
      stopped = true;
      clearTimeout(first);
    };
  }, [reference, router]);
  return null;
}
