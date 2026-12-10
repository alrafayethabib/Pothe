import React, { useState, useCallback, useEffect } from 'react';
import { CloudOff, RefreshCw, CheckCircle, AlertTriangle, Inbox } from 'lucide-react';
import { CheckerApiService, type QueuedCountPayload } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, EmptyState, InlineAlert, StatusBadge, cn } from '../components/UI';

interface FailedEntry {
  clientEntryId: string;
  error: string;
}

export const C09_OfflineQueueSyncScreen: React.FC = () => {
  const { setIsOnline, refreshCounts, isOnline } = useChecker();
  const [queued, setQueued] = useState<QueuedCountPayload[]>([]);
  const [failed, setFailed] = useState<FailedEntry[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const reload = useCallback(() => {
    setQueued(CheckerApiService.getOfflineQueue());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleSync = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setFailed([]);
    try {
      const res = await CheckerApiService.syncOfflineQueue();
      setFailed(res.failed);
      setQueued(CheckerApiService.getOfflineQueue());
      setIsOnline(true);
      setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      await refreshCounts();
      if (res.failed.length > 0) {
        setErrorMsg(
          `${res.failed.length} entr${res.failed.length === 1 ? 'y' : 'ies'} could not be synced and remain queued.`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sync failed. Check your network connection.');
    } finally {
      setSyncing(false);
    }
  };

  const failedById = new Map(failed.map((f) => [f.clientEntryId, f.error]));

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header
        className={cn(
          'px-5 pb-5 pt-[max(16px,env(safe-area-inset-top))] shadow-sm',
          isOnline ? 'bg-pothe text-white' : 'bg-status-amber text-slate-950'
        )}
      >
        <div className="flex items-start gap-3">
          {isOnline ? (
            <RefreshCw className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
          ) : (
            <CloudOff className="mt-0.5 h-8 w-8 shrink-0" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold leading-tight tracking-tight">
              {isOnline ? 'Offline queue' : 'You are offline'}
              <span className={cn('font-bengali text-sm font-bold', isOnline ? 'text-emerald-100' : 'text-slate-800')}>
                {' '}/ সিঙ্ক
              </span>
            </h1>
            <p className={cn('mt-1 text-xs font-medium leading-snug', isOnline ? 'text-emerald-100' : 'text-slate-800')}>
              {isOnline
                ? 'Unsent counts are stored on this device until the server accepts them.'
                : 'Entries are saved locally and will be submitted with their original timestamps when signal returns.'}
            </p>
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card p-6 text-center">
          <span className="block text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Local storage queue
          </span>
          <div className="mt-1 text-4xl font-extrabold text-status-amber">{queued.length}</div>
          <span className="mt-0.5 block text-xs font-semibold text-slate-500">
            {queued.length === 0 ? 'No entries waiting' : `entr${queued.length === 1 ? 'y' : 'ies'} waiting to sync`}
          </span>
        </div>

        <div>
          <Button
            size="lg"
            fullWidth
            loading={syncing}
            disabled={queued.length === 0}
            leftIcon={RefreshCw}
            onClick={handleSync}
          >
            {syncing
              ? 'Syncing entries…'
              : queued.length === 0
                ? 'All entries synced'
                : `Sync ${queued.length} entr${queued.length === 1 ? 'y' : 'ies'} now`}
          </Button>
          <p className="mt-2 text-center text-[11px] font-medium text-slate-500">
            {lastSyncedAt ? `Last synced at ${lastSyncedAt}` : 'Not synced in this session'}
          </p>
        </div>

        {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

        <div>
          <h2 className="mb-2 px-1 text-xs font-extrabold text-slate-800">
            Queued records <span className="font-bengali font-semibold text-slate-500">/ পেন্ডিং রেকর্ড</span>
          </h2>

          {queued.length === 0 ? (
            <EmptyState
              icon={CheckCircle}
              title="Local queue is clear"
              description="Every recorded count has been accepted by the server."
            />
          ) : (
            <div className="space-y-2.5">
              {queued.map((item) => {
                const failure = failedById.get(item.clientEntryId);
                return (
                  <div
                    key={item.clientEntryId}
                    className={cn(
                      'surface-card flex items-center justify-between gap-3 p-4',
                      failure ? 'border-status-dangerBorder' : 'border-status-warningBorder'
                    )}
                  >
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-extrabold text-slate-900">
                        {item.licensePlate} · {item.company}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-slate-600">
                        {item.sitting} sitting · {item.standing} standing
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                        Recorded {item.timestamp}
                      </p>
                      {failure && (
                        <p className="mt-1.5 flex items-start gap-1 text-[11px] font-semibold text-status-red">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{failure}</span>
                        </p>
                      )}
                    </div>
                    <StatusBadge tone={failure ? 'danger' : 'warning'}>
                      {failure ? 'Failed' : 'Waiting'}
                    </StatusBadge>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {queued.length > 0 && (
          <InlineAlert tone="info">
            Failed entries stay on this device. Nothing is deleted until the server accepts it.
          </InlineAlert>
        )}
      </div>

      <CheckerBottomNav />
    </div>
  );
};
