/**
 * Smart-money read of one intraday chart, from OHLC bars: swing pivots, break of structure (BOS) and change of
 * character (CHoCH), order blocks, fair value gaps. Pure functions, no I/O. Bar index = position in the array.
 * The rules follow the open-source Market Lab project (MIT licence, github.com/heysanjeevv/market-lab).
 */

export interface Bar {
  /** Session minute the bar starts at (minutes since 09:15 IST). */
  m: number;
  o: number;
  h: number;
  l: number;
  c: number;
}

export interface StructureEvent {
  i: number;
  type: 'BOS' | 'CHoCH';
  dir: 1 | -1;
  level: number;
}

export interface Zone {
  dir: 1 | -1;
  lo: number;
  hi: number;
  /** Bar index the zone starts at. */
  i: number;
  /** Order block: price came back into it. FVG: price traded into the gap. */
  touched: boolean;
  /** Order block: closed through it. FVG: gap fully filled. */
  broken: boolean;
}

/** Groups 1-minute bars into `size`-minute bars aligned to 09:15. */
export function groupBars(minutes: Bar[], size: number): Bar[] {
  const out: Bar[] = [];
  for (const b of minutes) {
    const m = Math.floor(b.m / size) * size;
    const last = out[out.length - 1];
    if (last && last.m === m) {
      last.h = Math.max(last.h, b.h);
      last.l = Math.min(last.l, b.l);
      last.c = b.c;
    } else out.push({ m, o: b.o, h: b.h, l: b.l, c: b.c });
  }
  return out;
}

interface Swing {
  i: number;
  kind: 'H' | 'L';
  price: number;
  /** A pivot is only known `n` bars later. */
  confirmedAt: number;
}

/** Fractal pivots: a high above the `n` bars each side (and the mirror for lows). */
export function swings(bars: Bar[], n = 2): Swing[] {
  const out: Swing[] = [];
  for (let i = n; i < bars.length - n; i++) {
    let hi = true;
    let lo = true;
    for (let k = i - n; k <= i + n; k++) {
      if (bars[k]!.h > bars[i]!.h) hi = false;
      if (bars[k]!.l < bars[i]!.l) lo = false;
    }
    if (hi) out.push({ i, kind: 'H', price: bars[i]!.h, confirmedAt: i + n });
    if (lo) out.push({ i, kind: 'L', price: bars[i]!.l, confirmedAt: i + n });
  }
  return out.sort((a, b) => a.confirmedAt - b.confirmedAt);
}

/** A close above the last confirmed swing high is a bullish break, below the last swing low a bearish one.
 *  Against the running trend it is a CHoCH, with it a BOS. */
export function structure(bars: Bar[], sw: Swing[]): { events: StructureEvent[]; trend: -1 | 0 | 1 } {
  const events: StructureEvent[] = [];
  let trend: -1 | 0 | 1 = 0;
  let hi: Swing | undefined;
  let lo: Swing | undefined;
  let usedHi = -1;
  let usedLo = -1;
  let j = 0;
  for (let i = 0; i < bars.length; i++) {
    while (j < sw.length && sw[j]!.confirmedAt <= i) {
      if (sw[j]!.kind === 'H') hi = sw[j];
      else lo = sw[j];
      j++;
    }
    const c = bars[i]!.c;
    if (hi && c > hi.price && usedHi !== hi.i) {
      events.push({ i, type: trend < 0 ? 'CHoCH' : 'BOS', dir: 1, level: hi.price });
      trend = 1;
      usedHi = hi.i;
    } else if (lo && c < lo.price && usedLo !== lo.i) {
      events.push({ i, type: trend > 0 ? 'CHoCH' : 'BOS', dir: -1, level: lo.price });
      trend = -1;
      usedLo = lo.i;
    }
  }
  return { events, trend };
}

