/**
 * What a master's sub-admin may use. A sub-admin works inside the master workspace, but only these screens are
 * open to them (the same features as the sub-admin panel: dashboard, users & licences, strategies, signals, and
 * live trades). Everything else under /master (automation, webhooks, broker, positions exit, sub-admins, client
 * deletion, orders, kill switches) is refused on the server, not just hidden in the menu.
 *
 * Patterns are matched against the path after /api, without the query string. `:x` matches one path segment.
 */
type Rule = { method: 'GET' | 'POST'; path: string };

const RULES: Rule[] = [
  // Strategies (read only, and who is in each one)
  { method: 'GET', path: '/master/strategies' },
  { method: 'GET', path: '/master/strategies/:id' },
  { method: 'GET', path: '/master/strategies/:id/followers' },
  // Dashboard data and live status
  { method: 'GET', path: '/master/live' },
  { method: 'GET', path: '/master/ltp' },
  { method: 'GET', path: '/master/latency' },
  // Users & licences (clients): list, add, licence, status, strategy assignment
  { method: 'GET', path: '/master/clients' },
  { method: 'POST', path: '/master/clients' },
  { method: 'GET', path: '/master/clients/:userId' },
  { method: 'GET', path: '/master/clients/:userId/live' },
  { method: 'GET', path: '/master/clients/:userId/strategies' },
  { method: 'GET', path: '/master/clients/:userId/licence-history' },
  { method: 'POST', path: '/master/clients/:userId/licence' },
  { method: 'POST', path: '/master/clients/:userId/licence/revoke' },
  { method: 'POST', path: '/master/clients/:userId/status' },
  { method: 'POST', path: '/master/clients/:userId/strategies/:strategyId' },
  { method: 'POST', path: '/master/clients/:userId/strategies/:strategyId/remove' },
  { method: 'GET', path: '/master/client-directory' },
  { method: 'GET', path: '/master/licence-quota' },
  // Signals and trades (live trades and trade history)
  { method: 'GET', path: '/master/trades' },
  { method: 'GET', path: '/master/trades/:id' },
  { method: 'GET', path: '/master/signals' },
];

function compile(path: string): RegExp {
  const src = path
    .split('/')
    .map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`^${src}$`);
}

const COMPILED = RULES.map((r) => ({ method: r.method, re: compile(r.path) }));

/** True when a sub-admin may call this method on this path (path without /api and without query string). */
export function subAdminMayAccess(method: string, path: string): boolean {
  const m = method.toUpperCase();
  return COMPILED.some((r) => r.method === m && r.re.test(path));
}
