'use client';

import { useMemo, useState } from 'react';
import { Copy, Plus, Power, RefreshCw, Trash2, Webhook } from 'lucide-react';
import { toast } from 'sonner';
import type { StrategyView } from '@ctp/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { ApiError } from '@/lib/api';
import { useFnoScripts, useStrategyWebhook, useWebhookChange, type FnoExchange } from '@/lib/trading';

/** Ready-to-paste TradingView alert messages. {{close}} is TradingView's chart price (used for ATM). */
const EXAMPLES: { title: string; json: string }[] = [
  { title: 'Buy ATM call (nearest expiry, 1 lot, SL / target in points)', json: '{"action":"BUY","underlying":"NIFTY","option":"CE","strike":"ATM","lots":1,"spot":{{close}},"stoplossPoints":15,"targetPoints":30}' },
  { title: 'Buy ATM put', json: '{"action":"BUY","underlying":"NIFTY","option":"PE","strike":"ATM","lots":1,"spot":{{close}}}' },
  { title: 'Exit all NIFTY trades of this strategy', json: '{"action":"EXIT","underlying":"NIFTY"}' },
  { title: 'TradingView strategy (buy / sell from the strategy)', json: '{"action":"{{strategy.order.action}}","underlying":"NIFTY","option":"FUT","lots":1}' },
  { title: 'Exact contract', json: '{"action":"SELL","symbol":"NIFTY17NOV2625250CE","lots":2}' },
  { title: 'Square off everything in this strategy', json: '{"action":"EXIT_ALL"}' },
];

