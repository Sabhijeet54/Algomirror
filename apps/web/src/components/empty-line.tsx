'use client';

import { usePolish } from '@/lib/polish';

/** Empty state. Polish look: a thin price line draws once across the row, then stays still. */
export function EmptyLine({ title, hint }: { title: string; hint?: string }) {
  const polish = usePolish();
  return (
    <div className="flex flex-col items-center gap-2 py-8 text-center">
      {polish ? (
        <svg viewBox="0 0 240 40" className="h-10 w-60 text-primary" aria-hidden="true">
          <line x1="0" y1="34" x2="240" y2="34" stroke="currentColor" strokeOpacity="0.15" />
          <path
            d="M0 22 L30 20 L60 25 L90 18 L120 21 L150 19 L180 23 L210 16 L240 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={100}
            strokeDasharray={100}
            style={{ animation: 'empty-draw 1.2s cubic-bezier(.22,1,.36,1) both' }}
          />
        </svg>
      ) : null}
      <p className="text-sm font-medium">{title}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
