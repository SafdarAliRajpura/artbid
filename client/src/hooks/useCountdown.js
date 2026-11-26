import { useEffect, useState } from 'react';
import { serverNow } from '@/lib/clock';

/** Ticks on each second boundary using the server-synced clock. */
export function useCountdown(target) {
  const targetMs = target ? new Date(target).getTime() : null;
  const [now, setNow] = useState(serverNow);

  useEffect(() => {
    if (!targetMs) return undefined;
    let timer;
    const tick = () => {
      const current = serverNow();
      setNow(current);
      if (current < targetMs) timer = setTimeout(tick, 1000 - (current % 1000) + 5);
    };
    tick();
    return () => clearTimeout(timer);
  }, [targetMs]);

  const remaining = targetMs ? Math.max(0, targetMs - now) : 0;
  const totalSeconds = Math.ceil(remaining / 1000);

  return {
    remaining,
    isOver: Boolean(targetMs) && remaining <= 0,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor((totalSeconds % 86_400) / 3_600),
    minutes: Math.floor((totalSeconds % 3_600) / 60),
    seconds: totalSeconds % 60,
    urgent: remaining > 0 && remaining <= 60_000,
    critical: remaining > 0 && remaining <= 10_000,
  };
}
