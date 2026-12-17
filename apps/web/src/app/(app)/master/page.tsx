'use client';

import { Plus } from 'lucide-react';
import { useState } from 'react';
import type { StrategyView } from '@ctp/types';
import { FollowersCard, PaperModeNotice, StrategiesCard, StrategyDialog } from '@/components/master-desk';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { useMe } from '@/lib/queries';
import { useMasterStrategies } from '@/lib/trading';

export default function MasterStrategiesPage() {
  const strategies = useMasterStrategies();
  const me = useMe();
  const [edit, setEdit] = useState<{ open: boolean; s?: StrategyView | null }>({ open: false });
  const [selected, setSelected] = useState<string | null>(null);
  const list = strategies.data ?? [];
  const sel = list.find((s) => s.id === selected) ?? list[0];
  // A master's sub-admin can't create, exit or delete strategies (the master does that).
  const sub = !!(me.data as { isSubAdmin?: boolean } | undefined)?.isSubAdmin;

  return (
    <>
      <PageHeader
        title="Strategies"
        description={sub ? 'Strategies you can see, and which of your clients get which strategy.' : 'Create strategies and decide which client gets which strategy.'}
        actions={
          sub ? null : (
            <Button onClick={() => setEdit({ open: true, s: null })}>
              <Plus /> New strategy
            </Button>
          )
        }
      />
      {sub ? null : <PaperModeNotice />}
      <div className="grid gap-4">
        <StrategiesCard list={list} loading={strategies.isLoading} selectedId={sel?.id} onSelect={setSelected} onEdit={(s) => setEdit({ open: true, s })} canManage={!sub} />
        {sel ? <FollowersCard strategy={sel} canManage={!sub} /> : null}
      </div>
      {sub ? null : <StrategyDialog open={edit.open} strategy={edit.s} onOpenChange={(o) => setEdit((p) => ({ ...p, open: o }))} />}
    </>
  );
}
