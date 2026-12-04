import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import type Redis from 'ioredis';
import { REDIS } from '../common/redis/redis.module';
import type { AngelOneAdapter, AngelQuote } from '../trading/angel.adapter';
import { angelScripMaster } from './angel-scrip-master';
import { isMarketOpen, MarketFeedService } from './market-feed.service';
import { type Bar, type FullRead, groupBars, readBars, type SmartRead } from './smart-money';

/** Index underlyings of NFO futures — the screen is stock-wise, these are not stocks. */
const INDEX_NAMES = new Set(['NIFTY', 'BANKNIFTY', 'FINNIFTY', 'MIDCPNIFTY', 'NIFTYNXT50']);
const INDICES = [
  { key: 'NIFTY', name: 'Nifty 50', exchange: 'NSE', token: '99926000' },
  { key: 'BANKNIFTY', name: 'Bank Nifty', exchange: 'NSE', token: '99926009' },
  { key: 'SENSEX', name: 'Sensex', exchange: 'BSE', token: '99919000' },
] as const;
const SESSION_MINUTES = 375; // 09:15 → 15:30
/** Stop calling Angel when nobody has had the page open for this long. */
const IDLE_AFTER_MS = 3 * 60_000;
const DEFAULT_RANGE_PCT = 2;

type BuildUp = 'LONG_BUILDUP' | 'SHORT_BUILDUP' | 'SHORT_COVERING' | 'LONG_UNWINDING';

interface Row {
  sym: string;
  exchange: string;
  token: string;
  fut?: { token: string; symbol: string; expiry: string };
  ltp?: number;
  open?: number;
  high?: number;
  low?: number;
  prev?: number;
  futLtp?: number;
  futPrev?: number;
  oi?: number;
  oi0?: number;
  minutes: Bar[];
  daily?: { pdh: number; pdl: number; pdc: number; range: number };
  read?: SmartRead | null;
}

export interface SmartStock {
  sym: string;
  ltp: number;
  /** % vs previous close. */
  pct: number;
  /** % since today's open. */
  fromOpen: number;
  /** Move since the open ÷ a normal day's range (average high-low % of the last 20 days). */
  disp: number;
  side: 'bull' | 'bear';
  rank: number;
  /** [session minute, % from open], every 2 minutes. */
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

export interface SmartDetail {
  sym: string;
  ltp: number | null;
  prev: number | null;
  bars: Bar[];
  read: FullRead | null;
  levels: { pdh: number | null; pdl: number | null; pdc: number | null; orHigh: number | null; orLow: number | null };
}

const istNow = () => new Date(Date.now() + 330 * 60_000);
const istDay = (d = istNow()) => d.toISOString().slice(0, 10);
/** Minutes since 09:15 IST right now. */
const sessionMinute = () => {
  const d = istNow();
  return d.getUTCHours() * 60 + d.getUTCMinutes() - 555;
};
const r2 = (x: number) => Math.round(x * 100) / 100;
const chunk = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

/**
 * Smart money screen: every F&O stock (and Nifty, Bank Nifty, Sensex) since the open — move, displacement,
 * OI build-up, previous-day levels and a smart-money read (structure, order block, fair value gap).
 *
 * Data comes from the master's data-only Angel One session: market quotes (50 tokens a call) every few seconds,
 * plus once per session 1-minute candles (to draw the day so far after a restart) and daily candles (previous
 * day's levels, normal day's range). It only polls Angel while someone has the page open.
 */
@Injectable()
export class SmartMoneyService implements OnModuleDestroy {
  private readonly logger = new Logger('SmartMoney');
  private rows = new Map<string, Row>();
  private indices = new Map<string, Row>();
  private universeDay: string | null = null;
  private session: string | null = null;
  private backfilledFor: string | null = null;
  private progress = { minutes: 0, daily: 0, total: 0 };
  private lastWanted = 0;
  private timer?: NodeJS.Timeout;
  private running = false;
  private backfilling = false;
  private lastReadAt = 0;
  private status: SmartSnapshot['status'] = 'idle';
  private message: string | null = null;
  private snap: SmartSnapshot | null = null;

  constructor(
    private readonly feed: MarketFeedService,
    @Inject(REDIS) private readonly redis: Redis,
  ) {}

  onModuleDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  /** Latest snapshot; wakes the poller (it sleeps while nobody watches). */
  snapshot(): SmartSnapshot {
    this.wake();
    if (this.snap) return { ...this.snap, status: this.status, message: this.message, progress: { ...this.progress } };
    return (
      {
        time: null,
        session: this.session,
        live: false,
        status: this.status === 'idle' ? 'loading' : this.status,
        message: this.message,
        progress: this.progress,
        indices: [],
        stocks: [],
        breadth: { up: 0, down: 0 },
      }
    );
  }

