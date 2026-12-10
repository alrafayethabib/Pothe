import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, CheckCircle2, Armchair, PersonStanding, Inbox } from 'lucide-react';
import type { CheckerEntry, Route } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import {
  EmptyState,
  ErrorState,
  LoadingList,
  StatusBadge,
  cn,
} from '../components/UI';

export const P10_CheckerCountsFeedScreen: React.FC = () => {
  const navigate = useNavigate();
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('route-7');
  const [entries, setEntries] = useState<CheckerEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setState('loading');
      try {
        const feed = await BusApiService.getCheckerFeed(selectedRouteId);
        setEntries(feed);
        setState('ready');
      } catch {
        setState('error');
      } finally {
        setRefreshing(false);
      }
    },
    [selectedRouteId]
  );

  useEffect(() => {
    BusApiService.getRoutes({ activeOnly: true })
      .then((list) => setRoutes(list))
      .catch(() => {
        // route list is optional; keep default option
      });
  }, []);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  const handleReportInaccurate = (busLicense: string) => {
    navigate('/submit-complaint', {
      state: {
        against: 'checker',
        category: 'Inaccurate Count',
        busLicense,
      },
    });
  };

  const visibleEntries = entries.filter((e) => e.status !== 'voided' && e.status !== 'pending_sync');

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))] shadow-2xs backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">
            Checker counts <span className="font-bengali text-sm font-bold text-slate-500">/ চেকারের গণনা</span>
          </h1>
          <button
            type="button"
            onClick={() => loadFeed(true)}
            disabled={refreshing}
            aria-label="Refresh feed"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3">
          <label htmlFor="feed-route" className="field-label">
            Route
          </label>
          <select
            id="feed-route"
            value={selectedRouteId}
            onChange={(e) => setSelectedRouteId(e.target.value)}
            className="field-input font-bold"
          >
            {routes.length === 0 ? (
              <option value="route-7">Route 7: Mirpur 12 to Motijheel</option>
            ) : (
              routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))
            )}
          </select>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        {state === 'loading' && <LoadingList count={3} label="Loading checker counts…" />}

        {state === 'error' && (
          <ErrorState
            title="Could not load counts"
            description="We couldn't reach the counts feed for this route. Please retry."
            onRetry={() => loadFeed()}
          />
        )}

        {state === 'ready' && visibleEntries.length === 0 && (
          <EmptyState
            icon={Inbox}
            title="No counts yet"
            description="Checkers haven't recorded any passenger counts for this route yet. New counts will appear here."
            action={
              <button
                type="button"
                onClick={() => loadFeed(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-pothe"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Refresh
              </button>
            }
          />
        )}

        {state === 'ready' &&
          visibleEntries.map((entry) => {
            const total = entry.sittingCount + entry.standingCount;
            const isHigh = total > 40;
            const isLow = entry.standingCount === 0;
            return (
              <article key={entry.id} className="surface-card space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-extrabold text-slate-900">{entry.checkpointName}</h2>
                    <p className="mt-0.5 truncate text-xs font-semibold text-slate-600">
                      {entry.company} · {entry.licensePlate}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold text-slate-500">{entry.timestamp}</span>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-full border border-status-infoBorder bg-status-infoLight px-2.5 py-0.5 text-[11px] font-bold text-status-info">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Verified by checker
                    <span className="ml-1 font-bengali font-semibold">/ চেকার যাচাইকৃত</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="rounded-xl bg-white p-2 text-slate-700 shadow-2xs">
                      <Armchair className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-500">Sitting</span>
                      <span className="text-xl font-extrabold text-slate-900">{entry.sittingCount}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div className="rounded-xl bg-white p-2 text-slate-700 shadow-2xs">
                      <PersonStanding className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-slate-500">Standing</span>
                      <span className="text-xl font-extrabold text-slate-900">{entry.standingCount}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone={isHigh ? 'danger' : isLow ? 'success' : 'warning'}>
                    {isHigh ? 'High crowd' : isLow ? 'Low crowd' : 'Moderate crowd'}
                  </StatusBadge>
                  <span className="text-[11px] font-semibold text-slate-500">{total} counted</span>
                </div>

                <div className="border-t border-slate-100 pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => handleReportInaccurate(entry.licensePlate)}
                    className="text-xs font-bold text-slate-600 transition-colors hover:text-status-red"
                  >
                    Report inaccurate count
                    <span className="ml-1 font-bengali font-semibold text-slate-400">/ ভুল গণনা রিপোর্ট</span>
                  </button>
                </div>
              </article>
            );
          })}
      </div>

      <BottomNavBar />
    </div>
  );
};
