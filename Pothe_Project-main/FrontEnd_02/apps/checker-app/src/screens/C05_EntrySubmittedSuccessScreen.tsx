import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Check, Clock, CloudUpload, ArrowRight } from 'lucide-react';
import type { CheckerEntry } from '@pothe/mock-data';
import { CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, InlineAlert, StatusBadge } from '../components/UI';

interface SuccessState {
  entry?: CheckerEntry;
  queuedOffline?: boolean;
}

export const C05_EntrySubmittedSuccessScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentShift } = useChecker();

  const navState = (location.state as SuccessState | null) || {};
  const entry = navState.entry;
  const queuedOffline = Boolean(navState.queuedOffline);

  const [secondsRemaining, setSecondsRemaining] = useState(
    Math.max(0, entry?.secondsRemainingInGrace ?? 300)
  );
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (secondsRemaining <= 0) return;
    const timer = window.setInterval(() => setSecondsRemaining((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [secondsRemaining]);

  const mins = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;
  const timeFormatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  const canEdit = secondsRemaining > 0;

  const handleCorrect = () => {
    if (!entry) return;
    navigate('/correct-entry', { state: { entry } });
  };

  const handleVoid = async () => {
    if (!entry) return;
    if (!window.confirm('Void this entry? The audit log will record this cancellation.')) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await CheckerApiService.voidEntry(entry.id, 'Voided from success screen');
      navigate('/history');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not void this entry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between pb-24">
      <div className="flex flex-1 flex-col items-center justify-center p-5">
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-status-green text-white shadow-card">
          <Check className="h-10 w-10 stroke-[3]" aria-hidden="true" />
        </div>

        <h1 className="text-center text-2xl font-extrabold tracking-tight text-slate-900">
          {queuedOffline ? 'Entry queued offline' : 'Entry saved'}
        </h1>
        <p className="mt-1 text-center font-bengali text-sm font-semibold text-slate-600">
          {queuedOffline ? 'এন্ট্রি ডিভাইসে সংরক্ষিত হয়েছে' : 'এন্ট্রি সফলভাবে সংরক্ষিত হয়েছে'}
        </p>

        <div className="mt-3">
          <StatusBadge tone={queuedOffline ? 'warning' : 'success'}>
            {queuedOffline ? 'Pending sync' : 'Saved to server'}
          </StatusBadge>
        </div>

        {errorMsg && (
          <div className="mt-4 w-full max-w-sm">
            <InlineAlert tone="error">{errorMsg}</InlineAlert>
          </div>
        )}

        <div className="mt-6 w-full max-w-sm space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
          {entry ? (
            <>
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-semibold text-slate-500">
                  Bus <span className="font-bengali">/ বাস</span>
                </span>
                <span className="text-right text-sm font-extrabold text-slate-900">{entry.licensePlate}</span>
              </div>

              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-semibold text-slate-500">Passengers</span>
                <span className="text-right text-sm font-extrabold text-pothe">
                  {entry.sittingCount} sitting · {entry.standingCount} standing
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
                <span className="text-xs font-semibold text-slate-500">Checkpoint</span>
                <span className="text-right text-xs font-bold text-slate-900">{entry.checkpointName}</span>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-500">Recorded</span>
                <span className="text-right text-xs font-bold text-slate-900">{entry.timestamp}</span>
              </div>
            </>
          ) : (
            <p className="text-center text-xs font-medium text-slate-600">
              The entry was submitted, but its details aren't available on this screen. View it in your history.
            </p>
          )}
        </div>

        {entry && (
          <div className="mt-4 w-full max-w-sm rounded-2xl border border-status-warningBorder bg-status-warningLight p-4">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-status-warningDark">
              <Clock className="h-4 w-4" aria-hidden="true" />
              <span>{canEdit ? 'Editable for' : 'Edit window closed'}</span>
              {canEdit && (
                <span className="rounded-md bg-white/70 px-2 py-0.5 font-mono text-[11px]">{timeFormatted}</span>
              )}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" disabled={!canEdit || busy} onClick={handleCorrect}>
                Correct
              </Button>
              <Button variant="danger" size="sm" disabled={busy} onClick={handleVoid}>
                Void
              </Button>
            </div>
          </div>
        )}

        <div className="mt-5 w-full max-w-sm space-y-3">
          <Button size="lg" fullWidth onClick={() => navigate('/select-bus')}>
            Next bus
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <button
            type="button"
            onClick={() => navigate('/shift')}
            className="w-full text-center text-xs font-bold text-slate-600 underline underline-offset-2 hover:text-slate-900"
          >
            Back to dashboard
          </button>
        </div>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
