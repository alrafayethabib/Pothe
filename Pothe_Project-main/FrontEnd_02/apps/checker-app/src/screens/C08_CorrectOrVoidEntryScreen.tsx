import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Minus, Plus, ArrowLeft, AlertTriangle, Clock } from 'lucide-react';
import type { CheckerEntry } from '@pothe/mock-data';
import { CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { Button, EmptyState, InlineAlert, StatusBadge } from '../components/UI';

const REASONS = [
  'Typing mistake / টাইপিং ভুল',
  'Recounted passengers / পুনরায় গণনা',
  'Wrong bus selected / ভুল বাস নির্বাচন',
  'Other / অন্যান্য',
];

export const C08_CorrectOrVoidEntryScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const entry = (location.state as { entry?: CheckerEntry } | null)?.entry;

  const [sitting, setSitting] = useState(entry?.sittingCount ?? 0);
  const [standing, setStanding] = useState(entry?.standingCount ?? 0);
  const [reason, setReason] = useState(REASONS[0]);
  const [secondsLeft, setSecondsLeft] = useState(Math.max(0, entry?.secondsRemainingInGrace ?? 0));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeFormatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const expired = secondsLeft <= 0;

  const handleSaveCorrection = async () => {
    if (!entry) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await CheckerApiService.correctEntry(entry.id, sitting, standing, reason);
      navigate('/history');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save correction.');
    } finally {
      setSaving(false);
    }
  };

  const handleVoidEntry = async () => {
    if (!entry) return;
    if (!window.confirm('Are you sure you want to void this entry? This cannot be undone.')) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await CheckerApiService.voidEntry(entry.id, reason);
      navigate('/history');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to void entry.');
    } finally {
      setSaving(false);
    }
  };

  if (!entry) {
    return (
      <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
        <header className="bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white hover:bg-black/15"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="text-lg font-extrabold tracking-tight">
              Correct entry <span className="font-bengali text-sm font-bold text-emerald-100">/ সংশোধন</span>
            </h1>
          </div>
        </header>
        <div className="p-4">
          <EmptyState
            icon={AlertTriangle}
            title="No entry selected"
            description="Open an editable entry from your history to correct or void it."
            action={
              <Button size="sm" onClick={() => navigate('/history')}>
                Go to history
              </Button>
            }
          />
        </div>
        <CheckerBottomNav />
      </div>
    );
  }

  const counter = (
    label: string,
    labelBn: string,
    value: number,
    setValue: (n: number) => void,
    accent: 'brand' | 'warning'
  ) => (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <span className="text-xs font-bold text-slate-800">
        {label} <span className="font-bengali font-medium text-slate-500">/ {labelBn}</span>
      </span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setValue(Math.max(0, value - 1))}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100"
        >
          <Minus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
        </button>
        <span
          className={`w-10 text-center text-2xl font-extrabold ${
            accent === 'brand' ? 'text-pothe' : 'text-status-amber'
          }`}
        >
          {value}
        </span>
        <button
          type="button"
          onClick={() => setValue(value + 1)}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="flex h-10 w-10 items-center justify-center rounded-lg bg-pothe text-white transition-colors hover:bg-pothe-dark"
        >
          <Plus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white hover:bg-black/15"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-lg font-extrabold tracking-tight">
              Correct entry <span className="font-bengali text-sm font-bold text-emerald-100">/ এন্ট্রি সংশোধন</span>
            </h1>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
              expired ? 'bg-white/20 text-white' : 'bg-white text-status-red'
            }`}
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            {expired ? 'Window closed' : timeFormatted}
          </span>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Original record</span>
          <h2 className="mt-1 text-sm font-extrabold text-slate-900">
            {entry.licensePlate} · {entry.company}
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-600">
            Sitting {entry.sittingCount} · Standing {entry.standingCount} ({entry.timestamp})
          </p>
          <div className="mt-2">
            <StatusBadge tone="neutral">{entry.checkpointName}</StatusBadge>
          </div>
        </div>

        <div className="surface-card space-y-4 border-pothe/30 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-slate-900">
              Adjust counts <span className="font-bengali font-medium text-slate-500">/ সংখ্যা পরিবর্তন</span>
            </span>
            <StatusBadge tone="brand">Editing</StatusBadge>
          </div>

          {counter('Sitting', 'বসা', sitting, setSitting, 'brand')}
          {counter('Standing', 'দাঁড়ানো', standing, setStanding, 'warning')}

          <div>
            <label htmlFor="correction-reason" className="field-label">
              Reason for correction <span className="text-status-red">*</span>
            </label>
            <select
              id="correction-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="field-input font-semibold"
            >
              {REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-xl border border-dashed border-status-dangerBorder bg-status-dangerLight p-4 text-center">
          <h3 className="text-xs font-bold text-status-red">
            Void this entry? <span className="font-bengali">/ এই এন্ট্রি বাতিল করবেন?</span>
          </h3>
          <p className="mt-1 text-[11px] font-medium text-slate-600">
            Voiding cannot be undone. The audit log records this action.
          </p>
        </div>

        {expired && (
          <InlineAlert tone="warning">
            The correction window has closed. The server may reject further changes.
          </InlineAlert>
        )}

        {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

        <div className="grid grid-cols-2 gap-3">
          <Button loading={saving} onClick={handleSaveCorrection} disabled={expired}>
            Save correction
          </Button>
          <Button variant="danger" onClick={handleVoidEntry} disabled={saving || expired}>
            Void entry
          </Button>
        </div>

        <p className="pt-1 text-center text-[10px] font-medium text-slate-400">
          All changes are logged with checker ID and GPS timestamp.
        </p>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
