import React, { useEffect, useState } from 'react';
import { Download, Printer, CheckCircle, FileSpreadsheet, X, AlertTriangle } from 'lucide-react';
import { AnalyticsApiService } from '@pothe/api-client';
import { downloadTextFile } from '../lib/download';

type ExportType = 'demand' | 'complaints' | 'operators';
type ExportPeriod = 'weekly' | 'monthly' | 'six_monthly' | 'yearly';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportTitle: string;
  dataSummary: string;
  reportType?: ExportType;
  period?: ExportPeriod;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  reportTitle,
  dataSummary,
  reportType = 'demand',
  period = 'weekly',
}) => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStatus('idle');
    setMessage(null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownloadCSV = async () => {
    setStatus('loading');
    setMessage(null);
    try {
      const { content, filename } = await AnalyticsApiService.downloadGovReport({
        type: reportType,
        period,
        format: 'csv',
      });
      if (!content || content.trim().length === 0) {
        throw new Error('The server returned an empty report.');
      }
      downloadTextFile(content, filename);
      setStatus('success');
      setMessage(`Report downloaded as ${filename}.`);
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Could not generate the report. Please try again.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Export transit data"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-popover">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close export dialog"
          className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-pothe-50 text-pothe-700">
            <Download className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-neutral-900">Export transit data</h3>
            <p className="text-xs font-medium text-neutral-500">
              Government &amp; operator compliance auditing
            </p>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs">
          <p className="font-semibold text-neutral-800">{reportTitle}</p>
          <p className="mt-0.5 font-medium text-neutral-600">{dataSummary}</p>
          <p className="mt-1 text-[11px] font-medium text-neutral-500">
            Generated {new Date().toLocaleDateString()} · DTCA Public Transport Bureau
          </p>
        </div>

        {status === 'success' && message && (
          <div
            role="status"
            className="mt-3 flex items-start gap-2 rounded-xl border border-status-successBorder bg-status-successLight p-3 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-green" aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        {status === 'error' && message && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-status-dangerBorder bg-status-dangerLight p-3 text-xs font-semibold text-red-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-red" aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleDownloadCSV}
            disabled={status === 'loading'}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileSpreadsheet className="h-4 w-4 text-status-green" aria-hidden="true" />
            <span>{status === 'loading' ? 'Generating…' : 'Download CSV'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-pothe px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-pothe-dark active:bg-pothe-800"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print / Save PDF</span>
          </button>
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-neutral-500 transition-colors hover:text-neutral-800"
          >
            Close window
          </button>
        </div>
      </div>
    </div>
  );
};
