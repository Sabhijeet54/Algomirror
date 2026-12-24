'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// ------------------------------------------------------------------ API shapes (apps/api/src/market-data/smart-money.service.ts)

export type BuildUp = 'LONG_BUILDUP' | 'SHORT_BUILDUP' | 'SHORT_COVERING' | 'LONG_UNWINDING';
interface ZoneLite {
  dir: 1 | -1;
  lo: number;
  hi: number;
  touched: boolean;
  broken: boolean;
  m: number;
}
interface SmartRead {
  bias: 'bullish' | 'bearish' | 'neutral';
  last: { type: 'BOS' | 'CHoCH'; dir: 1 | -1; m: number; level: number } | null;
  ob: ZoneLite | null;
  fvg: ZoneLite | null;
}
export interface SmartStock {
  sym: string;
  ltp: number;
  pct: number;
  fromOpen: number;
  disp: number;
  side: 'bull' | 'bear';
  rank: number;
  path: [number, number][];
  oi: number | null;
  oiChgPct: number | null;
  buildUp: BuildUp | null;
  pdh: number | null;
  pdl: number | null;
  swept: ('PDH' | 'PDL')[];
  read: SmartRead | null;
}
export interface SmartIndex {
  key: string;
  name: string;
  ltp: number;
  pct: number;
  fromOpen: number;
  path: [number, number][];
  read: SmartRead | null;
}
export interface SmartSnapshot {
  time: string | null;
  session: string | null;
  live: boolean;
  status: 'idle' | 'loading' | 'ok' | 'error';
  message: string | null;
  progress: { minutes: number; daily: number; total: number };
  indices: SmartIndex[];
  stocks: SmartStock[];
  breadth: { up: number; down: number };
}
interface Bar {
  m: number;
  o: number;
  h: number;
  l: number;
  c: number;
}
interface SmartDetail {
  sym: string;
  ltp: number | null;
  prev: number | null;
  bars: Bar[];
  read: (SmartRead & { events: { i: number; type: 'BOS' | 'CHoCH'; dir: 1 | -1; level: number; m: number }[]; obs: (ZoneLite & { i: number })[]; fvgs: (ZoneLite & { i: number })[] }) | null;
  levels: { pdh: number | null; pdl: number | null; pdc: number | null; orHigh: number | null; orLow: number | null };
}

// ------------------------------------------------------------------ helpers

const UP = '#16a34a';
const DOWN = '#e5484d';
const SESSION = 375;
const TILE_ROWS = 6;

const sign = (x: number) => (x > 0 ? '+' : '');
export const pctText = (x: number) => `${sign(x)}${x.toFixed(2)}%`;
export const price = (x: number | null | undefined) => (x == null ? '—' : x.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
/** Session minute → "HH:MM" IST. */
export const hhmm = (m: number) => {
  const t = 555 + m;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
export const BUILD: Record<BuildUp, { short: string; label: string; up: boolean }> = {
  LONG_BUILDUP: { short: 'LB', label: 'Long build-up', up: true },
  SHORT_COVERING: { short: 'SC', label: 'Short covering', up: true },
  SHORT_BUILDUP: { short: 'SB', label: 'Short build-up', up: false },
  LONG_UNWINDING: { short: 'LU', label: 'Long unwinding', up: false },
};
/** Where a zone sits against the last price, as text. */
const zoneText = (z: ZoneLite, ltp: number) => {
  const edge = ltp > z.hi ? z.hi : ltp < z.lo ? z.lo : ltp;
  const d = ((edge / ltp - 1) * 100).toFixed(2);
  return `${price(z.lo)}–${price(z.hi)} · ${edge === ltp ? 'price inside' : `${Math.abs(Number(d))}% ${edge < ltp ? 'below' : 'above'}`}`;
};

/** Value of a path at a session minute (last point at or before it). */
export function valueAt(path: [number, number][], m: number): number | null {
  let lo = 0;
  let hi = path.length - 1;
  if (hi < 0 || path[0]![0] > m) return null;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (path[mid]![0] <= m) lo = mid;
    else hi = mid - 1;
  }
  return path[lo]![1];
}

/** Size of an element; a callback ref, so it also works for elements that mount later. */
export function useSize<T extends HTMLElement>(): [(el: T | null) => void, number, number] {
  const [el, setEl] = useState<T | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e!.contentRect.width), h: Math.round(e!.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size.w, size.h];
}

