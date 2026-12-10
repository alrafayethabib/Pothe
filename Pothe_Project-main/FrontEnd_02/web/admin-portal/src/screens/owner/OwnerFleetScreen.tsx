import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bus,
  Users,
  CheckCircle2,
  Gauge,
  ArrowRight,
  Search,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { AnalyticsApiService, type OwnerFleetResponse } from '@pothe/api-client';
import { MetricCard } from '../../components/MetricCard';
import { LiveFleetMap } from '../../components/LiveFleetMap';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, ErrorState, ProgressBar, Skeleton, StatusBadge, cn } from '../../components/UI';

export const OwnerFleetScreen: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [fleet, setFleet] = useState<OwnerFleetResponse | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const company = user?.company || 'Thikana Paribahan';

  const loadFleet = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getOwnerFleet()
      .then((data) => {
        if (!active) return;
        setFleet(data);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadFleet(), [loadFleet]);

  const ownerBuses = fleet?.vehicles ?? [];
  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return ownerBuses;
    return ownerBuses.filter(
      (bus) =>
        bus.licensePlate.toLowerCase().includes(query) ||
        (bus.driverName || '').toLowerCase().includes(query) ||
        bus.routeId.toLowerCase().includes(query)
    );
  }, [ownerBuses, searchTerm]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Fleet operator"
        title={`${company} fleet dashboard`}
        subtitle="Live fleet tracking, per-checkpoint passenger loads, and capacity diagnostics."
        actions={
          <button
            type="button"
            onClick={loadFleet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
          >
            <RefreshCw className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {state === 'error' ? (
        <ErrorState
          title="Could not load your fleet"
          description="Fleet status and checkpoint telemetry are unavailable. Check the backend connection and retry."
          onRetry={loadFleet}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Fleet in operation"
              value={`${fleet?.kpis.activeInOperation ?? 0} / ${fleet?.kpis.totalFleet ?? 0}`}
              subtitle="Vehicles in revenue service"
              icon={Bus}
              variant="pothe"
              loading={state === 'loading'}
            />
            <MetricCard
              title="Daily commuters"
              value={(fleet?.kpis.dailyCommuters ?? 0).toLocaleString()}
              subtitle="Verified at checkpoints"
              icon={Users}
              loading={state === 'loading'}
            />
            <MetricCard
              title="Average utilisation"
              value={`${fleet?.kpis.avgUtilizationPercent ?? 0}%`}
              subtitle="Seating & standing efficiency"
              icon={Gauge}
              loading={state === 'loading'}
            />
            <MetricCard
              title="Anomalies flagged"
              value={fleet?.kpis.anomalyCount ?? 0}
              subtitle="Over-capacity or missed scans"
              icon={fleet && fleet.kpis.anomalyCount > 0 ? AlertTriangle : CheckCircle2}
              variant={fleet && fleet.kpis.anomalyCount > 0 ? 'warning' : 'default'}
              loading={state === 'loading'}
            />
          </div>

          <LiveFleetMap filterCompany={company} />

          <section className="surface-card overflow-hidden" aria-label="Assigned vehicles">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
              <div>
                <h2 className="text-sm font-bold text-neutral-900">Assigned vehicles</h2>
                <p className="mt-0.5 text-xs font-medium text-neutral-500">
                  Live operational status and driver assignments
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <label htmlFor="fleet-search" className="sr-only">
                  Search fleet by plate, driver, or route
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                <input
                  id="fleet-search"
                  type="search"
                  placeholder="Search plate, driver, route…"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white py-1.5 pl-9 pr-3 text-xs font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                />
              </div>
            </div>

            {state === 'loading' ? (
              <div className="space-y-3 p-4" aria-busy="true">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={searchTerm ? Search : Bus}
                  title={searchTerm ? 'No matching vehicles' : 'No vehicles assigned'}
                  description={
                    searchTerm
                      ? 'Try a different plate number, driver, or route.'
                      : 'Vehicles appear here once they are registered to your fleet.'
                  }
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="table-header border-b border-neutral-200">
                      <th scope="col" className="px-4 py-3">Bus license plate</th>
                      <th scope="col" className="px-4 py-3">Route</th>
                      <th scope="col" className="px-4 py-3">Driver in shift</th>
                      <th scope="col" className="px-4 py-3">Capacity load</th>
                      <th scope="col" className="px-4 py-3">Operational state</th>
                      <th scope="col" className="px-4 py-3 text-right">Diagnostics</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filtered.map((bus) => {
                      const latest = bus.latestStatus;
                      const occupancy = latest
                        ? Math.round(
                            ((latest.sittingCount + latest.standingCount) /
                              Math.max(1, bus.totalCapacity)) *
                              100
                          )
                        : 0;

                      return (
                        <tr key={bus.id} className="transition-colors hover:bg-neutral-50/70">
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-pothe-50 text-pothe-700">
                                <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <span className="block font-bold text-neutral-900">
                                  {bus.licensePlate}
                                </span>
                                {latest && (
                                  <span className="block truncate text-[10px] font-medium text-neutral-400">
                                    {latest.checkpointName} · {latest.lastUpdatedAgo}
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3.5 font-medium text-neutral-700">{bus.routeId}</td>

                          <td className="px-4 py-3.5 text-neutral-700">
                            {bus.driverName || 'Unassigned'}
                          </td>

                          <td className="px-4 py-3.5">
                            {latest ? (
                              <div className="w-36">
                                <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
                                  <span className="font-semibold text-neutral-800">
                                    {latest.sittingCount + latest.standingCount} / {bus.totalCapacity} pax
                                  </span>
                                  <span
                                    className={cn(
                                      'rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase',
                                      latest.crowdStatus === 'high'
                                        ? 'bg-status-dangerLight text-status-red'
                                        : latest.crowdStatus === 'medium'
                                          ? 'bg-status-warningLight text-status-warningDark'
                                          : 'bg-status-successLight text-status-green'
                                    )}
                                  >
                                    {latest.crowdStatus}
                                  </span>
                                </div>
                                <ProgressBar
                                  value={occupancy}
                                  tone={occupancy > 100 ? 'danger' : occupancy > 85 ? 'warning' : 'success'}
                                  label={`${bus.licensePlate} capacity utilisation`}
                                />
                              </div>
                            ) : (
                              <span className="italic text-neutral-400">Off-duty / in depot</span>
                            )}
                          </td>

                          <td className="px-4 py-3.5">
                            <StatusBadge tone={bus.status === 'active' ? 'success' : 'neutral'}>
                              {bus.status === 'active' ? 'Active in route' : 'In maintenance'}
                            </StatusBadge>
                          </td>

                          <td className="px-4 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => navigate(`/owner/bus/${bus.id}`)}
                              className="inline-flex items-center gap-1 rounded-md bg-neutral-100 px-2.5 py-1 text-[11px] font-semibold text-neutral-700 transition-colors hover:bg-pothe hover:text-white"
                            >
                              <span>Telemetry</span>
                              <ArrowRight className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {state === 'ready' && (
              <div className="flex items-center justify-between border-t border-neutral-100 px-4 py-2.5 text-[11px] font-medium text-neutral-500">
                <span>
                  Showing {filtered.length} of {ownerBuses.length} vehicles
                </span>
                <span>{company}</span>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
