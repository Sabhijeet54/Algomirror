'use client';

import { CalendarDays, Layers, UserPlus, Users } from 'lucide-react';
import Link from 'next/link';
import { StatCard } from '@/components/stat-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMasterClientsSummary } from '@/lib/trading';

/** A master's sub-admin landing page: client counts only (no licence, broker, P&L or live trades). */
export function SubAdminDashboard() {
  const s = useMasterClientsSummary();
  const d = s.data;
  return (
    <div className="mb-6 grid gap-4">
      <div className="fox-tiles grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Total users" value={String(d?.total ?? 0)} loading={s.isLoading} icon={<Users />} hint="Clients you added" />
        <StatCard label="This month" value={String(d?.thisMonth ?? 0)} loading={s.isLoading} icon={<CalendarDays />} hint="Joined this month" />
        <StatCard label="Added today" value={String(d?.addedToday ?? 0)} loading={s.isLoading} icon={<UserPlus />} />
      </div>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Quick links</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link href="/master/clients">Clients</Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/master">
              <Layers /> Strategies
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link href="/master/history">Trade history</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
