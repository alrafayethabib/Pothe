import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Pencil, RefreshCw, ClipboardList } from 'lucide-react';
import type { CheckerEntry } from '@pothe/mock-data';
import { CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingList,
  StatusBadge,
  cn,
} from '../components/UI';

type Filter = 'all' | 'saved' | 'corrected' | 'voided' | 'pending_sync';

const statusTone = {
  saved: 'success',
  corrected: 'info',
  voided: 'neutral',
  pending_sync: 'warning',
} as const;

const statusLabel = {
  saved: 'Saved',
  corrected: 'Corrected',
  voided: 'Voided',
  pending_sync: 'Pending sync',
} as const;

export const C07_EntryHistoryScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user, currentShift } = useChecker();
  const [filter, setFilter] = useState<Filter>('all');
  const [entries, setEntries] = useState<CheckerEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadEntries = useCallback(() => {
    if (!user) {
      setState('ready');
      return;
    }
    let active = true;
    setState('loading');
    CheckerApiService.getEntries()
      .then((list) => {
        if (!active) return;
        setEntries(list);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => loadEntries(), [loadEntries]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      saved: entries.filter((e) => e.status === 'saved').length,
      corrected: entries.filter((e) => e.status === 'corrected').length,
      voided: entries.filter((e) => e.status === 'voided').length,
      pending_sync: entries.filter((e) => e.status === 'pending_sync').length,
    }),
    [entries]
  );

  const filtered = filter === 'all' ? entries : entries.filter((e) => e.status === filter);

  const filters: Array<{ id: Filter; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'saved', label: 'Saved' },
    { id: 'corrected', label: 'Corrected' },
    { id: 'voided', label: 'Voided' },
    { id: 'pending_sync', label: 'Pending' },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight">
              My entries <span className="font-bengali text-sm font-bold text-emerald-100">/ আমার এন্ট্রি</span>
            </h1>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-emerald-100">
              {currentShift.checkpointName}
            </p>
          </div>
          <button
            type="button"
            onClick={loadEntries}
            aria-label="Refresh entries"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="-mx-1 mt-3 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 no-scrollbar" role="tablist">
          {filters.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition-colors',
                  active
                    ? 'bg-white text-pothe shadow-2xs'
                    : 'bg-black/20 text-emerald-100 hover:bg-black/30'
                )}
              >
                {f.label} ({counts[f.id]})
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card grid grid-cols-4 divide-x divide-slate-100 p-3 text-center">
          {[
            { label: 'Total', value: entries.length, tone: 'text-slate-900' },
            { label: 'Saved', value: counts.saved, tone: 'text-status-green' },
            { label: 'Corrected', value: counts.corrected, tone: 'text-status-info' },
            { label: 'Pending', value: counts.pending_sync, tone: 'text-status-amber' },
          ].map((m) => (
            <div key={m.label}>
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">{m.label}</span>
              <span className={cn('text-lg font-extrabold', m.tone)}>{m.value}</span>
            </div>
          ))}
        </div>

        {state === 'loading' && <LoadingList count={3} label="Loading your entries…" />}

        {state === 'error' && (
          <ErrorState
            title="Could not load entries"
            description="Your entry history is unavailable right now. Check your connection and retry."
            onRetry={loadEntries}
          />
        )}

        {state === 'ready' && filtered.length === 0 && (
          <EmptyState
            icon={ClipboardList}
            title={filter === 'all' ? 'No entries yet' : `No ${statusLabel[filter as Exclude<Filter, 'all'>].toLowerCase()} entries`}
            description={
              filter === 'all'
                ? 'Counts you submit during this shift will appear here.'
                : 'Nothing matches this filter right now.'
            }
            action={
              filter !== 'all' ? (
                <Button variant="outline" size="sm" onClick={() => setFilter('all')}>
                  View all
                </Button>
              ) : (
                <Button size="sm" onClick={() => navigate('/select-bus')}>
                  Start an entry
                </Button>
              )
            }
          />
        )}

        {state === 'ready' && filtered.length > 0 && (
          <div className="space-y-3">
            {filtered.map((entry) => {
              const isVoided = entry.status === 'voided';
              const canEdit = entry.status === 'saved' && !entry.isLocked;

              return (
                <article
                  key={entry.id}
                  className={cn(
                    'surface-card p-4',
                    entry.status === 'pending_sync' && 'border-l-4 border-l-status-amber'
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={cn(
                            'text-sm font-extrabold',
                            isVoided ? 'text-slate-400 line-through' : 'text-slate-900'
                          )}
                        >
                          {entry.licensePlate}
                        </h2>
                        <StatusBadge tone={statusTone[entry.status]}>{statusLabel[entry.status]}</StatusBadge>
                        {entry.anomaly && <StatusBadge tone="warning">Anomaly</StatusBadge>}
                      </div>

                      <p
                        className={cn(
                          'mt-1 text-xs font-semibold',
                          isVoided ? 'text-slate-400 line-through' : 'text-slate-700'
                        )}
                      >
                        {entry.sittingCount} sitting · {entry.standingCount} standing
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        {entry.timestamp} · {entry.checkpointName}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => navigate('/correct-entry', { state: { entry } })}
                          className="inline-flex items-center gap-1 rounded-lg border border-status-warningBorder bg-status-warningLight px-2.5 py-1.5 text-[11px] font-bold text-status-warningDark transition-colors hover:bg-amber-100"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          Edit
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {entry.status === 'pending_sync' ? 'Queued' : 'Locked'}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <CheckerBottomNav />
    </div>
  );
};
