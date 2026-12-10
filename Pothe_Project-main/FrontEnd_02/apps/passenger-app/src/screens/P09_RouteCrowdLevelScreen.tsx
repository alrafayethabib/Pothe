import React, { useEffect, useState, useCallback } from 'react';
import { Info, Route as RouteIcon, RefreshCw } from 'lucide-react';
import type { Checkpoint, Route } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingList,
  StatusBadge,
  cn,
} from '../components/UI';

interface StopCrowdData {
  id: string;
  name: string;
  nameBn: string;
  sitting: number | null;
  standing: number | null;
  timeAgo: string;
  level: 'low' | 'medium' | 'high' | null;
}

const levelDot: Record<'low' | 'medium' | 'high', string> = {
  low: 'bg-status-green',
  medium: 'bg-status-amber',
  high: 'bg-status-red',
};

const levelTone = {
  low: 'success',
  medium: 'warning',
  high: 'danger',
} as const;

export const P09_RouteCrowdLevelScreen: React.FC = () => {
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState('route-7');
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [routesError, setRoutesError] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;
    BusApiService.getRoutes({ activeOnly: true })
      .then((list) => {
        if (!active) return;
        setRoutes(list);
        setRoutesError(false);
        if (list.length > 0 && !list.some((r) => r.id === selectedRouteId)) {
          setSelectedRouteId(list[0].id);
        }
      })
      .catch(() => {
        if (active) setRoutesError(true);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadCheckpoints = useCallback(() => {
    let active = true;
    setState('loading');
    BusApiService.getRouteCheckpoints(selectedRouteId)
      .then((cps) => {
        if (!active) return;
        setCheckpoints(cps);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [selectedRouteId]);

  useEffect(() => loadCheckpoints(), [loadCheckpoints]);

  const ordered = direction === 'up' ? checkpoints : [...checkpoints].reverse();
  const stops: StopCrowdData[] = ordered.map((cp) => ({
    id: cp.id,
    name: cp.name,
    nameBn: cp.nameBn,
    sitting: cp.currentSitting ?? null,
    standing: cp.currentStanding ?? null,
    timeAgo: cp.lastUpdatedAgo || 'No recent update',
    level: cp.crowdLevel ?? null,
  }));

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <h1 className="text-center text-base font-extrabold tracking-tight">
          Route crowd level <span className="font-bengali text-sm font-bold text-emerald-100">/ রুটের ভিড়</span>
        </h1>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div>
          <label htmlFor="route-select" className="field-label">
            Route
          </label>
          <select
            id="route-select"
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
          {routesError && (
            <p className="mt-1 text-[11px] font-semibold text-status-red">
              Could not refresh the route list — showing the current route.
            </p>
          )}
        </div>

        <div className="flex items-center rounded-full bg-slate-200/90 p-1" role="tablist" aria-label="Direction">
          {(['up', 'down'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              role="tab"
              aria-selected={direction === dir}
              onClick={() => setDirection(dir)}
              className={cn(
                'flex-1 rounded-full py-2 text-xs font-extrabold capitalize transition-colors',
                direction === dir ? 'bg-pothe text-white shadow-2xs' : 'text-slate-700 hover:text-slate-900'
              )}
            >
              {dir}
              <span className="ml-1 font-bengali">/ {dir === 'up' ? 'আপ' : 'ডাউন'}</span>
            </button>
          ))}
        </div>

        {state === 'loading' && <LoadingList count={3} label="Loading checkpoint crowd data…" />}

        {state === 'error' && (
          <ErrorState
            title="Crowd data unavailable"
            description="We couldn't load checkpoint counts for this route. Please try again."
            onRetry={loadCheckpoints}
          />
        )}

        {state === 'ready' && stops.length === 0 && (
          <EmptyState
            icon={RouteIcon}
            title="No checkpoints for this route"
            description="This route has no checkpoints configured yet, so crowd levels can't be shown."
          />
        )}

        {state === 'ready' && stops.length > 0 && (
          <>
            <div className="surface-card relative p-5">
              <div className="absolute bottom-7 left-[33px] top-7 w-0.5 bg-slate-200" aria-hidden="true" />
              <ol className="relative space-y-5">
                {stops.map((stop) => (
                  <li key={stop.id} className="flex items-start gap-4">
                    <div className="relative z-10 mt-1">
                      <div
                        className={cn(
                          'h-3.5 w-3.5 rounded-full ring-4 ring-white',
                          stop.level ? levelDot[stop.level] : 'bg-slate-300'
                        )}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {stop.name}
                            {stop.nameBn && (
                              <span className="ml-1 font-bengali text-xs font-medium text-slate-500">
                                {stop.nameBn}
                              </span>
                            )}
                          </h3>
                          <p className="mt-0.5 text-xs font-semibold text-slate-600">
                            {stop.sitting === null && stop.standing === null
                              ? 'No count recorded'
                              : `Sitting ${stop.sitting ?? '—'} · Standing ${stop.standing ?? '—'}`}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          {stop.level ? (
                            <StatusBadge tone={levelTone[stop.level]}>{stop.level}</StatusBadge>
                          ) : (
                            <StatusBadge tone="neutral">No data</StatusBadge>
                          )}
                          <p className="mt-1 text-[10px] font-medium text-slate-500">{stop.timeAgo}</p>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="surface-card p-3">
              <div className="flex flex-wrap items-center justify-around gap-2 text-[11px] font-bold text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-green" /> Low
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-amber" /> Medium
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-status-red" /> High
                </span>
                <button
                  type="button"
                  onClick={loadCheckpoints}
                  className="inline-flex items-center gap-1 font-bold text-pothe hover:underline"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" /> Refresh
                </button>
              </div>
            </div>

            <InlineAlert tone="info">
              <span className="inline-flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Crowd level is based on passenger counts taken by checkers at each checkpoint.
                  <span className="mt-0.5 block font-bengali">
                    চেকপয়েন্টে গণনাকৃত যাত্রীর সংখ্যা অনুযায়ী ভিড়ের তথ্য।
                  </span>
                </span>
              </span>
            </InlineAlert>
          </>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};
