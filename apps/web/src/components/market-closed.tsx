'use client';

/** Shown on logout (polish look only): the market session closes and the account is signed out. */
export function MarketClosed() {
  return (
    <div role="status" aria-live="polite" className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-background/95 text-center">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary" aria-hidden="true">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </svg>
      <p className="text-base font-semibold">Market closed</p>
      <p className="text-sm text-muted-foreground">You are signed out. Your session is secured.</p>
    </div>
  );
}
