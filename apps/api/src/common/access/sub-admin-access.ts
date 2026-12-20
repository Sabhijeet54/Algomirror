/**
 * What a master's sub-admin may use. A sub-admin works inside the master workspace. The master picks, per
 * sub-admin, which screens are open (see SUB_ADMIN_SCREENS). Everything else under /master (automation,
 * webhooks, broker, positions exit, sub-admins, client deletion, orders, kill switches) is refused on the server,
 * not just hidden in the menu.
 *
 * Patterns are matched against the path after /api, without the query string. `:x` matches one path segment.
 */

/** Screen keys a master can switch on for each sub-admin. */
export const SUB_ADMIN_SCREENS = ['dashboard', 'clients', 'strategies', 'trades', 'trades_edit', 'smart_money'] as const;
export type SubAdminScreen = (typeof SUB_ADMIN_SCREENS)[number];

type Rule = { method: 'GET' | 'POST' | 'PATCH' | 'DELETE'; path: string; screen: SubAdminScreen };

const RULES: Rule[] = [
  // Dashboard: client counts only (no P&L, broker or live trades); feed health (header status) and prices
  { method: 'GET', path: '/master/clients-summary', screen: 'dashboard' },
  { method: 'GET', path: '/master/ltp', screen: 'dashboard' },
  { method: 'GET', path: '/master/latency', screen: 'dashboard' },
  // Strategies (read only, and who is in each one)
  { method: 'GET', path: '/master/strategies', screen: 'strategies' },
  { method: 'GET', path: '/master/strategies/:id', screen: 'strategies' },
  { method: 'GET', path: '/master/strategies/:id/followers', screen: 'strategies' },
  // Clients they added: list, add, trial licence (2 days / demo only), status, strategy assignment
  { method: 'GET', path: '/master/clients', screen: 'clients' },
  { method: 'POST', path: '/master/clients', screen: 'clients' },
  { method: 'GET', path: '/master/clients/:userId', screen: 'clients' },
  { method: 'GET', path: '/master/clients/:userId/strategies', screen: 'clients' },
  { method: 'POST', path: '/master/clients/:userId/status', screen: 'clients' },
  { method: 'POST', path: '/master/clients/:userId/verify-pin', screen: 'clients' },
  { method: 'POST', path: '/master/clients/:userId/strategies/:strategyId', screen: 'clients' },
  { method: 'POST', path: '/master/clients/:userId/strategies/:strategyId/remove', screen: 'clients' },
  { method: 'GET', path: '/master/client-directory', screen: 'clients' },
  // Signals and trades (live trades and trade history)
  { method: 'GET', path: '/master/trades', screen: 'trades' },
  { method: 'GET', path: '/master/trades/:id', screen: 'trades' },
  { method: 'GET', path: '/master/signals', screen: 'trades' },
  // Correcting or removing a trade in trade history (only with the trades_edit screen)
  { method: 'PATCH', path: '/master/signals/:id', screen: 'trades_edit' },
  { method: 'DELETE', path: '/master/signals/:id', screen: 'trades_edit' },
  // Smart money (live signal view) — only with the smart_money screen
  { method: 'GET', path: '/market/smart', screen: 'smart_money' },
  { method: 'GET', path: '/market/smart/:sym', screen: 'smart_money' },
];

function compile(path: string): RegExp {
  const src = path
    .split('/')
    .map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('/');
  return new RegExp(`^${src}$`);
}

const COMPILED = RULES.map((r) => ({ method: r.method, screen: r.screen, re: compile(r.path) }));

/**
 * True when a sub-admin may call this method on this path (path without /api and without query string).
 * `screens` is the sub-admin's own list from the master; by default every screen is open.
 */
export function subAdminMayAccess(method: string, path: string, screens: readonly string[] = SUB_ADMIN_SCREENS): boolean {
  const m = method.toUpperCase();
  return COMPILED.some((r) => r.method === m && screens.includes(r.screen) && r.re.test(path));
}
