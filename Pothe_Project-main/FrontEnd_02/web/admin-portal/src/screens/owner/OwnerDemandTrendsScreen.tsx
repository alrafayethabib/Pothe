import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TrendingUp, Clock, Lightbulb, Gauge, RefreshCw } from 'lucide-react';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import type { DemandMetric } from '@pothe/mock-data';
import { AnalyticsApiService } from '@pothe/api-client';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { EmptyState, ErrorState, Skeleton, cn } from '../../components/UI';

const CHART = {
  brand: '#0F7B4F',
  amber: '#D97706',
  grid: '#F1F5F9',
  axis: '#64748B',
};

function hourNumber(hour: string): number {
  const match = hour.match(/(\d{1,2})/);
  return match ? Number(match[1]) : Number.NaN;
}

function peakWithin(demand: DemandMetric[], from: number, to: number): DemandMetric | null {
  const window = demand.filter((item) => {
    const hour = hourNumber(item.hour);
    return Number.isFinite(hour) && hour >= from && hour <= to;
  });
  if (window.length === 0) return null;
  return window.reduce((peak, item) =>
    item.totalPassengers > peak.totalPassengers ? item : peak
  );
}

export const OwnerDemandTrendsScreen: React.FC = () => {
  const [hourlyDemand, setHourlyDemand] = useState<DemandMetric[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadDemand = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getOwnerDemand()
      .then((res) => {
        if (!active) return;
        setHourlyDemand(res.hourlyDemand);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadDemand(), [loadDemand]);

  const morningPeak = useMemo(() => peakWithin(hourlyDemand, 5, 11), [hourlyDemand]);
  const eveningPeak = useMemo(() => peakWithin(hourlyDemand, 16, 21), [hourlyDemand]);
  const busiest = useMemo(
    () =>
      hourlyDemand.length > 0
        ? hourlyDemand.reduce((peak, item) =>
            item.capacityUtilization > peak.capacityUtilization ? item : peak
          )
        : null,
    [hourlyDemand]
  );
  const lightest = useMemo(
    () =>
      hourlyDemand.length > 0
        ? hourlyDemand.reduce((light, item) =>
            item.capacityUtilization < light.capacityUtilization ? item : light
          )
        : null,
    [hourlyDemand]
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Fleet scheduling"
        title="Route demand & scheduling"
        subtitle="Observed passenger flows across your assigned corridor, used to tune dispatch headways and seat utilisation."
        actions={
          <button
            type="button"
            onClick={loadDemand}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
          >
            <RefreshCw className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {state === 'error' ? (
        <ErrorState
          title="Could not load demand trends"
          description="Hourly passenger demand is unavailable. Check the backend connection and retry."
          onRetry={loadDemand}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="surface-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Morning peak
                </span>
                <Clock className="h-4 w-4 text-status-amber" aria-hidden="true" />
              </div>
              {state === 'loading' ? (
                <Skeleton className="mt-2 h-7 w-28" />
              ) : (
                <p className="mt-1 text-xl font-extrabold tracking-tight text-neutral-900">
                  {morningPeak?.hour ?? '—'}
                </p>
              )}
              <p className="mt-1 text-xs font-semibold text-status-warningDark">
                {morningPeak
                  ? `${morningPeak.totalPassengers} passengers · ${morningPeak.capacityUtilization}% capacity`
                  : 'No morning observations'}
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Evening peak
                </span>
                <Clock className="h-4 w-4 text-pothe-600" aria-hidden="true" />
              </div>
              {state === 'loading' ? (
                <Skeleton className="mt-2 h-7 w-28" />
              ) : (
                <p className="mt-1 text-xl font-extrabold tracking-tight text-neutral-900">
                  {eveningPeak?.hour ?? '—'}
                </p>
              )}
              <p className="mt-1 text-xs font-semibold text-pothe-700">
                {eveningPeak
                  ? `${eveningPeak.totalPassengers} passengers · ${eveningPeak.capacityUtilization}% capacity`
                  : 'No evening observations'}
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  Highest utilisation
                </span>
                <Gauge className="h-4 w-4 text-status-red" aria-hidden="true" />
              </div>
              {state === 'loading' ? (
                <Skeleton className="mt-2 h-7 w-28" />
              ) : (
                <p className="mt-1 truncate text-xl font-extrabold tracking-tight text-neutral-900">
                  {busiest?.checkpointName ?? '—'}
                </p>
              )}
              <p className="mt-1 text-xs font-semibold text-status-red">
                {busiest
                  ? `${busiest.capacityUtilization}% at ${busiest.hour}`
                  : 'No capacity observations'}
              </p>
            </div>
          </div>

          <section className="surface-card p-5 sm:p-6" aria-label="Hourly passenger demand">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-neutral-900">Hourly passenger demand</h2>
                <p className="mt-0.5 text-xs font-medium text-neutral-500">
                  Sitting vs standing commuters per recorded checkpoint window
                </p>
              </div>
            </div>

            {state === 'loading' ? (
              <Skeleton className="mt-6 h-72 w-full" />
            ) : hourlyDemand.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No demand observations"
                description="Hourly demand appears after checkers record passenger counts on your fleet."
                className="mt-6 border-0 shadow-none"
              />
            ) : (
              <div className="mt-6 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourlyDemand} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} />
                    <XAxis dataKey="hour" stroke={CHART.axis} fontSize={11} tickLine={false} />
                    <YAxis stroke={CHART.axis} fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: '#E2E8F0',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                    <Bar dataKey="avgSitting" name="Seated" fill={CHART.brand} stackId="a" />
                    <Bar dataKey="avgStanding" name="Standing" fill={CHART.amber} stackId="a" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {state === 'ready' && hourlyDemand.length > 0 && (
            <section className="surface-card p-5 sm:p-6" aria-label="Dispatch observations">
              <div className="flex items-center gap-2 border-b border-neutral-100 pb-3">
                <Lightbulb className="h-5 w-5 text-status-amber" aria-hidden="true" />
                <h2 className="text-sm font-bold text-neutral-900">Dispatch observations</h2>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {busiest && (
                  <div className="rounded-lg border border-status-dangerBorder bg-status-dangerLight/60 p-4">
                    <span className="block text-xs font-bold text-status-red">
                      Highest recorded pressure
                    </span>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-neutral-700">
                      <strong className="font-bold text-neutral-900">
                        {busiest.checkpointName}
                      </strong>{' '}
                      reached {busiest.capacityUtilization}% capacity at {busiest.hour} with{' '}
                      {busiest.totalPassengers} passengers. Consider adding a reserve departure
                      around this window.
                    </p>
                  </div>
                )}

                {lightest && (
                  <div className="rounded-lg border border-status-successBorder bg-status-successLight/60 p-4">
                    <span className="block text-xs font-bold text-emerald-900">
                      Lowest recorded pressure
                    </span>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-neutral-700">
                      <strong className="font-bold text-neutral-900">
                        {lightest.checkpointName}
                      </strong>{' '}
                      was at {lightest.capacityUtilization}% capacity at {lightest.hour}. This window
                      is the safest candidate for maintenance or refuelling.
                    </p>
                  </div>
                )}
              </div>

              <p className={cn('mt-3 text-[11px] font-medium text-neutral-500')}>
                Observations are derived from recorded checker counts. No automated dispatch action
                is taken from this screen.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
};
