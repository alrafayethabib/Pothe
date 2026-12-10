import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { TrendingUp, Clock, Download, Lightbulb, RefreshCw } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import { AnalyticsApiService, type GovDemandResponse } from '@pothe/api-client';
import { ExportModal } from '../../components/ExportModal';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { EmptyState, ErrorState, ProgressBar, Skeleton, cn } from '../../components/UI';

type Period = 'weekly' | 'monthly' | 'six_monthly' | 'yearly';

const PERIODS: Array<{ id: Period; label: string }> = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'six_monthly', label: '6-monthly' },
  { id: 'yearly', label: 'Annual' },
];

const CHART = {
  brand: '#0F7B4F',
  amber: '#D97706',
  grid: '#F1F5F9',
  axis: '#64748B',
  tooltipBorder: '#E2E8F0',
};

export const GovDemandAnalyticsScreen: React.FC = () => {
  const [period, setPeriod] = useState<Period>('weekly');
  const [exportOpen, setExportOpen] = useState(false);
  const [report, setReport] = useState<GovDemandResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadReport = useCallback((nextPeriod: Period) => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getGovDemand(nextPeriod)
      .then((data) => {
        if (!active) return;
        setReport(data);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadReport(period), [loadReport, period]);

  const trendData = report?.periodicDemand ?? [];
  const hourlyDemand = report?.hourlyDemand ?? [];

  const peakCheckpoint = useMemo(() => {
    if (hourlyDemand.length === 0) return null;
    return hourlyDemand.reduce((peak, item) =>
      item.capacityUtilization > peak.capacityUtilization ? item : peak
    );
  }, [hourlyDemand]);

  const periodLabel = PERIODS.find((item) => item.id === period)?.label ?? 'Weekly';

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Demand intelligence"
        title="Demand prediction & route analytics"
        subtitle="Aggregated passenger loads, peak congestion windows, and corridor capacity utilisation."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-neutral-200 bg-white p-1 shadow-2xs" role="tablist" aria-label="Reporting period">
              {PERIODS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={period === item.id}
                  onClick={() => setPeriod(item.id)}
                  className={cn(
                    'rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3',
                    period === item.id
                      ? 'bg-pothe text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
            >
              <Download className="h-4 w-4 text-neutral-600" aria-hidden="true" />
              <span>Export data</span>
            </button>
          </div>
        }
      />

      {state === 'error' ? (
        <ErrorState
          title="Could not load demand analytics"
          description="The demand rollup is unavailable for this period. Check the backend connection and retry."
          onRetry={() => loadReport(period)}
        />
      ) : (
        <>
          <section className="surface-card p-5 sm:p-6" aria-label="Passenger volume trend">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-neutral-900">
                  Passenger transit volume ({periodLabel.toLowerCase()})
                </h2>
                <p className="mt-0.5 text-xs font-medium text-neutral-500">
                  Aggregated commuter volumes across active transit trunks
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs font-medium text-neutral-600">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-pothe-600" />
                  <span>Total commuters</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-sm bg-status-amber" />
                  <span>Congestion index</span>
                </span>
              </div>
            </div>

            {state === 'loading' ? (
              <Skeleton className="mt-6 h-72 w-full" />
            ) : trendData.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No demand data for this period"
                description="Demand rollups appear once checker counts have been recorded and aggregated."
                className="mt-6 border-0 shadow-none"
              />
            ) : (
              <div className="mt-6 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="passengerColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART.brand} stopOpacity={0.32} />
                        <stop offset="95%" stopColor={CHART.brand} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} />
                    <XAxis dataKey="name" stroke={CHART.axis} fontSize={12} tickLine={false} />
                    <YAxis stroke={CHART.axis} fontSize={12} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#ffffff',
                        borderColor: CHART.tooltipBorder,
                        borderRadius: '10px',
                        fontSize: '12px',
                        boxShadow: '0 12px 32px -12px rgba(15, 23, 42, 0.28)',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="passengers"
                      stroke={CHART.brand}
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#passengerColor)"
                      name="Passengers"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="surface-card p-5 sm:p-6" aria-label="Hourly load by checkpoint">
              <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">Hourly load by checkpoint</h2>
                  <p className="mt-0.5 text-xs font-medium text-neutral-500">
                    Sitting vs standing passenger distribution
                  </p>
                </div>
                <Clock className="h-4 w-4 text-neutral-400" aria-hidden="true" />
              </div>

              {state === 'loading' ? (
                <Skeleton className="mt-4 h-64 w-full" />
              ) : hourlyDemand.length === 0 ? (
                <EmptyState
                  icon={Clock}
                  title="No checkpoint load data"
                  description="Hourly checkpoint demand appears after counts are aggregated."
                  className="mt-4 border-0 shadow-none"
                />
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={hourlyDemand} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={CHART.grid} />
                      <XAxis dataKey="checkpointName" stroke={CHART.axis} fontSize={10} tickLine={false} />
                      <YAxis stroke={CHART.axis} fontSize={11} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: CHART.tooltipBorder,
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                      <Bar dataKey="avgSitting" name="Sitting" fill={CHART.brand} stackId="a" />
                      <Bar dataKey="avgStanding" name="Standing" fill={CHART.amber} stackId="a" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="surface-card flex flex-col justify-between p-5 sm:p-6" aria-label="Checkpoint capacity index">
              <div>
                <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-neutral-900">Checkpoint capacity index</h2>
                    <p className="mt-0.5 text-xs font-medium text-neutral-500">
                      Peak-hour stress across active checkpoints
                    </p>
                  </div>
                  <TrendingUp className="h-4 w-4 text-pothe-600" aria-hidden="true" />
                </div>

                <div className="mt-4 space-y-3">
                  {state === 'loading' &&
                    [0, 1, 2, 3, 4].map((index) => (
                      <Skeleton key={index} className="h-8 w-full" />
                    ))}

                  {state === 'ready' && hourlyDemand.length === 0 && (
                    <p className="py-8 text-center text-xs font-medium text-neutral-500">
                      No capacity observations for this period.
                    </p>
                  )}

                  {state === 'ready' &&
                    hourlyDemand.slice(0, 6).map((item) => (
                      <div key={`${item.checkpointName}-${item.hour}`} className="flex items-center gap-3">
                        <div className="w-32 shrink-0">
                          <span className="block truncate text-xs font-bold text-neutral-800">
                            {item.checkpointName}
                          </span>
                          <span className="block text-[10px] text-neutral-500">{item.hour}</span>
                        </div>

                        <ProgressBar
                          value={item.capacityUtilization}
                          tone={
                            item.capacityUtilization > 90
                              ? 'danger'
                              : item.capacityUtilization > 75
                                ? 'warning'
                                : 'success'
                          }
                          className="flex-1"
                          label={`${item.checkpointName} capacity utilization`}
                        />

                        <span
                          className={cn(
                            'w-10 shrink-0 text-right text-xs font-bold',
                            item.capacityUtilization > 90
                              ? 'text-status-red'
                              : item.capacityUtilization > 75
                                ? 'text-status-warningDark'
                                : 'text-status-green'
                          )}
                        >
                          {item.capacityUtilization}%
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {state === 'ready' && peakCheckpoint && (
                <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-pothe-200 bg-pothe-50 p-3 text-xs text-pothe-900">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-pothe-700" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong className="font-semibold">Highest recorded pressure:</strong>{' '}
                    {peakCheckpoint.checkpointName} at {peakCheckpoint.capacityUtilization}% capacity
                    ({peakCheckpoint.hour}). Prioritise dispatch adjustments there first.
                  </p>
                </div>
              )}
            </section>
          </div>

          {state === 'ready' && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => loadReport(period)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:text-neutral-900"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Refresh report
              </button>
            </div>
          )}
        </>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        reportTitle={`Dhaka route demand analytics (${periodLabel})`}
        dataSummary="Historical passenger load rollup for DTCA strategic transit planning."
        reportType="demand"
        period={period}
      />
    </div>
  );
};
