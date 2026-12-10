import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Map, RefreshCw, AlertTriangle, Bus as BusIcon, Radio } from 'lucide-react';
import type { EstimatedBus } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import {
  Button,
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingList,
  ProgressBar,
  StatusBadge,
  cn,
} from '../components/UI';

export const P07_BusesBehindMeScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const navState =
    (location.state as { routeId?: string; origin?: string; destination?: string } | null) || {};
  const routeId = navState.routeId || 'route-7';
  const origin = navState.origin || 'Mirpur 10';
  const destination = navState.destination || 'Motijheel';

  const [mostLikelyBuses, setMostLikelyBuses] = useState<EstimatedBus[]>([]);
  const [lessLikelyBuses, setLessLikelyBuses] = useState<EstimatedBus[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdatedSec, setLastUpdatedSec] = useState(0);
  const lastUpdatedAt = useRef<number>(Date.now());

  const loadBuses = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setState('loading');
    try {
      const res = await BusApiService.getBusesBehindPassenger({
        routeId,
        checkpointId: routeId === 'route-7' ? 'cp-kazipara' : 'cp-bik-khamarbari',
        direction: 'up',
      });
      setMostLikelyBuses(res.mostLikely);
      setLessLikelyBuses(res.lessLikely);
      setState('ready');
      lastUpdatedAt.current = Date.now();
      setLastUpdatedSec(0);
    } catch {
      setState('error');
    } finally {
      setRefreshing(false);
    }
  }, [routeId]);

  useEffect(() => {
    loadBuses();
  }, [loadBuses]);

  // Live freshness counter
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLastUpdatedSec(Math.floor((Date.now() - lastUpdatedAt.current) / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleBusClick = (busId: string) => {
    navigate('/bus-detail', { state: { busId } });
  };

  const totalBuses = mostLikelyBuses.length + lessLikelyBuses.length;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-5 pb-3 pt-[max(14px,env(safe-area-inset-top))] shadow-2xs backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900">
                Buses behind me
              </h1>
              <p className="truncate text-[11px] font-semibold text-slate-500">
                {origin} → {destination}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/bus-detail')}
            aria-label="Open map view"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200"
          >
            <Map className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            <Radio className={cn('h-3 w-3', state === 'ready' && 'text-pothe')} aria-hidden="true" />
            Dead-reckoning estimate
          </div>
          <button
            type="button"
            onClick={() => loadBuses(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-60"
          >
            <span>{lastUpdatedSec < 5 ? 'Just updated' : `Updated ${lastUpdatedSec}s ago`}</span>
            <RefreshCw className={cn('h-3 w-3', refreshing && 'animate-spin')} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="flex-1 space-y-5 p-4">
        {state === 'loading' && <LoadingList count={2} label="Locating buses behind you…" />}

        {state === 'error' && (
          <ErrorState
            title="Live bus estimates unavailable"
            description="We couldn't reach the tracking service. This is an estimate, not live GPS — please retry."
            onRetry={() => loadBuses()}
          />
        )}

        {state === 'ready' && totalBuses === 0 && (
          <EmptyState
            icon={BusIcon}
            title="No buses detected yet"
            description="No recent checkpoint scans place a bus behind you on this route. Try refreshing in a moment."
            action={
              <Button variant="outline" size="sm" leftIcon={RefreshCw} onClick={() => loadBuses(true)}>
                Refresh
              </Button>
            }
          />
        )}

        {state === 'ready' && totalBuses > 0 && (
          <>
            <InlineAlert tone="info">
              Estimates are based on the last checkpoint scan, not live GPS. Times may shift.
            </InlineAlert>

            {/* Most likely */}
            <section aria-label="Most likely buses">
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  Most likely <span className="font-bengali normal-case text-slate-500">/ সম্ভাব্য</span>
                </h2>
                <span className="text-[11px] font-bold text-slate-500">{mostLikelyBuses.length}</span>
              </div>

              <div className="space-y-3">
                {mostLikelyBuses.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs font-medium text-slate-500">
                    No high-confidence buses right now.
                  </p>
                )}

                {mostLikelyBuses.map((bus) => {
                  const occupancy =
                    bus.sittingCapacity + bus.standingCapacity > 0
                      ? Math.round(
                          ((bus.sittingCount + bus.standingCount) /
                            (bus.sittingCapacity + bus.standingCapacity)) *
                            100
                        )
                      : 0;
                  return (
                    <button
                      key={bus.id}
                      type="button"
                      onClick={() => handleBusClick(bus.id)}
                      className="w-full rounded-2xl border border-pothe-200 bg-white p-4 text-left shadow-card transition-colors hover:border-pothe-300 active:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-extrabold text-slate-900">{bus.licensePlate}</p>
                          <p className="truncate text-xs font-medium text-slate-500">{bus.company}</p>
                        </div>
                        <StatusBadge tone="brand">{bus.confidenceScore}% match</StatusBadge>
                      </div>

                      <div className="mt-2.5 flex items-baseline gap-1.5">
                        <span className="text-2xl font-extrabold tracking-tight text-slate-900">
                          {bus.etaMinutes}
                        </span>
                        <span className="text-xs font-bold text-slate-500">min away</span>
                      </div>

                      <p className="mt-1 text-[11px] font-medium text-slate-500">
                        Last seen at {bus.lastSeenCheckpoint} · {bus.lastSeenTimeAgo}
                      </p>

                      <div className="mt-3">
                        <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                          <span>
                            {bus.sittingCount} sitting · {bus.standingCount} standing
                          </span>
                          <span
                            className={cn(
                              'font-bold',
                              bus.crowdStatus === 'high'
                                ? 'text-status-red'
                                : bus.crowdStatus === 'medium'
                                  ? 'text-status-amber'
                                  : 'text-status-green'
                            )}
                          >
                            {occupancy}% full
                          </span>
                        </div>
                        <ProgressBar
                          value={occupancy}
                          tone={
                            bus.crowdStatus === 'high'
                              ? 'danger'
                              : bus.crowdStatus === 'medium'
                                ? 'warning'
                                : 'success'
                          }
                          label="Bus occupancy"
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Less likely */}
            <section aria-label="Less likely buses">
              <div className="mb-2 flex items-center justify-between px-1">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  Less likely <span className="font-bengali normal-case text-slate-500">/ কম সম্ভাব্য</span>
                </h2>
                <span className="text-[11px] font-bold text-slate-500">{lessLikelyBuses.length}</span>
              </div>

              <div className="space-y-3">
                {lessLikelyBuses.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs font-medium text-slate-500">
                    No low-confidence buses right now.
                  </p>
                )}

                {lessLikelyBuses.map((bus) => (
                  <button
                    key={bus.id}
                    type="button"
                    onClick={() => handleBusClick(bus.id)}
                    className="w-full rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-card transition-colors hover:border-slate-300 active:bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-extrabold text-slate-900">{bus.licensePlate}</p>
                        <p className="truncate text-xs font-medium text-slate-500">{bus.company}</p>
                      </div>
                      <StatusBadge tone="neutral">{bus.confidenceScore}% match</StatusBadge>
                    </div>

                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="text-xl font-extrabold tracking-tight text-slate-900">
                        {bus.etaMinutes}
                      </span>
                      <span className="text-xs font-bold text-slate-500">min away</span>
                    </div>

                    {bus.missingAtLastCheckpoint && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-status-warningDark">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Not seen at the last checkpoint</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};
