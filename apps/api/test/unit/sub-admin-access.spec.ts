import { subAdminMayAccess } from '../../src/common/access/sub-admin-access';

describe('sub-admin feature access', () => {
  it('allows the features on the sub-admin panel', () => {
    expect(subAdminMayAccess('GET', '/master/strategies')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/clients')).toBe(true);
    expect(subAdminMayAccess('POST', '/master/clients')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/clients/abc123')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/clients/abc123/live')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/clients/abc123/licence')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/clients/abc123/strategies/s1')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/trades')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/signals')).toBe(true);
    expect(subAdminMayAccess('GET', '/master/clients-summary')).toBe(true);
  });

  it('hides live trades, broker, licence view and quota from the sub-admin', () => {
    expect(subAdminMayAccess('GET', '/master/live')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/clients/abc123/licence-history')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/clients/abc123/licence/revoke')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/licence-quota')).toBe(false);
  });

  it('refuses everything else under /master', () => {
    expect(subAdminMayAccess('POST', '/master/clients/abc123/delete')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/clients/abc123/positions/exit')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/strategies/s1/webhook')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/strategies')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/sub-admins')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/automation/schedules')).toBe(false);
    expect(subAdminMayAccess('POST', '/master/orders')).toBe(false);
    expect(subAdminMayAccess('GET', '/master/clients/abc123/strategies/extra')).toBe(false);
  });

  it('follows the screens the master switched on for a sub-admin', () => {
    const viewOnly = ['dashboard', 'trades'];
    expect(subAdminMayAccess('GET', '/master/trades', viewOnly)).toBe(true);
    expect(subAdminMayAccess('GET', '/master/clients', viewOnly)).toBe(false);
    expect(subAdminMayAccess('GET', '/master/strategies', viewOnly)).toBe(false);
    expect(subAdminMayAccess('PATCH', '/master/signals/abc123', viewOnly)).toBe(false);
    expect(subAdminMayAccess('PATCH', '/master/signals/abc123', ['trades', 'trades_edit'])).toBe(true);
    expect(subAdminMayAccess('DELETE', '/master/signals/abc123', ['trades', 'trades_edit'])).toBe(true);
    expect(subAdminMayAccess('DELETE', '/master/signals/abc123', ['trades'])).toBe(false);
  });
});
