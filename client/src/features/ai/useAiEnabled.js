import { useEffect, useState } from 'react';
import { loadSite } from '@/features/site/site';

/** Whether the AI features are switched on (the server has a Claude key). False until known. */
export function useAiEnabled() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    loadSite().then((site) => alive && setOn(Boolean(site?.ai)));
    return () => {
      alive = false;
    };
  }, []);
  return on;
}
