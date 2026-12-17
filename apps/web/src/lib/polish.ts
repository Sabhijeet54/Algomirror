'use client';

import { useEffect, useState } from 'react';

/**
 * Polish look: the market-style motion and the flatter styling. The root layout sets <html data-polish="1">
 * on every brand. Remove that attribute in app/layout.tsx to get the old look back.
 */
export function usePolish(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(document.documentElement.dataset.polish === '1');
  }, []);
  return on;
}