export async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied`);
  } catch {
    toast.error('Could not copy — select and copy it manually');
  }
}

export function WebhookCard({ strategy }: { strategy: StrategyView }) {
  const q = useStrategyWebhook(strategy.id);
  const change = useWebhookChange(strategy.id);
  const [showHelp, setShowHelp] = useState(false);
  // Sub-admins can't see the secret URL: hide the card for them.
  if (q.error instanceof ApiError && q.error.status === 403) return null;
  const info = q.data;

  const run = (op: 'rotate' | 'disable') =>
    change.mutate(op, {
      onSuccess: () => toast.success(op === 'disable' ? 'Webhook turned off' : info?.enabled ? 'New webhook URL — update it in TradingView' : 'Webhook on'),
      onError: (e) => toast.error((e as Error).message),
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="size-4" /> TradingView webhook
              {info ? <Badge variant={info.enabled ? 'success' : 'secondary'}>{info.enabled ? 'On' : 'Off'}</Badge> : null}
            </CardTitle>
            <CardDescription>
              A TradingView alert posted to this URL places the trade in this strategy automatically and copies it to every client — same as Place trade.
              {strategy.status !== 'ACTIVE' ? ' The strategy must be active for alerts to trade.' : ''}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            {info?.enabled ? (
              <>
                <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => confirm('Make a new URL? The old URL stops working — update your TradingView alerts.') && run('rotate')}>
                  <RefreshCw /> New URL
                </Button>
                <Button size="sm" variant="outline" disabled={change.isPending} onClick={() => run('disable')}>
                  <Power /> Turn off
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={change.isPending || q.isLoading} onClick={() => run('rotate')}>
                <Power /> Turn on
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {info?.enabled && info.url ? (
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">Webhook URL (keep it secret — anyone with it can trade this strategy)</div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-md border bg-muted/40 px-2 py-1.5 text-xs">{info.url}</code>
              <Button size="sm" variant="outline" onClick={() => void copy(info.url!, 'URL')}>
                <Copy /> Copy
              </Button>
            </div>
          </div>
        ) : null}

        {info?.enabled ? <AlertBuilders strategy={strategy} /> : <p className="text-sm text-muted-foreground">Turn the webhook on to build the TradingView alert.</p>}

        <div>
          <Button size="sm" variant="link" className="px-0" onClick={() => setShowHelp((v) => !v)}>
            {showHelp ? 'Hide' : 'Show'} more message examples
          </Button>
          {showHelp ? (
            <div className="mt-2 space-y-3 text-sm">
              <p className="text-muted-foreground">
                In TradingView: Create alert → Notifications → Webhook URL = the URL above; Message = one of these. Fields: action (BUY / SELL / EXIT / EXIT_ALL),
                underlying + option (CE / PE / FUT) + strike (ATM, ATM+1, ATM-2 or a number) + expiry (nearest, next, monthly, YYYY-MM-DD) — or an exact symbol;
                lots or qty; product (INTRADAY / DELIVERY / CARRY_FORWARD); optional target / stoploss (price) or targetPoints / stoplossPoints.
              </p>
              {EXAMPLES.map((e) => (
                <div key={e.title} className="space-y-1">
                  <div className="text-xs font-medium">{e.title}</div>
                  <div className="flex items-start gap-2">
                    <code className="min-w-0 flex-1 break-all rounded-md border bg-muted/40 px-2 py-1.5 text-xs">{e.json}</code>
                    <Button size="icon" variant="ghost" aria-label="Copy" onClick={() => void copy(e.json, 'Message')}>
                      <Copy />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

// ------------------------------------------------------------ alert builder (spot / index signal → option)

const SEGMENTS: { id: FnoExchange; label: string }[] = [
  { id: 'NFO', label: 'NSE F&O' },
  { id: 'BFO', label: 'BSE F&O' },
  { id: 'MCX', label: 'MCX' },
];
const STRIKES = ['ITM3', 'ITM2', 'ITM1', 'ATM', 'OTM1', 'OTM2', 'OTM3'];
/** AUTO: the signal picks the option (BUY → CE, SELL → PE). CE / PE: that option is always traded. */
type OptionSide = 'AUTO' | 'CE' | 'PE';
const OPTION_SIDES: { id: OptionSide; label: string }[] = [
  { id: 'AUTO', label: 'From signal: BUY → CE, SELL → PE' },
  { id: 'CE', label: 'CE only (BUY buys, SELL closes)' },
  { id: 'PE', label: 'PE only (BUY buys, SELL closes)' },
];

/** The strategy can carry several alerts (A1, A2 …), each with its own script, strike, lots and target / stop loss. */
function AlertBuilders({ strategy }: { strategy: StrategyView }) {
  const [ids, setIds] = useState<number[]>([1]);
  const [nextId, setNextId] = useState(2);
  return (
    <div className="space-y-4">
      {ids.map((id, i) => (
        <AlertBuilder
          key={id}
          strategy={strategy}
          name={`A${i + 1}`}
          onRemove={ids.length > 1 ? () => setIds((xs) => xs.filter((x) => x !== id)) : undefined}
        />
      ))}
      <Button
        size="sm"
        variant="outline"
        onClick={() => {
          setIds((xs) => [...xs, nextId]);
          setNextId((n) => n + 1);
        }}
      >
        <Plus /> Add alert
      </Button>
    </div>
  );
}

/**
 * Builds the TradingView alert message for this strategy: the signal on the spot / index chart decides the option —
 * BUY → call, SELL → put — or the fixed CE / PE is traded. Strike, expiry, lots and target / stop loss come from here.
 */
function AlertBuilder({ strategy, name, onRemove }: { strategy: StrategyView; name: string; onRemove?: () => void }) {
  const [segment, setSegment] = useState<FnoExchange>('NFO');
  const [script, setScript] = useState('NIFTY');
  const [optionSide, setOptionSide] = useState<OptionSide>('AUTO');
  const [expiry, setExpiry] = useState<'nearest' | 'next' | 'monthly'>('nearest');
  const [strike, setStrike] = useState('ATM');
  const [lots, setLots] = useState(1);
  const [target, setTarget] = useState('');
  const [stoploss, setStoploss] = useState('');
  const [unit, setUnit] = useState<'POINTS' | 'PCT'>('POINTS');
  const [trail, setTrail] = useState('');
  const [product, setProduct] = useState<'INTRADAY' | 'CARRY_FORWARD'>('INTRADAY');
  const [source, setSource] = useState<'strategy' | 'indicator'>('strategy');
  const scripts = useFnoScripts(segment, script);
  const lotSize = scripts.data?.find((s) => s.name === script.trim().toUpperCase())?.lotSize ?? null;

  const message = (action: string) => {
    const t = Number(target);
    const sl = Number(stoploss);
    const tr = Number(trail);
    // Target / stop loss: points on the option price, or % of its entry price (the parser reads targetPct / stoplossPct).
    const tKey = unit === 'PCT' ? 'targetPct' : 'targetPoints';
    const slKey = unit === 'PCT' ? 'stoplossPct' : 'stoplossPoints';
    // {{close}} = the chart price when the alert fires (spot / index) → ATM strike.
    // Fixed CE / PE: a SELL signal closes that option (the parser reads onSell only from this builder).
    const onSell = optionSide === 'AUTO' ? '' : ',"onSell":"close"';
    return `{"action":"${action}","exchange":"${segment}","underlying":"${script.trim().toUpperCase()}","option":"${optionSide}","strike":"${strike}","expiry":"${expiry}","lots":${lots},"product":"${product}","spot":{{close}}${t > 0 ? `,"${tKey}":${t}` : ''}${sl > 0 ? `,"${slKey}":${sl}` : ''}${tr > 0 ? `,"trailPoints":${tr}` : ''}${onSell}}`;
  };
  const messages = useMemo(
    () =>
      source === 'strategy'
        ? [{ title: 'Alert message (one alert on the strategy)', json: message('{{strategy.market_position}}') }]
        : [
            { title: optionSide === 'PE' ? 'BUY alert message → buys the PUT' : 'BUY alert message → buys a CALL', json: message('BUY') },
            { title: optionSide === 'CE' ? 'SELL alert message → closes the CALL' : optionSide === 'PE' ? 'SELL alert message → closes the PUT' : 'SELL alert message → buys a PUT', json: message('SELL') },
          ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [source, optionSide, segment, script, expiry, strike, lots, target, stoploss, unit, trail, product],
  );

  return (
    <div className="space-y-4 rounded-md border p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-sm font-medium">Alert builder · {strategy.name} · {name}</div>
          <p className="text-xs text-muted-foreground">
            Put the alert on the spot / index chart.{' '}
            {optionSide === 'AUTO'
              ? 'A BUY signal buys a CALL, a SELL signal buys a PUT — the open option on the other side is closed first.'
              : `A BUY signal buys the ${optionSide === 'CE' ? 'CALL' : 'PUT'}, a SELL signal closes it.`}{' '}
            Strike is picked from the chart price when the alert fires.
          </p>
        </div>
        {onRemove ? (
          <Button size="sm" variant="ghost" onClick={onRemove} aria-label={`Remove ${name}`}>
            <Trash2 /> Remove
          </Button>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <BField label="Segment">
          <Select value={segment} onChange={(e) => setSegment(e.target.value as FnoExchange)}>
            {SEGMENTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </BField>
        <BField label="Script" hint={lotSize ? `Lot size ${lotSize}` : 'Type to search, e.g. NIFTY, BANKNIFTY, RELIANCE'}>
          <Input list={`tv-scripts-${name}`} value={script} onChange={(e) => setScript(e.target.value.toUpperCase())} placeholder="NIFTY" />
          <datalist id={`tv-scripts-${name}`}>
            {(scripts.data ?? []).map((s) => (
              <option key={s.name} value={s.name} />
            ))}
          </datalist>
        </BField>
        <BField label="Expiry">
          <Select value={expiry} onChange={(e) => setExpiry(e.target.value as typeof expiry)}>
            <option value="nearest">Nearest (current)</option>
            <option value="next">Next</option>
            <option value="monthly">Monthly</option>
          </Select>
        </BField>
        <BField label="Call / Put">
          <Select value={optionSide} onChange={(e) => setOptionSide(e.target.value as OptionSide)}>
            {OPTION_SIDES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </BField>
        <BField label="Strike">
          <Select value={strike} onChange={(e) => setStrike(e.target.value)}>
            {STRIKES.map((s) => (
              <option key={s} value={s}>
                {s === 'ATM' ? 'ATM (at the money)' : s.startsWith('ITM') ? `ITM ${s.slice(3)} (in the money)` : `OTM ${s.slice(3)} (out of the money)`}
              </option>
            ))}
          </Select>
        </BField>
        <BField label="Lots" hint={lotSize ? `= ${lots * lotSize} qty` : undefined}>
          <Input type="number" min={1} value={lots} onChange={(e) => setLots(Math.max(1, Math.floor(Number(e.target.value)) || 1))} />
        </BField>
        <BField label="Product">
          <Select value={product} onChange={(e) => setProduct(e.target.value as typeof product)}>
            <option value="INTRADAY">MIS (intraday)</option>
            <option value="CARRY_FORWARD">NRML (carry forward)</option>
          </Select>
        </BField>
        <BField label={`Target (${unit === 'PCT' ? '%' : 'points'})`} hint={unit === 'PCT' ? '% of the option entry price; empty = none' : 'On the option price; empty = none'}>
          <div className="flex gap-2">
            <Input type="number" min={0} step="0.05" value={target} onChange={(e) => setTarget(e.target.value)} placeholder={unit === 'PCT' ? 'e.g. 20' : 'e.g. 30'} />
            <Select className="w-24 shrink-0" value={unit} onChange={(e) => setUnit(e.target.value as typeof unit)} aria-label="Target and stop loss unit">
              <option value="POINTS">Points</option>
              <option value="PCT">%</option>
            </Select>
          </div>
        </BField>
        <BField label={`Stop loss (${unit === 'PCT' ? '%' : 'points'})`} hint={unit === 'PCT' ? '% of the option entry price; empty = none' : 'On the option price; empty = none'}>
          <Input type="number" min={0} step="0.05" value={stoploss} onChange={(e) => setStoploss(e.target.value)} placeholder={unit === 'PCT' ? 'e.g. 10' : 'e.g. 15'} />
        </BField>
        <BField label="Trailing SL (points)" hint="Empty = off; SL moves by this much per move">
          <Input type="number" min={0} step="0.05" value={trail} onChange={(e) => setTrail(e.target.value)} placeholder="e.g. 5" />
        </BField>
      </div>
      <BField label="Signal from">
        <Select value={source} onChange={(e) => setSource(e.target.value as typeof source)}>
          <option value="strategy">TradingView strategy (one alert; flat = exit)</option>
          <option value="indicator">Indicator (two alerts: BUY and SELL)</option>
        </Select>
      </BField>
      {messages.map((m) => (
        <div key={m.title} className="space-y-1">
          <div className="text-xs font-medium">{m.title}</div>
          <div className="flex items-start gap-2">
            <code className="min-w-0 flex-1 break-all rounded-md border bg-muted/40 px-2 py-1.5 text-xs">{m.json}</code>
            <Button size="sm" variant="outline" onClick={() => void copy(m.json, 'Message')}>
              <Copy /> Copy
            </Button>
          </div>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">
        In TradingView: Create alert → Condition = your strategy / indicator → Notifications → Webhook URL = the URL above → Message = the message above.
      </p>
    </div>
  );
}

function BField({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