function Spark({ path, up, className }: { path: [number, number][]; up: boolean; className?: string }) {
  if (path.length < 2) return <div className={className} />;
  const vals = path.map((p) => p[1]);
  const min = Math.min(...vals, 0);
  const max = Math.max(...vals, 0);
  const span = max - min || 1;
  const last = path[path.length - 1]![0] || 1;
  const pts = path.map(([m, v]) => `${((m / last) * 100).toFixed(1)},${(30 - ((v - min) / span) * 28 - 1).toFixed(1)}`).join(' ');
  const zero = 30 - ((0 - min) / span) * 28 - 1;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className}>
      <polygon points={`0,${zero} ${pts} 100,${zero}`} fill={up ? UP : DOWN} opacity={0.12} />
      <polyline points={pts} fill="none" stroke={up ? UP : DOWN} strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ------------------------------------------------------------------ page

export function SmartMoney() {
  const { data, error } = useQuery({
    queryKey: ['market', 'smart'],
    queryFn: () => api<SmartSnapshot>('/market/smart'),
    refetchInterval: 8_000,
  });
  const [hover, setHover] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [tilesRef, , tilesH] = useSize<HTMLDivElement>();

  const stocks = data?.stocks ?? [];
  const bull = stocks.filter((s) => s.side === 'bull');
  const bear = stocks.filter((s) => s.side === 'bear');
  const loading = !data || (data.status === 'loading' && !stocks.length);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Smart money</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Every F&O stock since the open: displacement, OI build-up, structure, order blocks, gaps and liquidity.
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs">
          {data?.status === 'loading' && data.progress.total ? (
            <span className="text-muted-foreground">
              Loading candles {Math.min(data.progress.minutes, data.progress.total)}/{data.progress.total}
              {data.progress.minutes >= data.progress.total ? ` · levels ${data.progress.daily}/${data.progress.total}` : ''}
            </span>
          ) : null}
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

      <div className="grid gap-3 md:grid-cols-3">
        {(data?.indices ?? []).map((i) => (
          <button key={i.key} type="button" onClick={() => setOpen(i.key)} className="relative overflow-hidden rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-semibold tracking-wide text-muted-foreground">{i.name.toUpperCase()}</div>
                <div className="font-mono text-lg font-semibold">{price(i.ltp)}</div>
                <div className={cn('font-mono text-xs', i.pct >= 0 ? 'text-success' : 'text-destructive')}>
                  {pctText(i.pct)} <span className="text-muted-foreground">· open {pctText(i.fromOpen)}</span>
                </div>
              </div>
              {i.read?.last ? (
                <span className={cn('rounded border px-1.5 text-[10px] font-bold', i.read.last.dir > 0 ? 'border-success/50 text-success' : 'border-destructive/50 text-destructive')}>
                  {i.read.last.type} {i.read.last.dir > 0 ? '↑' : '↓'} {hhmm(i.read.last.m)}
                </span>
              ) : null}
            </div>
            <Spark path={i.path} up={i.fromOpen >= 0} className="mt-1 h-10 w-full" />
          </button>
        ))}
      </div>

      <div className="rounded-xl border bg-card p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-muted-foreground">
            {stocks.length} F&O stocks · <span className="text-success">{data?.breadth.up ?? 0} up</span> / <span className="text-destructive">{data?.breadth.down ?? 0} down</span>
          </span>
          <span className="text-muted-foreground">Ranked by displacement: move since the open ÷ a normal day&apos;s range</span>
        </div>
        {loading ? (
          <div className="flex h-[520px] items-center justify-center text-sm text-muted-foreground">
            {data?.message ?? 'Loading every F&O stock from your Angel One data account…'}
          </div>
        ) : (
          <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
            <Lines stocks={stocks} indices={data?.indices ?? []} height={tilesH} hover={hover} onHover={setHover} onPick={setOpen} />
            <div ref={tilesRef} className="flex flex-col gap-2">
              <Half list={bull} side="bull" hover={hover} onHover={setHover} onPick={setOpen} />
              <Half list={bear} side="bear" hover={hover} onHover={setHover} onPick={setOpen} />
            </div>
          </div>
        )}
        <p className="mt-2 text-[11px] text-muted-foreground">
          Lines: every F&O stock&apos;s move since the open (green above, red below); indices dashed. Bars on the right: every stock, strongest at the
          top. Tiles: the strongest and weakest by displacement. OI tags from the current-month future: LB long build-up, SB short build-up, SC
          short covering, LU long unwinding. Hover to follow a stock, click to open its chart. A technical screen, not investment advice.
        </p>
      </div>

      <DetailDialog sym={open} stock={stocks.find((s) => s.sym === open) ?? null} onClose={() => setOpen(null)} />
    </div>
  );
}

