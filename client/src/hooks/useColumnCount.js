import { useEffect, useState } from 'react';

const BREAKPOINTS = [
  ['(min-width: 80rem)', 4],
  ['(min-width: 64rem)', 3],
  ['(min-width: 40rem)', 2],
];

function currentCount() {
  for (const [query, count] of BREAKPOINTS) {
    if (window.matchMedia(query).matches) return count;
  }
  return 1;
}

export function useColumnCount(max = 4) {
  const [count, setCount] = useState(currentCount);

  useEffect(() => {
    const onResize = () => setCount(currentCount());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return Math.min(count, max);
}
