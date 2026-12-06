import type { BrokerAccount, StrategyFollower } from '@ctp/database';

/** stoppedReason written when a master / admin removes a client from a strategy: the client loses access to it. */
export const REMOVED_REASON = 'Removed from strategy';

export const isRemoved = (f: Pick<StrategyFollower, 'copyStatus' | 'stoppedReason'>) => f.copyStatus === 'OFF' && f.stoppedReason === REMOVED_REASON;

/**
 * May this client see the strategy in the marketplace and (re)connect it himself? Yes while it is assigned,
 * and after the client disconnected it himself. No once a master / sub-admin / admin removed it — including
 * from inside the client's panel, where the remover is recorded as the master.
 */
export const canReconnect = (f: Pick<StrategyFollower, 'copyStatus' | 'stoppedReason' | 'stoppedByUserId'>, clientId: string) =>
  !isRemoved(f) || f.stoppedByUserId === clientId;

/** Human label of a subscription's allocation ("2× lots", "1 lot", "₹50,000"). */
export function allocationLabel(s: Pick<StrategyFollower, 'allocationMode' | 'allocationPercent' | 'allocationAmount' | 'fixedLots' | 'fixedQuantity'>): string {
  if (s.allocationMode === 'FIXED_QUANTITY') return s.fixedLots ? `${s.fixedLots} lot${s.fixedLots > 1 ? 's' : ''}` : `${s.fixedQuantity ?? 0} qty`;
  if (s.allocationMode === 'CAPITAL_PERCENTAGE') return `${+(Number(s.allocationPercent ?? 0) / 100).toFixed(2)}× lots`;
  return `₹${Number(s.allocationAmount ?? 0).toLocaleString('en-IN')} capital`;
}

type AccountPick = Pick<BrokerAccount, 'id' | 'broker' | 'status' | 'isPaper'>;

/**
 * Which of the client's TRADING accounts a (re)assigned / re-connected strategy copies to, when none is named.
 * The internal paper account (MOCK) is always "CONNECTED" and usually older than the demat, so "first connected
 * account" picked it and a new strategy ran on paper until the client reconnected the demat. Paper vs live is
 * the demat's own isPaper switch — the MOCK account is only for clients with no demat at all. So: a demat
 * always wins (the one this subscription / the client's other strategies already use, else a connected one,
 * else any), and the MOCK account only when there is no demat.
 */
export function pickCopyAccount<A extends AccountPick>(accounts: A[], opts: { current?: string | null; others?: (string | null)[] } = {}): A | undefined {
  const demats = accounts.filter((a) => a.broker !== 'MOCK');
  if (!demats.length) return accounts.find((a) => a.broker === 'MOCK');
  for (const id of [opts.current, ...(opts.others ?? [])]) {
    const a = id ? demats.find((d) => d.id === id) : undefined;
    if (a) return a;
  }
  return demats.find((a) => a.status === 'CONNECTED') ?? demats[0];
}