  /** 5-minute bars, the full smart-money read and the day's levels of one stock or index. */
  detail(sym: string): SmartDetail | null {
    this.wake();
    const r = this.rows.get(sym) ?? this.indices.get(sym);
    if (!r) return null;
    const bars = groupBars(r.minutes, 5);
    const or = r.minutes.filter((b) => b.m < 15);
    return {
      sym,
      ltp: r.ltp ?? null,
      prev: r.prev ?? null,
      bars,
      read: readBars(bars),
      levels: {
        pdh: r.daily?.pdh ?? null,
        pdl: r.daily?.pdl ?? null,
        pdc: r.daily?.pdc ?? r.prev ?? null,
        orHigh: or.length ? Math.max(...or.map((b) => b.h)) : null,
        orLow: or.length ? Math.min(...or.map((b) => b.l)) : null,
      },
    };
  }

  private wake(): void {
    this.lastWanted = Date.now();
    if (!this.running) {
      this.running = true;
      void this.loop();
    }
  }

  private async loop(): Promise<void> {
    if (Date.now() - this.lastWanted > IDLE_AFTER_MS) {
      this.running = false;
      this.status = this.snap ? this.status : 'idle';
      return;
    }
    const started = Date.now();
    try {
      await this.cycle();
    } catch (err) {
      this.status = 'error';
      this.message = (err as Error).message;
      this.logger.warn(`cycle failed: ${this.message}`);
    }
    const every = isMarketOpen() ? 8_000 : 60_000;
    this.timer = setTimeout(() => void this.loop(), Math.max(1_000, every - (Date.now() - started)));
  }

  private adapter(): AngelOneAdapter {
    const a = this.feed.dataAdapter();
    if (!a) throw new Error('Live data is off: connect the master Angel One data account and start the market feed.');
    return a;
  }

  private async cycle(): Promise<void> {
    const adapter = this.adapter();
    await this.ensureUniverse();
    await this.quotes(adapter);
    if (this.backfilledFor !== istDay() && !this.backfilling) {
      this.backfilling = true;
      void this.backfill(adapter).finally(() => (this.backfilling = false));
    }
    if (Date.now() - this.lastReadAt > 55_000) {
      this.lastReadAt = Date.now();
      for (const r of [...this.rows.values(), ...this.indices.values()]) r.read = this.readOf(r);
    }
    this.snap = this.build();
    this.status = this.backfilling ? 'loading' : 'ok';
    this.message = null;
  }

  private readOf(r: Row): SmartRead | null {
    const full = readBars(groupBars(r.minutes, 5));
    if (!full) return null;
    return { bias: full.bias, last: full.last, ob: full.ob, fvg: full.fvg };
  }

  // ------------------------------------------------------------------ universe

  private async ensureUniverse(): Promise<void> {
    const today = istDay();
    if (this.universeDay === today && this.rows.size) return;
    await angelScripMaster.ensure();
    const nearest = new Map<string, { token: string; symbol: string; expiry: string }>();
    for (const c of angelScripMaster.contracts) {
      if (c.exchange !== 'NFO' || c.type !== 'FUT' || c.expiry < today || INDEX_NAMES.has(c.name)) continue;
      const cur = nearest.get(c.name);
      if (!cur || c.expiry < cur.expiry) nearest.set(c.name, { token: c.token, symbol: c.symbol, expiry: c.expiry });
    }
    const rows = new Map<string, Row>();
    for (const [name, fut] of nearest) {
      const eq = angelScripMaster.equities.get(name);
      if (!eq) continue;
      const old = this.rows.get(name);
      rows.set(name, { sym: name, exchange: 'NSE', token: eq.token, fut, minutes: old?.minutes ?? [], daily: old?.daily });
    }
    if (!rows.size) throw new Error('F&O stock list is not available yet (Angel One scrip master).');
    this.rows = rows;
    for (const i of INDICES) if (!this.indices.has(i.key)) this.indices.set(i.key, { sym: i.key, exchange: i.exchange, token: i.token, minutes: [] });
    this.universeDay = today;
    this.progress = { minutes: 0, daily: 0, total: rows.size };
    this.logger.log(`${rows.size} F&O stocks on the smart money screen`);
  }

  // ------------------------------------------------------------------ live quotes

