'use client';

import { useEffect, useState } from 'react';

/**
 * "Polish" look: the market-style motion and the flatter styling. Turned on by the <html data-polish="1">
 * attribute, which the root layout sets before first paint: on the trader domain, or when the browser has
 * localStorage 'ui-polish' = '1' (for testing on any domain). Remove the flag to get the old look back.
 */
export function usePolish(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(document.documentElement.dataset.polish === '1');
  }, []);
  return on;
}