// ------------------------------------------------------------------ lines chart

function Lines({
  stocks,
  indices,
  height,
  hover,
  onHover,
  onPick,
}: {
  stocks: SmartStock[];
  height: number;
  indices: SmartIndex[];
  hover: string | null;
  onHover: (s: string | null) => void;
  onPick: (s: string) => void;
}) {
  const [ref, W] = useSize<HTMLDivElement>();
  const H = Math.max(420, height);
  const padL = 34;
  const fall = 64; // waterfall width
  const padR = fall + 10;
  const top = 10;
  const bottom = 22;
  const lastM = Math.max(1, ...stocks.map((s) => s.path[s.path.length - 1]?.[0] ?? 0));
  const maxM = Math.max(lastM, 60);
  const sorted = useMemo(() => [...stocks.map((s) => Math.abs(s.fromOpen))].sort((a, b) => a - b), [stocks]);
  const lim = Math.max(1, Math.ceil((sorted[Math.floor(sorted.length * 0.98)] ?? 1) * 2) / 2);
  const plotW = Math.max(50, W - padL - padR);
  const X = (m: number) => padL + (m / maxM) * plotW;
  const Y = (v: number) => top + ((lim - Math.max(-lim, Math.min(lim, v))) / (2 * lim)) * (H - top - bottom);
  const line = (p: [number, number][]) => p.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const strong = useMemo(() => {
    const s = new Set<string>();
    for (const x of stocks) if (x.rank <= TILE_ROWS * 2 + 3) s.add(x.sym);
    return s;
  }, [stocks]);
  const [tip, setTip] = useState<{ x: number; y: number; s: SmartStock } | null>(null);

  const grid: number[] = [];
  const step = lim > 4 ? 2 : lim > 2 ? 1 : 0.5;
  for (let v = -lim; v <= lim + 1e-9; v += step) grid.push(Math.round(v * 100) / 100);
  const hours = [0, 45, 105, 165, 225, 285, 345, 375].filter((m) => m <= maxM);
  const fallOrder = [...stocks].sort((a, b) => b.fromOpen - a.fromOpen);
  const fallMax = Math.max(0.01, ...stocks.map((s) => Math.abs(s.fromOpen)));
  const rowH = (H - top - bottom) / Math.max(1, fallOrder.length);
  const fallX = W - fall;
  const zeroRow = fallOrder.findIndex((s) => s.fromOpen <= 0);

  function move(e: React.MouseEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    if (x > fallX) {
      const s = fallOrder[Math.floor((y - top) / rowH)];
      onHover(s?.sym ?? null);
      setTip(s ? { x, y, s } : null);
      return;
    }
    const m = Math.round(((x - padL) / plotW) * maxM);
    let best: SmartStock | null = null;
    let d = 10;
    for (const s of stocks) {
      const v = valueAt(s.path, m);
      if (v == null) continue;
      const dd = Math.abs(Y(v) - y);
      if (dd < d) {
        d = dd;
        best = s;
      }
    }
    onHover(best?.sym ?? null);
    setTip(best ? { x, y, s: best } : null);
  }

  const hov = stocks.find((s) => s.sym === hover);
  return (
    <div ref={ref} className="relative min-w-0">
      {W > 0 ? (
        <svg
          width={W}
          height={H}
          className="block cursor-crosshair select-none"
          onMouseMove={move}
          onMouseLeave={() => {
            onHover(null);
            setTip(null);
          }}
          onClick={() => hover && onPick(hover)}
        >
          <rect x={padL} y={top} width={plotW} height={Y(0) - top} fill={UP} opacity={0.04} />
          <rect x={padL} y={Y(0)} width={plotW} height={H - bottom - Y(0)} fill={DOWN} opacity={0.04} />
          {grid.map((v) => (
            <g key={v}>
              <line x1={padL} x2={padL + plotW} y1={Y(v)} y2={Y(v)} stroke="currentColor" className="text-border" strokeWidth={v === 0 ? 1.2 : 0.6} />
              <text x={padL - 4} y={Y(v) + 3} textAnchor="end" className="fill-muted-foreground font-mono text-[9px]">
                {v > 0 ? '+' : ''}
                {v}
              </text>
            </g>
          ))}
          {hours.map((m) => (
            <text key={m} x={X(m)} y={H - 6} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
              {hhmm(m)}
            </text>
          ))}
          {stocks
            .filter((s) => !strong.has(s.sym))
            .map((s) => (
              <path key={s.sym} d={line(s.path)} fill="none" stroke={s.fromOpen >= 0 ? UP : DOWN} strokeWidth={0.6} opacity={hover ? 0.08 : 0.22} />
            ))}
          {stocks
            .filter((s) => strong.has(s.sym))
            .map((s) => (
              <path key={s.sym} d={line(s.path)} fill="none" stroke={s.fromOpen >= 0 ? UP : DOWN} strokeWidth={1.2} opacity={hover ? 0.2 : 0.85} />
            ))}
          {indices.map((i, k) => (
            <g key={i.key}>
              <path d={line(i.path)} fill="none" stroke={['#2563eb', '#7c3aed', '#0891b2'][k]} strokeWidth={1.6} strokeDasharray="5 3" />
              {i.path.length ? (
                <text x={X(i.path[i.path.length - 1]![0]) + 3} y={Y(i.fromOpen) - 3} className="font-mono text-[9px] font-bold" fill={['#2563eb', '#7c3aed', '#0891b2'][k]}>
                  {i.key}
                </text>
              ) : null}
            </g>
          ))}
          {hov ? <path d={line(hov.path)} fill="none" stroke="currentColor" className="text-foreground" strokeWidth={2.4} /> : null}
          {/* waterfall: every stock, strongest at the top */}
          <line x1={fallX} x2={fallX} y1={top} y2={H - bottom} stroke="currentColor" className="text-border" />
          {fallOrder.map((s, i) => (
            <rect
              key={s.sym}
              x={fallX}
              y={top + i * rowH}
              width={Math.max(1, (Math.abs(s.fromOpen) / fallMax) * (fall - 4))}
              height={Math.max(0.6, rowH - 0.4)}
              fill={s.fromOpen >= 0 ? UP : DOWN}
              opacity={hover && hover !== s.sym ? 0.35 : 0.85}
            />
          ))}
          {zeroRow > 0 ? (
            <text x={fallX + 2} y={top + zeroRow * rowH - 2} className="fill-muted-foreground font-mono text-[9px]">
              {zeroRow} ▲
            </text>
          ) : null}
        </svg>
      ) : (
        <div style={{ height: H }} />
      )}
      {tip ? (
        <div
          className="pointer-events-none absolute z-10 min-w-40 rounded-md border bg-popover px-2.5 py-1.5 font-mono text-[11px] shadow-md"
          style={{ left: Math.min(tip.x + 12, Math.max(0, W - 180)), top: Math.max(0, tip.y - 54) }}
        >
          <div className="font-sans text-xs font-semibold">{tip.s.sym}</div>
          <div className={tip.s.fromOpen >= 0 ? 'text-success' : 'text-destructive'}>
            {pctText(tip.s.fromOpen)} since open · #{tip.s.rank} {tip.s.side}
          </div>
          <div className="text-muted-foreground">
            ₹{price(tip.s.ltp)} · day {pctText(tip.s.pct)} · disp {tip.s.disp.toFixed(2)}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------------ tiles

function Half({
  list,
  side,
  hover,
  onHover,
  onPick,
}: {
  list: SmartStock[];
  side: 'bull' | 'bear';
  hover: string | null;
  onHover: (s: string | null) => void;
  onPick: (s: string) => void;
}) {
  const big = list.slice(0, 3);
  const colA = list.slice(3, 3 + TILE_ROWS);
  const colB = list.slice(3 + TILE_ROWS, 3 + TILE_ROWS * 2);
  const up = side === 'bull';
  return (
    <div className={cn('rounded-lg border p-1.5', up ? 'border-success/30 bg-success/[0.03]' : 'border-destructive/30 bg-destructive/[0.03]')}>
      <div className="mb-1 flex items-center justify-between px-1 font-mono text-[10px] font-semibold tracking-wide">
        <span className={up ? 'text-success' : 'text-destructive'}>{up ? `▲ STRONGEST · ${list.length} bullish` : `▼ WEAKEST · ${list.length} bearish`}</span>
      </div>
      {list.length ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.35fr)] gap-1.5">
          {[colA, colB].map((col, k) => (
            <div key={k} className="flex flex-col gap-1">
              {col.map((s) => (
                <Tile key={s.sym} s={s} hl={hover === s.sym} dim={!!hover && hover !== s.sym} onHover={onHover} onPick={onPick} />
              ))}
            </div>
          ))}
          <div className="flex flex-col gap-1.5">
            {big.map((s) => (
              <BigTile key={s.sym} s={s} hl={hover === s.sym} dim={!!hover && hover !== s.sym} onHover={onHover} onPick={onPick} />
            ))}
          </div>
        </div>
      ) : (
        <div className="px-1 py-6 text-center text-xs text-muted-foreground">No {side === 'bull' ? 'stock above' : 'stock below'} its open.</div>
      )}
    </div>
  );
}

function BuildTag({ b, className }: { b: BuildUp | null; className?: string }) {
  if (!b) return null;
  const x = BUILD[b];
  return (
    <span title={x.label} className={cn('rounded border px-1 font-mono text-[9px] font-bold leading-[14px]', x.up ? 'border-success/50 text-success' : 'border-destructive/50 text-destructive', className)}>
      {x.short}
    </span>
  );
}

interface TileProps {
  s: SmartStock;
  hl: boolean;
  dim: boolean;
  onHover: (s: string | null) => void;
  onPick: (s: string) => void;
}

function Tile({ s, hl, dim, onHover, onPick }: TileProps) {
  const up = s.side === 'bull';
  return (
    <button
      type="button"
      onMouseEnter={() => onHover(s.sym)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onPick(s.sym)}
      className={cn(
        'relative h-[54px] overflow-hidden rounded border bg-card px-1.5 py-1 text-left transition-opacity',
        up ? 'border-success/40' : 'border-destructive/40',
        hl && 'ring-2 ring-foreground',
        dim && 'opacity-40',
      )}
    >
      <Spark path={s.path} up={up} className="absolute inset-x-0 bottom-0 h-6 w-full" />
      <div className="relative flex items-start justify-between gap-1">
        <div className="min-w-0">
          <div className="truncate text-[11px] font-bold leading-tight">{s.sym}</div>
          <div className={cn('font-mono text-[10px] leading-tight', up ? 'text-success' : 'text-destructive')}>{pctText(s.fromOpen)}</div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="font-mono text-[9px] text-muted-foreground">#{s.rank}</span>
          <BuildTag b={s.buildUp} />
        </div>
      </div>
      <span className="absolute bottom-0.5 right-0.5 rounded-sm bg-foreground px-1 font-mono text-[9px] font-bold text-background">{price(s.ltp)}</span>
    </button>
  );
}

function BigTile({ s, hl, dim, onHover, onPick }: TileProps) {
  const up = s.side === 'bull';
  const r = s.read;
  return (
    <button
      type="button"
      onMouseEnter={() => onHover(s.sym)}
      onMouseLeave={() => onHover(null)}
      onClick={() => onPick(s.sym)}
      className={cn(
        'overflow-hidden rounded border bg-card px-2 py-1.5 text-left transition-opacity',
        up ? 'border-success/50' : 'border-destructive/50',
        hl && 'ring-2 ring-foreground',
        dim && 'opacity-40',
      )}
    >
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold leading-tight">
            <span className="mr-1 font-mono text-[10px] text-muted-foreground">#{s.rank}</span>
            {s.sym}
          </div>
          <div className={cn('font-mono text-sm font-semibold leading-tight', up ? 'text-success' : 'text-destructive')}>{pctText(s.fromOpen)}</div>
        </div>
        <div className="text-right font-mono text-[10px] leading-tight">
          <div className="font-bold">₹{price(s.ltp)}</div>
          <div className="text-muted-foreground">day {pctText(s.pct)}</div>
        </div>
      </div>
      <Spark path={s.path} up={up} className="my-0.5 h-7 w-full" />
      <div className="space-y-px font-mono text-[9.5px] leading-snug text-muted-foreground">
        <div>
          <b className="text-foreground">ST</b>{' '}
          {r?.last ? (
            <span className={r.last.dir > 0 ? 'text-success' : 'text-destructive'}>
              {r.last.type} {r.last.dir > 0 ? '↑' : '↓'} {hhmm(r.last.m)}
            </span>
          ) : (
            'no break yet'
          )}
          {s.buildUp ? (
            <span>
              {' '}
              · <b className="text-foreground">OI</b> {s.oiChgPct != null ? pctText(s.oiChgPct) : ''} <BuildTag b={s.buildUp} />
            </span>
          ) : null}
        </div>
        <div className="truncate">
          <b className="text-foreground">OB</b> {r?.ob ? zoneText(r.ob, s.ltp) : 'none live'}
        </div>
        <div className="truncate">
          <b className="text-foreground">FVG</b> {r?.fvg ? zoneText(r.fvg, s.ltp) : 'none open'}
        </div>
        <div className="truncate">
          <b className="text-foreground">LIQ</b> {s.swept.length ? `${s.swept.join(' + ')} swept` : s.pdh ? 'PDH / PDL not swept' : 'levels loading'}
        </div>
      </div>
    </button>
  );
}

// ------------------------------------------------------------------ detail chart

type Layer = 'ob' | 'fvg' | 'st' | 'liq';
const LAYERS: { key: Layer; label: string }[] = [
  { key: 'ob', label: 'Order blocks' },
  { key: 'fvg', label: 'Fair value gaps' },
  { key: 'st', label: 'Structure' },
  { key: 'liq', label: 'Liquidity' },
];

export function DetailDialog({ sym, stock, onClose }: { sym: string | null; stock: SmartStock | null; onClose: () => void }) {
  const { data, isLoading } = useQuery({
    queryKey: ['market', 'smart', sym],
    queryFn: () => api<SmartDetail>(`/market/smart/${encodeURIComponent(sym!)}`),
    enabled: !!sym,
    refetchInterval: 15_000,
  });
  const [on, setOn] = useState<Record<Layer, boolean>>({ ob: true, fvg: true, st: true, liq: true });
  const chg = data?.ltp && data.prev ? (data.ltp / data.prev - 1) * 100 : null;
  return (
    <Dialog open={!!sym} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-baseline gap-x-3">
            {sym}
            {data?.ltp ? <span className="font-mono text-base">₹{price(data.ltp)}</span> : null}
            {chg != null ? <span className={cn('font-mono text-sm', chg >= 0 ? 'text-success' : 'text-destructive')}>{pctText(chg)}</span> : null}
            {stock ? <BuildTag b={stock.buildUp} /> : null}
          </DialogTitle>
          <DialogDescription>5-minute candles today, with the smart-money layers. Click a layer to show or hide it.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-1.5">
          {LAYERS.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => setOn((o) => ({ ...o, [l.key]: !o[l.key] }))}
              className={cn('rounded-md border px-2.5 py-1 text-xs', on[l.key] ? 'border-primary/50 bg-primary/10 text-primary' : 'text-muted-foreground')}
            >
              {l.label}
            </button>
          ))}
        </div>
        {isLoading || !data ? (
          <div className="flex h-[380px] items-center justify-center text-sm text-muted-foreground">Loading chart…</div>
        ) : data.bars.length < 2 ? (
          <div className="flex h-[380px] items-center justify-center text-sm text-muted-foreground">No candles yet for this session.</div>
        ) : (
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_230px]">
            <Candles d={data} on={on} />
            <Facts d={data} stock={stock} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Candles({ d, on }: { d: SmartDetail; on: Record<Layer, boolean> }) {
  const [ref, W] = useSize<HTMLDivElement>();
  const H = 380;
  const padR = 62;
  const top = 8;
  const bottom = 20;
  const bars = d.bars;
  const r = d.read;
  const lv = d.levels;
  const vals = bars.flatMap((b) => [b.h, b.l]);
  if (on.liq) for (const v of [lv.pdh, lv.pdl]) if (v != null) vals.push(v);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const pad = (max - min) * 0.04 || 1;
  min -= pad;
  max += pad;
  const n = Math.max(bars.length, 20);
  const plotW = Math.max(50, W - padR);
  const cw = plotW / n;
  const X = (i: number) => i * cw + cw / 2;
  const Y = (v: number) => top + ((max - v) / (max - min)) * (H - top - bottom);
  const zone = (z: ZoneLite & { i: number }, fill: string, label: string) => (
    <g key={`${label}${z.i}${z.lo}`}>
      <rect x={X(z.i) - cw / 2} y={Y(z.hi)} width={plotW - (X(z.i) - cw / 2)} height={Math.max(1, Y(z.lo) - Y(z.hi))} fill={fill} opacity={z.touched ? 0.12 : 0.22} />
      <text x={plotW - 2} y={Y(z.hi) + 9} textAnchor="end" className="font-mono text-[9px]" fill={fill}>
        {label}
      </text>
    </g>
  );
  const level = (v: number | null, label: string, color: string) =>
    v == null ? null : (
      <g key={label}>
        <line x1={0} x2={plotW} y1={Y(v)} y2={Y(v)} stroke={color} strokeDasharray="4 3" strokeWidth={1} />
        <text x={plotW + 3} y={Y(v) + 3} className="font-mono text-[9px]" fill={color}>
          {label}
        </text>
      </g>
    );
  const ticks = 6;
  return (
    <div ref={ref} className="min-w-0">
      {W > 0 ? (
        <svg width={W} height={H} className="block">
          {Array.from({ length: ticks + 1 }, (_, k) => min + ((max - min) * k) / ticks).map((v) => (
            <g key={v}>
              <line x1={0} x2={plotW} y1={Y(v)} y2={Y(v)} stroke="currentColor" className="text-border" strokeWidth={0.5} />
              <text x={plotW + 3} y={Y(v) + 3} className="fill-muted-foreground font-mono text-[9px]">
                {v.toFixed(v > 1000 ? 0 : 1)}
              </text>
            </g>
          ))}
          {bars.map((b, i) =>
            b.m % 60 === 45 || i === 0 ? (
              <text key={b.m} x={X(i)} y={H - 5} textAnchor="middle" className="fill-muted-foreground font-mono text-[9px]">
                {hhmm(b.m)}
              </text>
            ) : null,
          )}
          {on.ob && r ? r.obs.map((z) => zone(z, z.dir > 0 ? '#2563eb' : '#c2410c', `OB ${z.dir > 0 ? 'bull' : 'bear'}`)) : null}
          {on.fvg && r ? r.fvgs.map((z) => zone(z, '#d97706', 'FVG')) : null}
          {on.liq ? [level(lv.pdh, 'PDH', '#0891b2'), level(lv.pdl, 'PDL', '#0891b2'), level(lv.orHigh, 'OR H', '#64748b'), level(lv.orLow, 'OR L', '#64748b')] : null}
          {bars.map((b, i) => {
            const c = b.c >= b.o ? UP : DOWN;
            return (
              <g key={b.m}>
                <line x1={X(i)} x2={X(i)} y1={Y(b.h)} y2={Y(b.l)} stroke={c} />
                <rect x={X(i) - cw * 0.35} y={Y(Math.max(b.o, b.c))} width={Math.max(1, cw * 0.7)} height={Math.max(1, Math.abs(Y(b.o) - Y(b.c)))} fill={c} />
              </g>
            );
          })}
          {on.st && r
            ? r.events.map((e) => {
                const from = Math.max(0, e.i - 8);
                const col = e.dir > 0 ? '#7c3aed' : '#be185d';
                return (
                  <g key={`${e.i}${e.type}`}>
                    <line x1={X(from)} x2={X(e.i)} y1={Y(e.level)} y2={Y(e.level)} stroke={col} strokeWidth={1.2} />
                    <text x={(X(from) + X(e.i)) / 2} y={Y(e.level) + (e.dir > 0 ? -3 : 10)} textAnchor="middle" className="font-mono text-[9px] font-bold" fill={col}>
                      {e.type}
                    </text>
                  </g>
                );
              })
            : null}
          {d.ltp ? (
            <g>
              <line x1={0} x2={plotW} y1={Y(d.ltp)} y2={Y(d.ltp)} stroke="currentColor" className="text-foreground" strokeWidth={0.6} strokeDasharray="2 2" />
              <rect x={plotW + 1} y={Y(d.ltp) - 7} width={padR - 2} height={14} rx={2} className="fill-foreground" />
              <text x={plotW + 4} y={Y(d.ltp) + 3} className="fill-background font-mono text-[9px] font-bold">
                {price(d.ltp)}
              </text>
            </g>
          ) : null}
        </svg>
      ) : (
        <div style={{ height: H }} />
      )}
    </div>
  );
}

function Facts({ d, stock }: { d: SmartDetail; stock: SmartStock | null }) {
  const r = d.read;
  const ltp = d.ltp ?? 0;
  const Row = ({ k, v, c }: { k: string; v: React.ReactNode; c?: string }) => (
    <div className="flex justify-between gap-2 border-b py-1 last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className={cn('text-right font-mono', c)}>{v}</span>
    </div>
  );
  return (
    <div className="text-xs">
      <Row k="Bias" v={r?.bias ?? '—'} c={r?.bias === 'bullish' ? 'text-success' : r?.bias === 'bearish' ? 'text-destructive' : undefined} />
      <Row k="Last break" v={r?.last ? `${r.last.type} ${r.last.dir > 0 ? '↑' : '↓'} ${hhmm(r.last.m)}` : '—'} />
      <Row k="Order block" v={r?.ob ? zoneText(r.ob, ltp) : 'none live'} />
      <Row k="FVG" v={r?.fvg ? zoneText(r.fvg, ltp) : 'none open'} />
      <Row k="Prev day high" v={price(d.levels.pdh)} />
      <Row k="Prev day low" v={price(d.levels.pdl)} />
      <Row k="Prev close" v={price(d.levels.pdc)} />
      <Row k="Opening range" v={d.levels.orHigh != null ? `${price(d.levels.orLow)}–${price(d.levels.orHigh)}` : '—'} />
      {stock ? (
        <>
          <Row k="Since open" v={pctText(stock.fromOpen)} c={stock.fromOpen >= 0 ? 'text-success' : 'text-destructive'} />
          <Row k="Displacement" v={`${stock.disp.toFixed(2)} days`} />
          <Row k="Rank" v={`#${stock.rank} ${stock.side}`} />
          <Row k="Future OI" v={stock.oi ? `${stock.oi.toLocaleString('en-IN')}${stock.oiChgPct != null ? ` (${pctText(stock.oiChgPct)})` : ''}` : '—'} />
          <Row k="OI read" v={stock.buildUp ? BUILD[stock.buildUp].label : '—'} />
          <Row k="Liquidity" v={stock.swept.length ? `${stock.swept.join(' + ')} swept` : 'not swept'} />
        </>
      ) : null}
    </div>
  );
}