  private async quotes(adapter: AngelOneAdapter): Promise<void> {
    const byKey = new Map<string, { row: Row; leg: 'spot' | 'fut' }>();
    const list: { exchange: string; token: string }[] = [];
    for (const r of [...this.indices.values(), ...this.rows.values()]) {
      byKey.set(`${r.exchange}:${r.token}`, { row: r, leg: 'spot' });
      list.push({ exchange: r.exchange, token: r.token });
      if (r.fut) {
        byKey.set(`NFO:${r.fut.token}`, { row: r, leg: 'fut' });
        list.push({ exchange: 'NFO', token: r.fut.token });
      }
    }
    const live = isMarketOpen();
    const m = Math.min(SESSION_MINUTES - 1, sessionMinute());
    const today = istDay();
    if (live && m >= 0 && this.session !== today) {
      // A new session started while yesterday's day was on screen: start the lines afresh.
      for (const r of [...this.rows.values(), ...this.indices.values()]) {
        r.minutes = [];
        r.oi0 = undefined;
      }
      this.session = today;
      this.backfilledFor = null;
    }
    const oi0Key = `ctp:sm:oi0:${today}`;
    const oi0 = live ? await this.redis.hgetall(oi0Key).catch(() => ({}) as Record<string, string>) : {};
    const newOi0: string[] = [];
    let got = 0;
    for (const part of chunk(list, 50)) {
      const tokens: Record<string, string[]> = {};
      for (const p of part) (tokens[p.exchange] ??= []).push(p.token);
      let fetched: AngelQuote[];
      try {
        fetched = await adapter.marketQuote(tokens);
      } catch (err) {
        this.logger.warn(`quote batch failed: ${(err as Error).message}`);
        continue;
      }
      for (const q of fetched) {
        const hit = byKey.get(`${q.exchange}:${q.symbolToken}`);
        if (!hit || !(q.ltp > 0)) continue;
        got++;
        const r = hit.row;
        if (hit.leg === 'fut') {
          r.futLtp = q.ltp;
          r.futPrev = q.close || r.futPrev;
          if (q.opnInterest && q.opnInterest > 0) {
            r.oi = q.opnInterest;
            const saved = Number(oi0[r.sym]);
            if (saved > 0) r.oi0 = saved;
            else if (live && !r.oi0) {
              r.oi0 = q.opnInterest;
              newOi0.push(r.sym, String(q.opnInterest));
            }
          }
          continue;
        }
        r.ltp = q.ltp;
        r.open = q.open || r.open;
        r.high = q.high || r.high;
        r.low = q.low || r.low;
        r.prev = q.close || r.prev;
        if (live && m >= 0) {
          const last = r.minutes[r.minutes.length - 1];
          if (last && last.m === m) {
            last.h = Math.max(last.h, q.ltp);
            last.l = Math.min(last.l, q.ltp);
            last.c = q.ltp;
          } else if (!last || last.m < m) {
            const o = r.minutes.length ? q.ltp : r.open || q.ltp;
            r.minutes.push({ m, o, h: Math.max(o, q.ltp), l: Math.min(o, q.ltp), c: q.ltp });
          }
        }
      }
    }
    if (newOi0.length) {
      await this.redis.hset(oi0Key, ...newOi0).catch(() => undefined);
      await this.redis.expire(oi0Key, 3 * 86_400).catch(() => undefined);
    }
    if (!got) throw new Error('Angel One returned no quotes (session expired or rate limited).');
  }

  // ------------------------------------------------------------------ candles (once per session)

  /** Day so far from 1-minute candles (after a restart, or before the open: the last session), then daily levels. */
  private async backfill(adapter: AngelOneAdapter): Promise<void> {
    const today = istDay();
    try {
      const session = await this.lastSession(adapter);
      if (!session) return;
      this.session = session;
      const all = [...this.indices.values(), ...this.rows.values()];
      this.progress = { minutes: 0, daily: 0, total: all.length };
      for (const r of all) {
        if (Date.now() - this.lastWanted > IDLE_AFTER_MS) return;
        try {
          const c = await adapter.candles(r.exchange, r.token, 'ONE_MINUTE', `${session} 09:15`, `${session} 15:30`);
          const bars = c.map(([t, o, h, l, cl]) => ({ m: Number(t.slice(11, 13)) * 60 + Number(t.slice(14, 16)) - 555, o, h, l, c: cl })).filter((b) => b.m >= 0 && b.m < SESSION_MINUTES);
          if (bars.length) {
            // Keep the live minutes we already built after the last candle.
            const lastM = bars[bars.length - 1]!.m;
            r.minutes = [...bars, ...r.minutes.filter((b) => b.m > lastM)];
            if (session !== today) {
              r.open = bars[0]!.o;
            }
          }
        } catch (err) {
          this.logger.debug(`minute candles ${r.sym}: ${(err as Error).message}`);
        }
        this.progress.minutes++;
      }
      const from = new Date(Date.parse(`${session}T00:00:00Z`) - 45 * 86_400_000).toISOString().slice(0, 10);
      for (const r of all) {
        if (Date.now() - this.lastWanted > IDLE_AFTER_MS) return;
        try {
          const c = (await adapter.candles(r.exchange, r.token, 'ONE_DAY', `${from} 09:15`, `${session} 15:30`)).filter(([t]) => t.slice(0, 10) < session);
          if (c.length >= 5) {
            const y = c[c.length - 1]!;
            const recent = c.slice(-20);
            r.daily = { pdh: y[2], pdl: y[3], pdc: y[4], range: recent.reduce((s, x) => s + ((x[2] - x[3]) / x[4]) * 100, 0) / recent.length };
          }
        } catch (err) {
          this.logger.debug(`daily candles ${r.sym}: ${(err as Error).message}`);
        }
        this.progress.daily++;
      }
      this.backfilledFor = today;
      this.lastReadAt = 0;
      this.logger.log(`Smart money: candles loaded for session ${session}`);
    } catch (err) {
      this.logger.warn(`backfill failed: ${(err as Error).message}`);
    }
  }

