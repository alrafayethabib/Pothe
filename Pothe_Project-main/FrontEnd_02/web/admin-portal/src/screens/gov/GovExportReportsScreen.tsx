import React, { useState } from 'react';
import {
  FileText,
  Download,
  Printer,
  Calendar,
  CheckCircle,
  FileSpreadsheet,
  AlertTriangle,
} from 'lucide-react';
import { AnalyticsApiService } from '@pothe/api-client';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import { downloadTextFile } from '../../lib/download';
import { cn } from '../../components/UI';

type ReportType = 'demand' | 'complaints' | 'operators';
type ReportFormat = 'csv' | 'print';
type ReportPeriod = 'weekly' | 'monthly' | 'six_monthly' | 'yearly';

const REPORT_TYPES: Array<{
  id: ReportType;
  label: string;
  description: string;
}> = [
  {
    id: 'demand',
    label: 'Corridor demand & passenger volume',
    description: 'Aggregated passenger totals, trip counts, occupancy, and complaint volume.',
  },
  {
    id: 'operators',
    label: 'Operator compliance & anomaly audit',
    description: 'Registered operators with active fleet, punctuality, and compliance ratings.',
  },
  {
    id: 'complaints',
    label: 'Public grievances & redressal trail',
    description: 'Complaint dockets with target, category, status, and filing timestamps.',
  },
];

const PERIODS: Array<{ id: ReportPeriod; label: string }> = [
  { id: 'weekly', label: 'Last 7 days (weekly)' },
  { id: 'monthly', label: 'Last 30 days (monthly)' },
  { id: 'six_monthly', label: 'Last 6 months' },
  { id: 'yearly', label: 'Last 12 months' },
];

export const GovExportReportsScreen: React.FC = () => {
  const [reportType, setReportType] = useState<ReportType>('demand');
  const [period, setPeriod] = useState<ReportPeriod>('monthly');
  const [format, setFormat] = useState<ReportFormat>('csv');
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportComplete, setExportComplete] = useState<string | null>(null);

  const handleGenerate = async () => {
    setExportError(null);
    setExportComplete(null);

    if (format === 'print') {
      window.print();
      setExportComplete('Print dialog opened. Choose "Save as PDF" to store the report.');
      return;
    }

    setIsExporting(true);
    try {
      const { content, filename } = await AnalyticsApiService.downloadGovReport({
        type: reportType,
        period,
        format: 'csv',
      });
      if (!content || content.trim().length === 0) {
        throw new Error('The server returned an empty report. No records may exist for this period.');
      }
      downloadTextFile(content, filename);
      setExportComplete(`Report generated and downloaded as ${filename}.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Could not generate the report. Please try again.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const selectedType = REPORT_TYPES.find((item) => item.id === reportType);
  const selectedPeriod = PERIODS.find((item) => item.id === period);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Statutory reporting"
        title="Audit reports & compliance exports"
        subtitle="Generate formal reporting for the Dhaka Transport Coordination Authority (DTCA) and BRTA."
      />

      {exportComplete && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-status-successBorder bg-status-successLight p-3 text-xs font-semibold text-emerald-900"
        >
          <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-green" aria-hidden="true" />
          <span>{exportComplete}</span>
        </div>
      )}

      {exportError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerLight p-3 text-xs font-semibold text-red-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-red" aria-hidden="true" />
          <span>{exportError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="surface-card p-5 sm:p-6 lg:col-span-2" aria-label="Report configuration">
          <h2 className="flex items-center gap-2 text-base font-bold text-neutral-900">
            <FileText className="h-5 w-5 text-pothe-700" aria-hidden="true" />
            <span>Report configuration</span>
          </h2>

          <div className="mt-5 space-y-5">
            <fieldset>
              <legend className="field-label">Select report type</legend>
              <div className="mt-1 space-y-2">
                {REPORT_TYPES.map((option) => (
                  <label
                    key={option.id}
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                      reportType === option.id
                        ? 'border-pothe bg-pothe-50/70 ring-1 ring-pothe/20'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50/60'
                    )}
                  >
                    <input
                      type="radio"
                      name="report-type"
                      value={option.id}
                      checked={reportType === option.id}
                      onChange={() => setReportType(option.id)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-pothe"
                    />
                    <span>
                      <span className="block text-xs font-bold text-neutral-900">{option.label}</span>
                      <span className="mt-0.5 block text-[11px] font-medium leading-relaxed text-neutral-500">
                        {option.description}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="export-period" className="field-label">
                  Reporting period
                </label>
                <div className="relative mt-1">
                  <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                  <select
                    id="export-period"
                    value={period}
                    onChange={(event) => setPeriod(event.target.value as ReportPeriod)}
                    className="field-input pl-9"
                  >
                    {PERIODS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="field-label">Output format</span>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormat('csv')}
                    aria-pressed={format === 'csv'}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors',
                      format === 'csv'
                        ? 'border-pothe bg-pothe-50 text-pothe-800'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                    )}
                  >
                    <FileSpreadsheet className="h-4 w-4 text-status-green" aria-hidden="true" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormat('print')}
                    aria-pressed={format === 'print'}
                    className={cn(
                      'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-semibold transition-colors',
                      format === 'print'
                        ? 'border-pothe bg-pothe-50 text-pothe-800'
                        : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                    )}
                  >
                    <Printer className="h-4 w-4 text-pothe-700" aria-hidden="true" />
                    <span>Print / PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4">
            <span className="text-[11px] font-medium text-neutral-500">
              Exports are generated by the authenticated backend reporting service.
            </span>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isExporting}
              className="inline-flex items-center gap-2 rounded-lg bg-pothe px-4 py-2.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-pothe-dark disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <span>Generating report…</span>
              ) : (
                <>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{format === 'csv' ? 'Generate & download' : 'Print / save PDF'}</span>
                </>
              )}
            </button>
          </div>
        </section>

        <aside className="surface-card h-fit p-5" aria-label="Export summary">
          <h2 className="text-sm font-bold text-neutral-900">Export summary</h2>
          <dl className="mt-3 space-y-3 text-xs">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Report
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">{selectedType?.label}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Period
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">{selectedPeriod?.label}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Output
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                {format === 'csv' ? 'CSV spreadsheet' : 'Browser print / PDF'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Source
              </dt>
              <dd className="mt-0.5 font-semibold text-neutral-900">
                Geofence-verified checker counts
              </dd>
            </div>
          </dl>

          <p className="mt-4 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-[11px] font-medium leading-relaxed text-neutral-600">
            Reports include only records the backend can access for your authenticated role. Bus
            owners receive their own fleet data; government users receive network-wide records.
          </p>
        </aside>
      </div>
    </div>
  );
};
