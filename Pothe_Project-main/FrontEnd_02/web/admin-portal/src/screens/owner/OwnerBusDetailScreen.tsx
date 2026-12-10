import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Bus, ArrowLeft, MapPin, Clock, RefreshCw, FileText } from 'lucide-react';
import type { Bus as BusType, CheckerEntry, Route } from '@pothe/mock-data';
import { AnalyticsApiService } from '@pothe/api-client';
import { EmptyState, ErrorState, ProgressBar, Skeleton, StatusBadge, cn } from '../../components/UI';

interface EstimatedPosition {
  lastSeenCheckpoint: string;
  lastSeenTimeAgo: string;
  sittingCount: number;
  standingCount: number;
  crowdStatus: 'low' | 'medium' | 'high';
}

export const OwnerBusDetailScreen: React.FC = () => {
  const { busId } = useParams<{ busId: string }>();
  const targetBusId = busId || 'bus-thikana-2345';

  const [bus, setBus] = useState<BusType | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [estimate, setEstimate] = useState<EstimatedPosition | null>(null);
  const [entries, setEntries] = useState<CheckerEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadBus = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getOwnerBusDetail(targetBusId)
      .then((res) => {
        if (!active) return;
        setBus(res.bus);
        setRoute(res.route);
        setEstimate(res.estimatedPosition);
        setEntries(res.entries);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [targetBusId]);

  useEffect(() => loadBus(), [loadBus]);

  const sitCount = estimate?.sittingCount ?? 0;
  const standCount = estimate?.standingCount ?? 0;
  const sitCap = bus?.seatingCapacity ?? 0;
  const standCap = bus?.standingCapacity ?? 0;
  const totalCapacity = bus?.totalCapacity ?? sitCap + standCap;
  const sittingPercentage = sitCap > 0 ? Math.round((sitCount / sitCap) * 100) : 0;
  const standingPercentage = standCap > 0 ? Math.round((standCount / standCap) * 100) : 0;

  if (state === 'error') {
    return (
      <div className="space-y-6">
        <Link
          to="/owner/fleet"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 transition-colors hover:text-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to fleet overview</span>
        </Link>
        <ErrorState
          title="Could not load bus telemetry"
          description="This vehicle's checkpoint history is unavailable. Check the backend connection and retry."
          onRetry={loadBus}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/owner/fleet"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 transition-colors hover:text-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to fleet overview</span>
        </Link>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pothe text-white">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-extrabold tracking-tight text-neutral-900 sm:text-2xl">
                  {bus?.licensePlate || (state === 'loading' ? 'Loading vehicle…' : targetBusId)}
                </h1>
                {bus && (
                  <StatusBadge tone={bus.status === 'active' ? 'success' : 'neutral'}>
                    {bus.status === 'active' ? 'Active in transit' : bus.status}
                  </StatusBadge>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-neutral-500">
                {bus?.company || 'Operator'} • {route?.name || bus?.routeId || 'Route unavailable'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700">
              Driver: <strong className="font-bold text-neutral-900">{bus?.driverName || 'Unassigned'}</strong>
            </span>
            <button
              type="button"
              onClick={loadBus}
              aria-label="Refresh bus telemetry"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-neutral-300 bg-white text-neutral-600 shadow-2xs transition-colors hover:bg-neutral-50"
            >
              <RefreshCw className={cn('h-4 w-4', state === 'loading' && 'animate-spin')} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="surface-card p-5 sm:p-6" aria-label="Sitting capacity">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Sitting capacity
              </p>
              {state === 'loading' ? (
                <Skeleton className="mt-2 h-8 w-32" />
              ) : (
                <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-neutral-900">
                  {sitCount}{' '}
                  <span className="text-base font-medium text-neutral-400">/ {sitCap} seats</span>
                </h2>
              )}
            </div>
            <StatusBadge tone={sittingPercentage >= 95 ? 'danger' : 'success'}>
              {sittingPercentage}% filled
            </StatusBadge>
          </div>

          <ProgressBar
            value={sittingPercentage}
            tone={sittingPercentage >= 95 ? 'danger' : 'brand'}
            className="mt-4"
            label="Sitting capacity utilisation"
          />
          <p className="mt-2 text-[11px] font-medium text-neutral-500">
            {estimate
              ? `Last verified at ${estimate.lastSeenCheckpoint} (${estimate.lastSeenTimeAgo}).`
              : 'Awaiting the next checkpoint scan.'}
          </p>
        </section>

        <section className="surface-card p-5 sm:p-6" aria-label="Standing load">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Standing load
              </p>
              {state === 'loading' ? (
                <Skeleton className="mt-2 h-8 w-32" />
              ) : (
                <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-neutral-900">
                  {standCount}{' '}
                  <span className="text-base font-medium text-neutral-400">
                    / {standCap} standing
                  </span>
                </h2>
              )}
            </div>
            <StatusBadge tone={standingPercentage >= 80 ? 'warning' : 'neutral'}>
              {standingPercentage}% density
            </StatusBadge>
          </div>

          <ProgressBar
            value={standingPercentage}
            tone={standingPercentage >= 80 ? 'warning' : 'success'}
            className="mt-4"
            label="Standing capacity utilisation"
          />
          <p className="mt-2 text-[11px] font-medium text-neutral-500">
            {standCap > 0
              ? `Registered standing capacity: ${standCap} passengers.`
              : 'Standing capacity is not configured for this vehicle.'}
          </p>
        </section>
      </div>

      <section className="surface-card overflow-hidden" aria-label="Checkpoint verification log">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900">Checkpoint verification log</h2>
            <p className="mt-0.5 text-xs font-medium text-neutral-500">
              Official records submitted by checkers during revenue trips
            </p>
          </div>
          <StatusBadge tone="brand">{entries.length} records</StatusBadge>
        </div>

        {state === 'loading' ? (
          <div className="space-y-3 p-4" aria-busy="true">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : entries.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={FileText}
              title="No checkpoint records yet"
              description="Counts recorded for this vehicle will appear here after checkers submit them."
              className="border-0 shadow-none"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="table-header border-b border-neutral-200">
                  <th scope="col" className="px-4 py-3">Checkpoint</th>
                  <th scope="col" className="px-4 py-3">Recorded</th>
                  <th scope="col" className="px-4 py-3">Sitting / standing</th>
                  <th scope="col" className="px-4 py-3">Capacity utilisation</th>
                  <th scope="col" className="px-4 py-3">Audit state</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {entries.map((entry) => {
                  const total = entry.sittingCount + entry.standingCount;
                  const utilisation =
                    totalCapacity > 0 ? Math.round((total / totalCapacity) * 100) : 0;

                  return (
                    <tr key={entry.id} className="transition-colors hover:bg-neutral-50/70">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2 font-bold text-neutral-900">
                          <MapPin className="h-3.5 w-3.5 text-pothe-700" aria-hidden="true" />
                          <span>{entry.checkpointName}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-neutral-600">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                          <span>{entry.timestamp}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-bold text-neutral-900">
                        <span className="text-pothe-700">{entry.sittingCount} sit</span>
                        <span className="mx-1.5 text-neutral-300">/</span>
                        <span className="text-neutral-700">{entry.standingCount} standing</span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex w-36 items-center gap-2">
                          <ProgressBar
                            value={utilisation}
                            tone={utilisation > 90 ? 'danger' : utilisation > 75 ? 'warning' : 'success'}
                            className="flex-1"
                            label={`${entry.checkpointName} utilisation`}
                          />
                          <span className="w-9 text-right font-semibold text-neutral-800">
                            {utilisation}%
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <StatusBadge
                          tone={
                            entry.status === 'saved'
                              ? 'success'
                              : entry.status === 'corrected'
                                ? 'warning'
                                : entry.status === 'voided'
                                  ? 'danger'
                                  : 'neutral'
                          }
                        >
                          {entry.status}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