  /** Date of the latest trading session with candles (today once the market has opened). */
  private async lastSession(adapter: AngelOneAdapter): Promise<string | null> {
    const to = istNow();
    const from = new Date(to.getTime() - 7 * 86_400_000);
    const fmt = (d: Date) => `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
    const c = await adapter.candles('NSE', INDICES[0].token, 'FIVE_MINUTE', fmt(from), fmt(to));
    return c.length ? c[c.length - 1]![0].slice(0, 10) : null;
  }

  // ------------------------------------------------------------------ snapshot

  private pathOf(r: Row, base: number): [number, number][] {
    const out: [number, number][] = [];
    for (const b of r.minutes) {
      if (b.m % 2 === 0 || b === r.minutes[r.minutes.length - 1]) out.push([b.m, r2((b.c / base - 1) * 100)]);
    }
    return out;
  }

  private build(): SmartSnapshot {
    const stocks: SmartStock[] = [];
    for (const r of this.rows.values()) {
      if (!r.ltp || !r.open || !r.prev) continue;
      const fromOpen = (r.ltp / r.open - 1) * 100;
      const range = r.daily?.range || DEFAULT_RANGE_PCT;
      const futPct = r.futLtp && r.futPrev ? r.futLtp / r.futPrev - 1 : r.ltp / r.prev - 1;
      const oiChg = r.oi && r.oi0 ? (r.oi / r.oi0 - 1) * 100 : null;
      let buildUp: BuildUp | null = null;
      if (oiChg !== null && Math.abs(oiChg) >= 0.5) {
        buildUp = futPct >= 0 ? (oiChg > 0 ? 'LONG_BUILDUP' : 'SHORT_COVERING') : oiChg > 0 ? 'SHORT_BUILDUP' : 'LONG_UNWINDING';
      }
      const swept: ('PDH' | 'PDL')[] = [];
      if (r.daily && r.high && r.high > r.daily.pdh) swept.push('PDH');
      if (r.daily && r.low && r.low < r.daily.pdl) swept.push('PDL');
      stocks.push({
        sym: r.sym,
        ltp: r.ltp,
        pct: r2((r.ltp / r.prev - 1) * 100),
        fromOpen: r2(fromOpen),
        disp: r2(fromOpen / range),
        side: fromOpen > 0 ? 'bull' : 'bear',
        rank: 0,
        path: this.pathOf(r, r.open),
        oi: r.oi ?? null,
        oiChgPct: oiChg === null ? null : r2(oiChg),
        buildUp,
        pdh: r.daily?.pdh ?? null,
        pdl: r.daily?.pdl ?? null,
        swept,
        read: r.read ?? null,
      });
    }
    const bull = stocks.filter((s) => s.side === 'bull').sort((a, b) => b.disp - a.disp);
    const bear = stocks.filter((s) => s.side === 'bear').sort((a, b) => a.disp - b.disp);
    bull.forEach((s, i) => (s.rank = i + 1));
    bear.forEach((s, i) => (s.rank = i + 1));
    const indices: SmartIndex[] = INDICES.flatMap((i) => {
      const r = this.indices.get(i.key);
      if (!r?.ltp || !r.prev) return [];
      const base = r.open || r.minutes[0]?.o || r.ltp;
      return [{ key: i.key, name: i.name, ltp: r.ltp, pct: r2((r.ltp / r.prev - 1) * 100), fromOpen: r2((r.ltp / base - 1) * 100), path: this.pathOf(r, base), read: r.read ?? null }];
    });
    return {
      time: new Date().toISOString(),
      session: this.session,
      live: isMarketOpen(),
      status: this.backfilling ? 'loading' : 'ok',
      message: null,
      progress: { ...this.progress },
      indices,
      stocks: [...bull, ...bear],
      breadth: { up: stocks.filter((s) => s.pct > 0).length, down: stocks.filter((s) => s.pct < 0).length },
    };
  }
}
