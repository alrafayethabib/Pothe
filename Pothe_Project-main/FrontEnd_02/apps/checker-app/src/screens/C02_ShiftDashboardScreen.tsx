import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MapPin, Wifi, WifiOff, CloudUpload, ClipboardList, ArrowRight } from 'lucide-react';
import type { CheckerEntry } from '@pothe/mock-data';
import { CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, ErrorState, LoadingList, ProgressBar, StatusBadge, cn } from '../components/UI';

export const C02_ShiftDashboardScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user, isOnline, isInsideGeofence, pendingSyncCount, currentShift } = useChecker();
  const [entries, setEntries] = useState<CheckerEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadEntries = React.useCallback(() => {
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

  const recentLogs = entries.slice(0, 3);
  const staffBadge = ((user as { loginId?: string } | null)?.loginId || 'CHK-8801').toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-5 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Checker duty <span className="font-bengali">/ চেকার ডিউটি</span>
            </span>
            <h1 className="mt-0.5 truncate text-xl font-extrabold tracking-tight">
              {user?.name || 'Checker'}
            </h1>
          </div>
          <span className="shrink-0 rounded-full border border-white/25 bg-black/20 px-3 py-1 text-[11px] font-bold">
            #{staffBadge}
          </span>
        </div>

        <div className="mt-4 space-y-3 rounded-2xl border border-white/20 bg-black/20 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="block text-[10px] font-semibold text-emerald-200">
                Checkpoint <span className="font-bengali">/ চেকপয়েন্ট</span>
              </span>
              <p className="mt-0.5 truncate text-sm font-extrabold">{currentShift.checkpointName}</p>
            </div>
            <div className="shrink-0 text-right">
              <span className="block text-[10px] font-semibold text-emerald-200">
                Route <span className="font-bengali">/ রুট</span>
              </span>
              <p className="mt-0.5 truncate text-xs font-bold">{currentShift.route}</p>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex justify-between text-[11px] font-semibold text-emerald-100">
              <span>Shift {currentShift.shiftHours}</span>
              <span>{currentShift.progressPercent}% complete</span>
            </div>
            <ProgressBar value={currentShift.progressPercent} tone="success" label="Shift progress" className="bg-emerald-900" />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-white/15 bg-black/20 p-2.5 text-center">
            <MapPin className="mx-auto h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
            <span className="mt-1 block text-[10px] font-semibold text-emerald-200">Location</span>
            <span className={cn('mt-0.5 block text-[11px] font-bold', isInsideGeofence ? 'text-emerald-100' : 'text-amber-200')}>
              {isInsideGeofence ? 'Inside' : 'Outside'}
            </span>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/20 p-2.5 text-center">
            {isOnline ? (
              <Wifi className="mx-auto h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
            ) : (
              <WifiOff className="mx-auto h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
            )}
            <span className="mt-1 block text-[10px] font-semibold text-emerald-200">Network</span>
            <span className={cn('mt-0.5 block text-[11px] font-bold', isOnline ? 'text-emerald-100' : 'text-amber-200')}>
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/sync')}
            className="rounded-xl border border-white/15 bg-black/20 p-2.5 text-center transition-colors hover:bg-black/30"
          >
            <CloudUpload className="mx-auto h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
            <span className="mt-1 block text-[10px] font-semibold text-emerald-200">Pending</span>
            <span className="mt-0.5 block text-[11px] font-bold text-white">{pendingSyncCount}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="surface-card p-4 text-center">
            <span className="text-[11px] font-semibold text-slate-500">Logged entries</span>
            <span className="mt-1 block text-3xl font-extrabold text-pothe">{entries.length}</span>
            <span className="text-[10px] font-medium text-slate-400 font-bengali">মোট এন্ট্রি</span>
          </div>

          <div className="surface-card p-4 text-center">
            <span className="text-[11px] font-semibold text-slate-500">Last entry</span>
            <span className="mt-2 block text-sm font-extrabold text-slate-900">
              {recentLogs[0]?.timestamp || '—'}
            </span>
            <span className="text-[10px] font-medium text-slate-400 font-bengali">সর্বশেষ এন্ট্রি</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/select-bus')}
          className="flex w-full items-center gap-4 rounded-2xl bg-pothe px-4 py-4 text-left text-white shadow-card transition-colors hover:bg-pothe-dark active:bg-pothe-dark"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-pothe shadow-xs">
            <Plus className="h-6 w-6 stroke-[3]" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-extrabold leading-tight tracking-tight">New bus entry</span>
            <span className="block font-bengali text-xs font-semibold text-emerald-100">
              নতুন বাস এন্ট্রি ও যাত্রী গণনা
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-emerald-100" aria-hidden="true" />
        </button>

        <section aria-label="Recent entries">
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold text-slate-800">
              Recent entries <span className="font-bengali font-semibold text-slate-500">/ সাম্প্রতিক</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="text-xs font-bold text-pothe hover:underline"
            >
              View history
            </button>
          </div>

          {state === 'loading' && <LoadingList count={2} label="Loading your entries…" />}

          {state === 'error' && (
            <ErrorState
              title="Could not load entries"
              description="Your logged entries couldn't be loaded. Check your connection and retry."
              onRetry={loadEntries}
            />
          )}

          {state === 'ready' && recentLogs.length === 0 && (
            <div className="surface-card flex flex-col items-center px-4 py-8 text-center">
              <ClipboardList className="h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-2 text-xs font-bold text-slate-700">No entries yet</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                Start your first bus count for this shift.
              </p>
            </div>
          )}

          {state === 'ready' && recentLogs.length > 0 && (
            <div className="space-y-2.5">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="surface-card flex items-center justify-between gap-3 p-3.5"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-xs font-bold text-slate-900">
                      {log.licensePlate} · {log.company}
                    </h3>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                      {log.timestamp} · {currentShift.checkpointName}
                    </p>
                  </div>
                  <StatusBadge tone="neutral">
                    S {log.sittingCount} · St {log.standingCount}
                  </StatusBadge>
                </div>
              ))}
            </div>
          )}
        </section>

        {!isOnline && (
          <div className="rounded-xl border border-status-warningBorder bg-status-warningLight p-3 text-xs font-semibold text-status-warningDark">
            You are offline. New counts will be queued and synced when the connection returns.
          </div>
        )}

        <Button variant="outline" fullWidth onClick={() => navigate('/sync')}>
          {pendingSyncCount > 0 ? `Review ${pendingSyncCount} queued entr${pendingSyncCount === 1 ? 'y' : 'ies'}` : 'Offline queue is empty'}
        </Button>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
