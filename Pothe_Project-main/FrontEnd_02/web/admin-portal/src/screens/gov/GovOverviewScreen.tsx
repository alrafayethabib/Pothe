import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Bus,
  MapPin,
  TrendingUp,
  AlertTriangle,
  Download,
  CheckCircle2,
  Clock,
  ArrowRight,
  Activity,
} from 'lucide-react';
import { AnalyticsApiService, type GovOverviewResponse } from '@pothe/api-client';
import { MetricCard } from '../../components/MetricCard';
import { LiveFleetMap } from '../../components/LiveFleetMap';
import { ExportModal } from '../../components/ExportModal';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { EmptyState, ErrorState, ProgressBar, StatusBadge } from '../../components/UI';
import { Link } from 'react-router-dom';

export const GovOverviewScreen: React.FC = () => {
  const [exportOpen, setExportOpen] = useState(false);
  const [overview, setOverview] = useState<GovOverviewResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadOverview = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getGovOverview()
      .then((data) => {
        if (!active) return;
        setOverview(data);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadOverview(), [loadOverview]);

  const kpis = overview?.kpis;
  const liveFeed = overview?.liveFeed ?? [];
  const bottlenecks = overview?.bottlenecks ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Transit authority"
        title="Dhaka metropolitan transit overview"
        subtitle="Real-time, human-checkpoint telemetry and corridor congestion monitoring."
        actions={
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
          >
            <Download className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span>Export DTCA audit</span>
          </button>
        }
      />

      {state === 'error' ? (
        <ErrorState
          title="Could not load the transit overview"
          description="Live KPIs and checkpoint telemetry are unavailable. Check the backend connection and retry."
          onRetry={loadOverview}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Active buses tracked"
              value={`${kpis?.activeBusesTracked ?? 0} / ${kpis?.totalRegisteredBuses ?? 0}`}
              subtitle="Registered corridor buses"
              icon={Bus}
              variant="pothe"
              loading={state === 'loading'}
            />
            <MetricCard
              title="Recorded passengers"
              value={(kpis?.totalRecordedPassengers ?? 0).toLocaleString()}
              subtitle="Verified checker observations"
              icon={Users}
              loading={state === 'loading'}
            />
            <MetricCard
              title="Network capacity load"
              value={`${kpis?.networkCapacityLoadPercent ?? 0}%`}
              subtitle={`${kpis?.flaggedAnomalies ?? 0} anomalies flagged`}
              icon={TrendingUp}
              variant="warning"
              loading={state === 'loading'}
            />
            <MetricCard
              title="Checkpoint audits"
              value={`${kpis?.geofenceAuditRatePercent ?? 0}%`}
              subtitle="Geofence-verified submissions"
              icon={CheckCircle2}
              loading={state === 'loading'}
            />
          </div>

          <LiveFleetMap />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="surface-card lg:col-span-2" aria-label="Live checker telemetry">
              <div className="flex items-center justify-between gap-3 border-b border-neutral-100 p-5 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">Live checker telemetry feed</h2>
                  <p className="mt-0.5 text-xs font-medium text-neutral-500">
                    Counts validated inside the assigned checkpoint geofence
                  </p>
                </div>
                <Link
                  to="/gov/operators"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-pothe-700 hover:text-pothe-800"
                >
                  <span>View all</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              {state === 'loading' ? (
                <div className="space-y-3 p-5" aria-busy="true">
                  {[0, 1, 2].map((index) => (
                    <div key={index} className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 animate-pulse rounded-lg bg-neutral-200" />
                        <div className="space-y-1.5">
                          <div className="h-3 w-32 animate-pulse rounded bg-neutral-200" />
                          <div className="h-2.5 w-44 animate-pulse rounded bg-neutral-100" />
                        </div>
                      </div>
                      <div className="h-3 w-24 animate-pulse rounded bg-neutral-200" />
                    </div>
                  ))}
                </div>
              ) : liveFeed.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Activity}
                    title="No live submissions yet"
                    description="Checker counts will appear here as soon as a geofence-verified entry is recorded."
                    className="border-0 shadow-none"
                  />
                </div>
              ) : (
                <div className="divide-y divide-neutral-100 px-5">
                  {liveFeed.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600">
                          <Bus className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-xs font-bold text-neutral-900">{entry.licensePlate}</p>
                            <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                              {entry.company}
                            </span>
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] font-medium text-neutral-500">
                            <MapPin className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                            <span>{entry.checkpointName}</span>
                            <span aria-hidden="true">•</span>
                            <Clock className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                            <span>{entry.timestamp}</span>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-neutral-900">
                          <span className="text-pothe-700">{entry.sittingCount} sitting</span>
                          <span className="mx-1.5 text-neutral-300">/</span>
                          <span className="text-neutral-700">{entry.standingCount} standing</span>
                        </p>
                        <div className="mt-0.5 flex justify-end">
                          <StatusBadge
                            tone={
                              entry.status === 'saved'
                                ? 'success'
                                : entry.status === 'corrected'
                                  ? 'warning'
                                  : 'neutral'
                            }
                          >
                            {entry.status}
                          </StatusBadge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="surface-card flex flex-col justify-between" aria-label="Corridor bottlenecks">
              <div>
                <div className="flex items-center gap-2 border-b border-neutral-100 p-5 pb-3 text-status-red">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-neutral-900">Critical corridor alerts</h2>
                </div>

                <div className="mt-4 space-y-3 px-5">
                  {state === 'loading' && (
                    <div className="space-y-3" aria-busy="true">
                      <div className="h-20 animate-pulse rounded-lg bg-neutral-100" />
                      <div className="h-20 animate-pulse rounded-lg bg-neutral-100" />
                    </div>
                  )}

                  {state === 'ready' && bottlenecks.length === 0 && (
                    <div className="rounded-lg border border-status-successBorder bg-status-successLight p-3 text-xs font-semibold text-emerald-900">
                      No corridor is above its capacity warning threshold right now.
                    </div>
                  )}

                  {bottlenecks.map((bottleneck) => {
                    const critical = bottleneck.severity === 'critical';
                    return (
                      <div
                        key={bottleneck.checkpointName}
                        className={
                          critical
                            ? 'rounded-lg border border-status-dangerBorder bg-status-dangerLight/60 p-3'
                            : 'rounded-lg border border-status-warningBorder bg-status-warningLight/60 p-3'
                        }
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={
                              critical
                                ? 'text-xs font-bold text-status-red'
                                : 'text-xs font-bold text-status-warningDark'
                            }
                          >
                            {bottleneck.checkpointName}
                          </span>
                          <span
                            className={
                              critical
                                ? 'rounded-sm bg-status-red px-1.5 py-0.5 text-[10px] font-bold text-white'
                                : 'rounded-sm bg-status-amber px-1.5 py-0.5 text-[10px] font-bold text-white'
                            }
                          >
                            {bottleneck.capacityPercent}% cap
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] font-medium leading-relaxed text-neutral-600">
                          Average standing load is {bottleneck.avgStanding} passengers at this
                          checkpoint.
                          {critical
                            ? ' Additional fleet deployment is recommended.'
                            : ' Monitor boarding times during the next peak window.'}
                        </p>
                        <ProgressBar
                          value={bottleneck.capacityPercent}
                          tone={critical ? 'danger' : 'warning'}
                          className="mt-2"
                          label={`${bottleneck.checkpointName} capacity`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 border-t border-neutral-100 p-5 pt-3">
                <Link
                  to="/gov/demand"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-pothe-50 px-3 py-2 text-xs font-bold text-pothe-700 transition-colors hover:bg-pothe-100"
                >
                  <span>Explore demand prediction</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </div>
        </>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        reportTitle="Dhaka transit system demand overview"
        dataSummary="Weekly corridor demand rollup with passenger totals, trip counts, occupancy, and complaint volume."
        reportType="demand"
        period="weekly"
      />
    </div>
  );
};
