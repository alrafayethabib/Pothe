import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  Bus,
  Search,
  CheckCircle,
  FileCheck,
  ClipboardCopy,
  Users,
  Gauge,
  RefreshCw,
} from 'lucide-react';
import type { CheckerEntry, OperatorCompliance } from '@pothe/mock-data';
import { AnalyticsApiService } from '@pothe/api-client';
import { ExportModal } from '../../components/ExportModal';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { MetricCard } from '../../components/MetricCard';
import { EmptyState, ErrorState, Skeleton, StatusBadge, cn } from '../../components/UI';

function describeEntry(entry: CheckerEntry): string {
  return [
    `Plate: ${entry.licensePlate}`,
    `Operator: ${entry.company}`,
    `Checkpoint: ${entry.checkpointName}`,
    `Recorded: ${entry.timestamp}`,
    `Counts: ${entry.sittingCount} sitting / ${entry.standingCount} standing`,
    `Status: ${entry.status}`,
    entry.anomalyReason ? `Flag: ${entry.anomalyReason}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function describeOperator(operator: OperatorCompliance): string {
  return [
    `Operator: ${operator.company}`,
    `Active today: ${operator.activeToday} / ${operator.registeredBuses}`,
    `Punctuality: ${operator.onTimePunctuality}%`,
    `Compliance: ${operator.complianceRate}%`,
    `Complaints: ${operator.totalComplaints}`,
  ].join('\n');
}

async function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand('copy');
  document.body.removeChild(textarea);
}

export const GovOperatorMonitoringScreen: React.FC = () => {
  const [searchTerm, setSearchTerm] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [operators, setOperators] = useState<OperatorCompliance[]>([]);
  const [anomalies, setAnomalies] = useState<CheckerEntry[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadOperators = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getGovOperators()
      .then((res) => {
        if (!active) return;
        setOperators(res.operators);
        setAnomalies(res.anomalies);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadOperators(), [loadOperators]);

  const filteredOperators = useMemo(
    () =>
      operators.filter((operator) =>
        operator.company.toLowerCase().includes(searchTerm.trim().toLowerCase())
      ),
    [operators, searchTerm]
  );

  const summary = useMemo(() => {
    const activeFleet = operators.reduce((total, operator) => total + operator.activeToday, 0);
    const registeredFleet = operators.reduce(
      (total, operator) => total + operator.registeredBuses,
      0
    );
    const avgCompliance =
      operators.length > 0
        ? Math.round(
            operators.reduce((total, operator) => total + operator.complianceRate, 0) /
              operators.length
          )
        : 0;
    return { activeFleet, registeredFleet, avgCompliance };
  }, [operators]);

  const handleCopy = async (text: string, label: string) => {
    try {
      await copyToClipboard(text);
      setNotice(`Audit summary for ${label} copied to the clipboard.`);
    } catch {
      setNotice(`Could not copy the audit summary for ${label}. Copy it manually from the table.`);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Regulatory oversight"
        title="Bus operator & fleet compliance"
        subtitle="Regulatory monitoring of private transport operators and automated checkpoint audits."
        actions={
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
          >
            <FileCheck className="h-4 w-4 text-pothe-700" aria-hidden="true" />
            <span>Export operator ledger</span>
          </button>
        }
      />

      {notice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-status-successBorder bg-status-successLight p-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-green" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {state === 'error' ? (
        <ErrorState
          title="Could not load operator compliance"
          description="Operator ratings and anomaly records are unavailable. Check the backend connection and retry."
          onRetry={loadOperators}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCard
              title="Monitored operators"
              value={operators.length}
              subtitle="Authorised transit companies"
              icon={ShieldCheck}
              variant="pothe"
              loading={state === 'loading'}
            />
            <MetricCard
              title="Fleet active today"
              value={`${summary.activeFleet} / ${summary.registeredFleet}`}
              subtitle="Active vs registered buses"
              icon={Bus}
              loading={state === 'loading'}
            />
            <MetricCard
              title="Average compliance"
              value={`${summary.avgCompliance}%`}
              subtitle="Mean verified submission rate"
              icon={Gauge}
              loading={state === 'loading'}
            />
            <MetricCard
              title="Open anomalies"
              value={anomalies.length}
              subtitle="Requires operator follow-up"
              icon={AlertTriangle}
              variant={anomalies.length > 0 ? 'warning' : 'default'}
              loading={state === 'loading'}
            />
          </div>

          <section className="surface-card p-5" aria-label="Automated checkpoint anomalies">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-status-dangerLight text-status-red">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-neutral-900">
                    Automated checkpoint anomaly detector
                  </h2>
                  <p className="text-xs font-medium text-neutral-500">
                    Flags unscheduled detours, missed scans, and capacity outliers
                  </p>
                </div>
              </div>
              <StatusBadge tone={anomalies.length > 0 ? 'danger' : 'success'}>
                {anomalies.length} active
              </StatusBadge>
            </div>

            <div className="mt-4 space-y-3">
              {state === 'loading' && <Skeleton className="h-24 w-full" />}

              {state === 'ready' && anomalies.length === 0 && (
                <div className="rounded-xl border border-status-successBorder bg-status-successLight p-3 text-xs font-semibold text-emerald-900">
                  No checkpoint anomalies are currently flagged across the monitored fleet.
                </div>
              )}

              {anomalies.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-status-warningBorder bg-status-warningLight/60 p-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-neutral-900">{entry.licensePlate}</span>
                      <span className="text-[11px] font-medium text-neutral-600">
                        ({entry.company})
                      </span>
                      <StatusBadge tone="warning">{entry.checkpointName}</StatusBadge>
                    </div>
                    <p className="mt-1 text-[11px] font-medium leading-relaxed text-neutral-700">
                      {entry.anomalyReason ||
                        `Passenger count flagged at ${entry.checkpointName} (${entry.timestamp}).`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(describeEntry(entry), entry.licensePlate)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-neutral-900 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-neutral-800"
                  >
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy audit docket</span>
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="surface-card overflow-hidden" aria-label="Operator performance ratings">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-pothe-700" aria-hidden="true" />
                <h2 className="text-sm font-bold text-neutral-900">Operator performance ratings</h2>
              </div>

              <div className="relative w-full sm:w-64">
                <label htmlFor="operator-search" className="sr-only">
                  Search operator companies
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                <input
                  id="operator-search"
                  type="search"
                  placeholder="Search company…"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white py-1.5 pl-9 pr-3 text-xs font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                />
              </div>
            </div>

            {state === 'loading' ? (
              <div className="space-y-3 p-4" aria-busy="true">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : filteredOperators.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={searchTerm ? Search : Users}
                  title={searchTerm ? 'No matching operators' : 'No operators monitored'}
                  description={
                    searchTerm
                      ? 'Try a different company name.'
                      : 'Operator records appear once buses and checkers are registered.'
                  }
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="table-header border-b border-neutral-200">
                      <th scope="col" className="px-4 py-3">Operator company</th>
                      <th scope="col" className="px-4 py-3">Active / registered</th>
                      <th scope="col" className="px-4 py-3">Punctuality</th>
                      <th scope="col" className="px-4 py-3">Compliance</th>
                      <th scope="col" className="px-4 py-3">Complaints</th>
                      <th scope="col" className="px-4 py-3 text-right">Audit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {filteredOperators.map((operator) => (
                      <tr key={operator.company} className="transition-colors hover:bg-neutral-50/70">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-pothe-50 text-pothe-700">
                              <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                            <span className="font-bold text-neutral-900">{operator.company}</span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-neutral-700">
                          <span className="font-semibold text-neutral-900">{operator.activeToday}</span>
                          <span className="mx-1 text-neutral-400">/</span>
                          <span>{operator.registeredBuses} buses</span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-16 overflow-hidden rounded-full bg-neutral-100">
                              <div
                                className="h-full rounded-full bg-pothe-600"
                                style={{ width: `${Math.min(100, operator.onTimePunctuality)}%` }}
                              />
                            </div>
                            <span className="font-semibold text-neutral-800">
                              {operator.onTimePunctuality}%
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge
                            tone={operator.complianceRate >= 90 ? 'success' : 'warning'}
                          >
                            {operator.complianceRate}% verified
                          </StatusBadge>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'font-semibold',
                              operator.totalComplaints > 5 ? 'text-status-red' : 'text-neutral-700'
                            )}
                          >
                            {operator.totalComplaints} reports
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleCopy(describeOperator(operator), operator.company)}
                            className="inline-flex items-center gap-1 rounded-md border border-neutral-300 px-2.5 py-1 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-100"
                          >
                            <ClipboardCopy className="h-3 w-3" aria-hidden="true" />
                            <span>Copy</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-neutral-100 px-4 py-2.5 text-[11px] font-medium text-neutral-500">
              <span>
                Showing {filteredOperators.length} of {operators.length} operators
              </span>
              <button
                type="button"
                onClick={loadOperators}
                className="inline-flex items-center gap-1 font-semibold text-neutral-600 transition-colors hover:text-neutral-900"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                Refresh
              </button>
            </div>
          </section>
        </>
      )}

      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        reportTitle="DTCA bus operator compliance ledger"
        dataSummary="Registered operators with active fleet, punctuality, compliance rate, and complaint totals."
        reportType="operators"
        period="weekly"
      />
    </div>
  );
};