/** For every structure break, the last opposite-colour candle before the move that broke it. */
export function orderBlocks(bars: Bar[], events: StructureEvent[]): Zone[] {
  const out: Zone[] = [];
  for (const e of events) {
    let j = -1;
    for (let m = e.i - 1; m > Math.max(e.i - 15, -1); m--) {
      const b = bars[m]!;
      if (e.dir > 0 ? b.c < b.o : b.c > b.o) {
        j = m;
        break;
      }
    }
    if (j < 0) continue;
    const z: Zone = { dir: e.dir, lo: bars[j]!.l, hi: bars[j]!.h, i: j, touched: false, broken: false };
    for (let k = e.i + 1; k < bars.length; k++) {
      const b = bars[k]!;
      if (e.dir > 0 ? b.l <= z.hi : b.h >= z.lo) z.touched = true;
      if (e.dir > 0 ? b.c < z.lo : b.c > z.hi) z.broken = true;
    }
    out.push(z);
  }
  return out;
}

/** Three-candle gaps: bar i's low above bar i-2's high (bullish) or its high below bar i-2's low (bearish). */
export function fairValueGaps(bars: Bar[]): Zone[] {
  const out: Zone[] = [];
  for (let i = 2; i < bars.length; i++) {
    const a = bars[i - 2]!;
    const b = bars[i]!;
    let z: Zone | null = null;
    if (b.l > a.h) z = { dir: 1, lo: a.h, hi: b.l, i: i - 1, touched: false, broken: false };
    else if (b.h < a.l) z = { dir: -1, lo: b.h, hi: a.l, i: i - 1, touched: false, broken: false };
    if (!z) continue;
    for (let k = i + 1; k < bars.length; k++) {
      const x = bars[k]!;
      if (z.dir > 0 ? x.l <= z.hi : x.h >= z.lo) z.touched = true;
      if (z.dir > 0 ? x.l <= z.lo : x.h >= z.hi) z.broken = true;
    }
    out.push(z);
  }
  return out;
}

export interface SmartRead {
  bias: 'bullish' | 'bearish' | 'neutral';
  /** Last structure break: type, direction, session minute. */
  last: { type: 'BOS' | 'CHoCH'; dir: 1 | -1; m: number; level: number } | null;
  /** Nearest live order block / gap to the last price. */
  ob: (Omit<Zone, 'i'> & { m: number }) | null;
  fvg: (Omit<Zone, 'i'> & { m: number }) | null;
}

export interface FullRead extends SmartRead {
  events: (StructureEvent & { m: number })[];
  obs: (Zone & { m: number })[];
  fvgs: (Zone & { m: number })[];
}

/** Everything the chart and the tiles show for one set of bars (5-minute bars work best). */
export function readBars(bars: Bar[]): FullRead | null {
  if (bars.length < 8) return null;
  const sw = swings(bars, 2);
  const { events, trend } = structure(bars, sw);
  const last = bars[bars.length - 1]!.c;
  const withM = <T extends { i: number }>(z: T) => ({ ...z, m: bars[z.i]!.m });
  const obs = orderBlocks(bars, events).filter((z) => !z.broken).map(withM);
  const fvgs = fairValueGaps(bars).filter((z) => !z.broken).map(withM);
  const nearest = <T extends Zone>(zs: T[]) => [...zs].sort((a, b) => Math.abs((a.lo + a.hi) / 2 - last) - Math.abs((b.lo + b.hi) / 2 - last))[0] ?? null;
  const strip = <T extends Zone & { m: number }>(z: T | null) => (z ? { dir: z.dir, lo: z.lo, hi: z.hi, touched: z.touched, broken: z.broken, m: z.m } : null);
  const le = events[events.length - 1];
  return {
    bias: trend > 0 ? 'bullish' : trend < 0 ? 'bearish' : 'neutral',
    last: le ? { type: le.type, dir: le.dir, m: bars[le.i]!.m, level: le.level } : null,
    ob: strip(nearest(obs)),
    fvg: strip(nearest(fvgs)),
    events: events.map(withM).slice(-30),
    obs: obs.slice(-6),
    fvgs: fvgs.slice(-8),
  };
}
