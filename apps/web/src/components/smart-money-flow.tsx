'use client';

// Smart money, flow layout: every F&O stock's move since the open runs from the open point (left) through
// curves into its tile (right). Same data as the classic Smart money page, shown on its own route for review.
// Layout idea from the open-source Market Lab project (MIT, github.com/heysanjeevv/market-lab).

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { BUILD, DetailDialog, hhmm, pctText, price, useSize, type SmartSnapshot, type SmartStock } from '@/components/smart-money';

const UP = '#16a34a';
const DOWN = '#e5484d';
const ROWS = 12; // tiles per side (bullish / bearish)
const ROW_H = 40; // px per tile row
const GAP = 12; // space between the bullish and bearish blocks
const FLOW_W = 150; // the curve column
const TILE_W = 300; // the tile column
const TOP = 8;
const INDEX_COLORS = ['#2563eb', '#7c3aed', '#0891b2'];

function rowY(i: number, bullCount: number): number {
  return TOP + i * ROW_H + (i >= bullCount ? GAP : 0);
}

export function SmartMoneyFlow() {
  const { data, error } = useQuery({
    queryKey: ['market', 'smart'],
    queryFn: () => api<SmartSnapshot>('/market/smart'),
    refetchInterval: 8_000,
  });
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [plotRef, plotW] = useSize<HTMLDivElement>();

  const stocks = data?.stocks ?? [];
  const sorted = useMemo(() => [...stocks].sort((a, b) => b.fromOpen - a.fromOpen), [stocks]);
  const bull = useMemo(() => sorted.filter((s) => s.fromOpen >= 0).slice(0, ROWS), [sorted]);
  const bear = useMemo(() => sorted.filter((s) => s.fromOpen < 0).slice(-ROWS), [sorted]);
  const rows = [...bull, ...bear];
  const H = Math.max(480, rowY(rows.length, bull.length) + ROW_H);

  const lastM = Math.max(60, ...stocks.map((s) => s.path[s.path.length - 1]?.[0] ?? 0));
  const absMax = Math.max(0.5, ...rows.map((s) => Math.abs(s.fromOpen)));
  const lim = Math.ceil(absMax * 1.1 * 4) / 4;
  const X = (m: number) => (m / lastM) * Math.max(0, plotW);
  const Y = (v: number) => H / 2 - (Math.max(-lim, Math.min(lim, v)) / lim) * (H / 2 - TOP);
  const line = (p: [number, number][]) => p.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const inRows = new Set(rows.map((s) => s.sym));

  const picked = stocks.find((s) => s.sym === open) ?? null;
  const breadth = data?.breadth ?? { up: 0, down: 0 };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Smart money · flow view</h1>
          <p className="mt-1 text-sm text-muted-foreground">Every F&O stock since the open, flowing into its tile. Hover to follow a stock, click to open its chart.</p>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          <span className="rounded-md border px-2 py-1 font-semibold text-success">▲ BULLISH {breadth.up}</span>
          <span className="rounded-md border px-2 py-1 font-semibold text-destructive">▼ BEARISH {breadth.down}</span>
          <span className={cn('flex items-center gap-1.5 rounded-md border px-2 py-1 font-semibold', data?.live ? 'text-success' : 'text-muted-foreground')}>
            <span className={cn('size-1.5 rounded-full', data?.live ? 'animate-pulse bg-success' : 'bg-muted-foreground')} />
            {data?.live ? 'LIVE' : data?.session ? `CLOSED · ${data.session}` : 'CLOSED'}
            {data?.time ? ` · ${new Date(data.time).toLocaleTimeString('en-IN', { hour12: false, timeZone: 'Asia/Kolkata' })}` : ''}
          </span>
        </div>
      </div>

      {error || data?.status === 'error' ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {data?.message ?? (error as Error).message}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(data?.indices ?? []).map((i, k) => (
          <button key={i.key} type="button" onClick={() => setOpen(i.key)} className="rounded-md border px-2.5 py-1 font-mono text-xs hover:border-primary/50">
            <span style={{ color: INDEX_COLORS[k % INDEX_COLORS.length] }} className="font-bold">
              {i.name.toUpperCase()}
            </span>{' '}
            <span className="text-muted-foreground">{price(i.ltp)}</span>{' '}
            <span className={i.pct >= 0 ? 'text-success' : 'text-destructive'}>{pctText(i.pct)}</span>
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-3">
        {!data || (data.status === 'loading' && !stocks.length) ? (
          <div className="flex h-[480px] items-center justify-center text-sm text-muted-foreground">{data?.message ?? 'Loading every F&O stock…'}</div>
        ) : (
          <div className="flex items-stretch">
            {/* plot: each stock's path from the open */}
            <div ref={plotRef} className="relative min-w-0 flex-1">
              {plotW > 0 ? (
                <svg width={plotW} height={H} className="block">
                  <rect x={0} y={0} width={plotW} height={H / 2} fill={UP} opacity={0.04} />
                  <rect x={0} y={H / 2} width={plotW} height={H / 2} fill={DOWN} opacity={0.04} />
                  <line x1={0} x2={plotW} y1={Y(0)} y2={Y(0)} stroke="currentColor" className="text-border" strokeWidth={1.2} />
                  {stocks
                    .filter((s) => !inRows.has(s.sym))
                    .map((s) => (
                      <path key={s.sym} d={line(s.path)} fill="none" stroke={s.fromOpen >= 0 ? UP : DOWN} strokeWidth={0.6} opacity={hover ? 0.06 : 0.18} />
                    ))}
                  {rows.map((s) => (
                    <path
                      key={s.sym}
                      d={line(s.path)}
                      fill="none"
                      stroke={s.fromOpen >= 0 ? UP : DOWN}
                      strokeWidth={hover === s.sym ? 2.4 : 1.2}
                      opacity={hover && hover !== s.sym ? 0.2 : 0.85}
                      onMouseEnter={() => setHover(s.sym)}
                      onMouseLeave={() => setHover(null)}
                      onClick={() => setOpen(s.sym)}
                      className="cursor-pointer"
                    />
                  ))}
                  {(data?.indices ?? []).map((i, k) => (
                    <path key={i.key} d={line(i.path)} fill="none" stroke={INDEX_COLORS[k % INDEX_COLORS.length]} strokeWidth={1.6} strokeDasharray="5 3" />
                  ))}
                  {[0, 45, 105, 165, 225, 285, 345, 375].filter((m) => m <= lastM).map((m) => (
                    <text key={m} x={X(m)} y={H - 4} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
                      {hhmm(m)}
                    </text>
                  ))}
                </svg>
              ) : (
                <div style={{ height: H }} />
              )}
            </div>

            {/* curves: the open point's line end to its tile */}
            <svg width={FLOW_W} height={H} className="block shrink-0" aria-hidden>
              {rows.map((s, i) => {
                const yp = Y(s.fromOpen);
                const yt = rowY(i, bull.length) + ROW_H / 2 - 4;
                const on = hover === s.sym;
                return (
                  <path
                    key={s.sym}
                    d={`M0,${yp.toFixed(1)} C${FLOW_W / 2},${yp.toFixed(1)} ${FLOW_W / 2},${yt.toFixed(1)} ${FLOW_W},${yt.toFixed(1)}`}
                    fill="none"
                    stroke={s.fromOpen >= 0 ? UP : DOWN}
                    strokeWidth={on ? 2.2 : 1}
                    opacity={hover && !on ? 0.15 : 0.6}
                  />
                );
              })}
            </svg>

            {/* tiles */}
            <div className="relative shrink-0" style={{ width: TILE_W, height: H }}>
              {rows.map((s, i) => (
                <Tile
                  key={s.sym}
                  s={s}
                  top={rowY(i, bull.length)}
                  hl={hover === s.sym}
                  dim={!!hover && hover !== s.sym}
                  onHover={setHover}
                  onPick={setOpen}
                />
              ))}
            </div>
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Bullish stocks on top, bearish below: the {ROWS} strongest and {ROWS} weakest since the open. Other stocks are faint lines. OI tags from the current-month future:
          LB long build-up, SB short build-up, SC short covering, LU long unwinding. A technical screen, not investment advice.
        </p>
      </div>

      <DetailDialog sym={open} stock={picked} onClose={() => setOpen(null)} />
    </div>
  );
}

function Tile({
  s,
  top,
  hl,
  dim,
  onHover,
  onPick,
}: {
  s: SmartStock;
  top: number;
  hl: boolean;
  dim: boolean;
  onHover: (sym: string | null) => void;
  onPick: (sym: string) => void;
}) {
  const up = s.fromOpen >= 0;
  const build = s.buildUp ? BUILD[s.buildUp] : null;
  return (
    <button
      type="button"
      onMouseEnter={() => onHover(s.sym)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onPick(s.sym)}
      style={{ top, height: ROW_H - 4 }}
      className={cn(
        'absolute left-0 right-0 flex items-center gap-2 overflow-hidden rounded border bg-card px-2 text-left transition-opacity',
        up ? 'border-success/30' : 'border-destructive/30',
        hl && 'ring-1 ring-foreground/40',
        dim && 'opacity-40',
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold">{s.sym}</span>
          {build ? (
            <span title={build.label} className={cn('rounded border px-1 font-mono text-[9px] font-bold', build.up ? 'border-success/50 text-success' : 'border-destructive/50 text-destructive')}>
              {build.short}
            </span>
          ) : null}
          {s.swept.map((x) => (
            <span key={x} className="font-mono text-[9px] text-amber-500">
              {x} swept
            </span>
          ))}
        </div>
        <div className={cn('font-mono text-[11px]', up ? 'text-success' : 'text-destructive')}>
          {pctText(s.fromOpen)} <span className="text-muted-foreground">· ₹{price(s.ltp)}</span>
        </div>
      </div>
      <MiniSpark path={s.path} up={up} />
    </button>
  );
}

function MiniSpark({ path, up }: { path: [number, number][]; up: boolean }) {
  if (path.length < 2) return <div className="h-6 w-16 shrink-0" />;
  const vals = path.map((p) => p[1]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const span = hi - lo || 1;
  const n = path.length - 1;
  const pts = path.map(([, v], i) => `${((i / n) * 60).toFixed(1)},${(22 - ((v - lo) / span) * 20).toFixed(1)}`).join(' ');
  return (
    <svg viewBox="0 0 60 24" className="h-6 w-16 shrink-0">
      <polyline points={pts} fill="none" stroke={up ? UP : DOWN} strokeWidth={1.2} />
    </svg>
  );
}
