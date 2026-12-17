'use client';

import { KeyRound, Layers, Search, Trash2, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { AddClientDialog } from '@/components/master-add-client';
import { ClientPinDialog } from '@/components/client-pin-dialog';
import { LicenceDialog, UserStrategiesDialog } from '@/components/admin-user-dialogs';
import Link from 'next/link';
import { useState } from 'react';
import { Pnl } from '@/components/live-account';
import { PageHeader } from '@/components/page-header';
import { StatusBadge } from '@/components/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { brokerLabel, formatDateTime } from '@/lib/format';
import { useMe } from '@/lib/queries';
import { type MasterClientRow, useDeleteMasterClient, useMasterClients, useMasterLicenceQuota, useSetMasterClientStatus } from '@/lib/trading';

const LIC = { NONE: 'No licence', ACTIVE: 'Active', EXPIRING: 'Expiring', EXPIRED: 'Expired' } as const;
const LIC_TONE = { NONE: 'text-muted-foreground', ACTIVE: 'text-success', EXPIRING: 'text-warning', EXPIRED: 'text-destructive' } as const;

export default function MasterClientsPage() {
  const q = useMasterClients();
  const [search, setSearch] = useState('');
  /** Broker filter: a broker name, CONNECTED (demat connected now), NONE (no demat, or not connected) or all. */
  const [broker, setBroker] = useState('all');
  const [active, setActive] = useState<'all' | 'ACTIVE' | 'DISABLED'>('all');
  const setStatus = useSetMasterClientStatus();
  const toggleStatus = (c: MasterClientRow) => {
    const next = c.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    if (next === 'DISABLED' && !window.confirm(`Make ${c.name} inactive? They can't log in and auto trading of all their strategies stops. Open positions in the demat are not closed.`)) return;
    setStatus.mutate(
      { userId: c.userId, status: next },
      {
        onSuccess: (r) => toast.success(next === 'ACTIVE' ? `${c.name} is active — start their strategies again when ready` : `${c.name} is inactive${r.stopped ? ` (${r.stopped} strateg${r.stopped === 1 ? 'y' : 'ies'} stopped)` : ''}`),
        onError: (e: Error) => toast.error(e.message),
      },
    );
  };
  const [lic, setLic] = useState<MasterClientRow | null>(null);
  const [strat, setStrat] = useState<MasterClientRow | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [pinFor, setPinFor] = useState<MasterClientRow | null>(null);
  const [del, setDel] = useState<MasterClientRow | null>(null);
  const me = useMe();
  // A master's sub-admin sees only the clients they added: no broker, licence or P&L, and cannot delete clients.
  const sub = !!(me.data as { isSubAdmin?: boolean } | undefined)?.isSubAdmin;
  const canDelete = !sub;
  const quota = useMasterLicenceQuota(!sub);
  const brokers = [...new Set((q.data ?? []).flatMap((c) => (c.broker ? [c.broker.broker] : [])))].sort();
  const rows = (q.data ?? []).filter((c) => {
    const connected = c.broker?.status === 'CONNECTED';
    if (broker === 'CONNECTED' ? !connected : broker === 'NONE' ? connected : broker !== 'all' && c.broker?.broker !== broker) return false;
    if (active !== 'all' && (c.status === 'ACTIVE') !== (active === 'ACTIVE')) return false;
    const t = search.trim().toLowerCase();
    return !t || c.name.toLowerCase().includes(t) || c.email.toLowerCase().includes(t) || (c.mobile ?? '').includes(t);
  });
  const total = rows.reduce((a, c) => a + c.todayPnl, 0);

  return (
    <>
      <PageHeader
        title="Clients"
        description={sub ? 'Clients you added. Open a client to see its profile and strategies.' : 'Everyone who follows your strategies. Open a client to see all of their data.'}
        actions={
          <div className="flex items-center gap-4">
            {!sub ? (
              <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary" title="Licences you can still give (set by admin). Demo is free.">
                Licences left: {quota.data?.remaining ?? '—'}
              </span>
            ) : null}
            {!sub ? (
              <span className="text-sm">
                Today&apos;s P&amp;L (all clients): <strong><Pnl value={total} /></strong>
              </span>
            ) : null}
            <Button onClick={() => setAddOpen(true)}>
              <UserPlus /> Create client
            </Button>
          </div>
        }
      />
      <Card>
        <CardContent className="grid gap-4 pt-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-8" placeholder="Name, email or mobile" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            {!sub ? (
              <Select className="w-44" value={broker} onChange={(e) => setBroker(e.target.value)} aria-label="Connected broker">
                <option value="all">All brokers</option>
                {brokers.map((b) => (
                  <option key={b} value={b}>
                    {brokerLabel(b)}
                  </option>
                ))}
                <option value="CONNECTED">Connected</option>
                <option value="NONE">Not connected</option>
              </Select>
            ) : null}
            <Select className="w-36" value={active} onChange={(e) => setActive(e.target.value as typeof active)} aria-label="Active / inactive">
              <option value="all">All clients</option>
              <option value="ACTIVE">Active</option>
              <option value="DISABLED">Inactive</option>
            </Select>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Mobile</TableHead>
                  <TableHead>Registered</TableHead>
                  {!sub ? <TableHead>Broker</TableHead> : null}
                  <TableHead>Strategies</TableHead>
                  {!sub ? <TableHead>Licence</TableHead> : null}
                  <TableHead>Active</TableHead>
                  {!sub ? <TableHead className="text-right">Trades today</TableHead> : null}
                  {!sub ? <TableHead className="text-right">Today P&amp;L</TableHead> : null}
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={sub ? 6 : 10} className="py-8 text-center text-sm text-muted-foreground">
                      {q.isLoading ? 'Loading…' : q.error ? q.error.message : (q.data ?? []).length ? 'No clients match this filter.' : 'No clients yet — press “Create client”.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((c) => (
                    <TableRow key={c.userId}>
                      <TableCell>
                        <Link href={`/master/client?id=${c.userId}`} className="font-medium hover:underline">
                          {c.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">{c.email}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{c.mobile ?? '—'}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">{c.registeredAt ? formatDateTime(c.registeredAt) : '—'}</TableCell>
                      {!sub ? (
                      <TableCell>
                        {c.broker ? (
                          <div className="flex flex-col gap-1">
                            <span className="text-sm">
                              {brokerLabel(c.broker.broker)} <span className="text-xs text-muted-foreground">{c.broker.brokerClientId}</span>
                            </span>
                            <span className="flex gap-1">
                              <StatusBadge value={c.broker.status} />
                              <StatusBadge value={c.broker.simulated ? 'PAUSED' : 'ACTIVE'} label={c.broker.simulated ? 'Paper' : 'Live'} />
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Not connected</span>
                        )}
                      </TableCell>
                      ) : null}
                      <TableCell className="whitespace-nowrap text-xs">
                        {/* One line, however many strategies (names on hover; the full list is under Strategies / Details). */}
                        {c.subscriptions.length ? (
                          <span title={c.subscriptions.map((s) => `${s.strategyName} · ${s.copyStatus} · ${s.allocation}`).join('\n')}>
                            <span className="font-medium">
                              {c.subscriptions.length} strateg{c.subscriptions.length === 1 ? 'y' : 'ies'}
                            </span>{' '}
                            <span className="text-success">· {c.subscriptions.filter((s) => s.copyStatus === 'ON').length} ON</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </TableCell>
                      {!sub ? (
                        <TableCell className="whitespace-nowrap text-xs">
                          <div className={`font-medium ${LIC_TONE[c.licenceStatus]}`}>
                            {LIC[c.licenceStatus]}
                            {c.demo ? <span className="ml-1 rounded bg-amber-100 px-1 text-amber-800">Demo</span> : null}
                          </div>
                          {c.licenceExpiresAt ? <div className="text-muted-foreground">till {formatDateTime(c.licenceExpiresAt)}</div> : null}
                        </TableCell>
                      ) : null}
                      <TableCell>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={c.status === 'ACTIVE'}
                          aria-label={`${c.name}: ${c.status === 'ACTIVE' ? 'active' : 'inactive'}`}
                          title={c.status === 'ACTIVE' ? 'Active — click to make inactive' : 'Inactive — click to make active'}
                          disabled={setStatus.isPending && setStatus.variables?.userId === c.userId}
                          onClick={() => toggleStatus(c)}
                          className="flex items-center gap-2 text-xs disabled:opacity-50"
                        >
                          <span className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${c.status === 'ACTIVE' ? 'bg-success' : 'bg-muted-foreground/30'}`}>
                            <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${c.status === 'ACTIVE' ? 'left-[18px]' : 'left-0.5'}`} />
                          </span>
                          <span className={c.status === 'ACTIVE' ? 'text-success' : 'text-muted-foreground'}>{c.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
                        </button>
                      </TableCell>
                      {!sub ? <TableCell className="text-right tabular-nums">{c.todayTrades}</TableCell> : null}
                      {!sub ? (
                        <TableCell className="text-right font-medium">
                          <Pnl value={c.todayPnl} />
                        </TableCell>
                      ) : null}
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          {!sub ? (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" title="Assign / edit licence" onClick={() => setLic(c)}>
                              <KeyRound /> Licence
                            </Button>
                          ) : null}
                          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" title="Allocate / remove strategies" onClick={() => setStrat(c)}>
                            <Layers /> Strategies
                          </Button>
                          {sub ? (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => setPinFor(c)}>
                              Profile
                            </Button>
                          ) : (
                            <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                              <Link href={`/master/client?id=${c.userId}`}>Details</Link>
                            </Button>
                          )}
                          {canDelete ? (
                            <Button size="sm" variant="outline" className="h-7 px-2 text-xs text-destructive hover:text-destructive" title="Delete client" aria-label={`Delete ${c.name}`} onClick={() => setDel(c)}>
                              <Trash2 />
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      {!sub ? <LicenceDialog
        scope="master"
        user={lic ? { id: lic.userId, name: lic.name, mobile: lic.mobile, licenceDays: lic.licenceDays ?? null, licenceExpiresAt: lic.licenceExpiresAt, demo: lic.demo } : null}
        onClose={() => setLic(null)}
      /> : null}
      <AddClientDialog open={addOpen} onOpenChange={setAddOpen} onCreated={(c) => setStrat({ userId: c.id, name: c.name, email: c.email } as MasterClientRow)} />
      <UserStrategiesDialog scope="master" user={strat ? { id: strat.userId, name: strat.name, email: strat.email } : null} onClose={() => setStrat(null)} />
      <ClientPinDialog client={pinFor ? { userId: pinFor.userId, name: pinFor.name } : null} onClose={() => setPinFor(null)} />
      <DeleteClientDialog client={del} onClose={() => setDel(null)} />
    </>
  );
}

/** Confirm before deleting: copying stops, login is blocked, broker keys are wiped; trade history stays. */
function DeleteClientDialog({ client, onClose }: { client: MasterClientRow | null; onClose: () => void }) {
  const del = useDeleteMasterClient();
  const copying = client?.subscriptions.some((s) => s.copyStatus === 'ON') ?? false;
  return (
    <Dialog open={!!client} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {client?.name}?</DialogTitle>
          <DialogDescription>{client?.email}</DialogDescription>
        </DialogHeader>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>Removed from all your strategies — auto-trading stops.</li>
          <li>Logged out and can no longer log in. The email can be used again for a new client.</li>
          <li>Broker disconnected and saved broker API keys deleted.</li>
          <li>Past trades stay in your trade history.</li>
        </ul>
        <p className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">
          Open positions in the client&apos;s broker are <strong>not</strong> closed — exit them first.{copying ? ' This client is auto-trading right now.' : ''} This cannot be undone.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={del.isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            disabled={del.isPending || !client}
            onClick={() =>
              client &&
              del.mutate(client.userId, {
                onSuccess: () => {
                  toast.success(`${client.name} deleted`);
                  onClose();
                },
                onError: (e) => toast.error(e.message),
              })
            }
          >
            <Trash2 /> {del.isPending ? 'Deleting…' : 'Delete client'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
