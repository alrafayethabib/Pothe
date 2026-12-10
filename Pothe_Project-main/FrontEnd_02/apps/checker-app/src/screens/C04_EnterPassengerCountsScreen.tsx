import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Plus, Minus, Lock, AlertTriangle, ArrowLeft, Check } from 'lucide-react';
import type { Bus } from '@pothe/mock-data';
import { ApiError, BusApiService, CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, InlineAlert, StatusBadge, cn } from '../components/UI';

interface NavState {
  busId?: string;
  bus?: Bus;
  direction?: 'up' | 'down';
  sitting?: number;
  standing?: number;
}

export const C04_EnterPassengerCountsScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isInsideGeofence, currentShift, refreshCounts } = useChecker();

  const navState = (location.state as NavState | null) || {};
  const busId = navState.busId || 'bus-thikana-2345';
  const direction = navState.direction || 'up';

  const [bus, setBus] = useState<Bus | null>(navState.bus ?? null);
  const [busError, setBusError] = useState(false);
  const [busReloadKey, setBusReloadKey] = useState(0);

  useEffect(() => {
    if (navState.bus) return;
    let active = true;
    setBusError(false);
    BusApiService.getBusDetail(busId)
      .then((res) => {
        if (active) setBus(res.bus);
      })
      .catch(() => {
        if (active) setBusError(true);
      });
    return () => {
      active = false;
    };
  }, [busId, navState.bus, busReloadKey]);

  const [sitting, setSitting] = useState(navState.sitting ?? 0);
  const [standing, setStanding] = useState(navState.standing ?? 0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [timestamp] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );

  const total = sitting + standing;
  const isHighCount = bus ? total > bus.totalCapacity : false;
  const canSubmit = Boolean(bus) && total > 0 && !submitting;

  const resolveCoords = (): Promise<{ lat: number; lng: number }> => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve({ lat: currentShift.lat, lng: currentShift.lng }),
          { timeout: 4000 }
        );
      });
    }
    return Promise.resolve({ lat: currentShift.lat, lng: currentShift.lng });
  };

  const handleSubmit = async () => {
    if (!bus) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const coords = await resolveCoords();
      const res = await CheckerApiService.submitCount({
        busId: bus.id,
        licensePlate: bus.licensePlate,
        company: bus.company,
        companyBn: bus.companyBn,
        checkpointId: currentShift.checkpointId,
        checkpointName: currentShift.checkpointName,
        checkpointNameBn: currentShift.checkpointNameBn,
        direction,
        sitting,
        standing,
        deviceLat: coords.lat,
        deviceLng: coords.lng,
      });
      await refreshCounts();
      navigate('/entry-success', { state: { entry: res.entry, bus, queuedOffline: res.queuedOffline } });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'GEOFENCE_VIOLATION') {
        navigate('/geofence-error', {
          state: { bus, sitting, standing, direction, message: err.message },
        });
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit count.');
    } finally {
      setSubmitting(false);
      setConfirming(false);
    }
  };

  const stepper = (
    label: string,
    labelBn: string,
    value: number,
    setValue: (n: number) => void,
    max: number,
    accent: 'brand' | 'warning'
  ) => (
    <div className="surface-card space-y-3 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-extrabold tracking-wide text-slate-900">
          {label} <span className="font-bengali font-semibold text-slate-500">/ {labelBn}</span>
        </span>
        <span className="text-[11px] font-semibold text-slate-500">Max {max}</span>
      </div>

      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => setValue(Math.max(0, value - 1))}
          aria-label={`Decrease ${label.toLowerCase()}`}
          className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100"
        >
          <Minus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
        </button>

        <span
          className={cn(
            'w-20 text-center text-4xl font-extrabold tracking-tight',
            accent === 'brand' ? 'text-pothe' : 'text-status-amber'
          )}
        >
          {value}
        </span>

        <button
          type="button"
          onClick={() => setValue(value + 1)}
          aria-label={`Increase ${label.toLowerCase()}`}
          className="flex h-14 w-14 items-center justify-center rounded-xl bg-pothe text-white transition-colors hover:bg-pothe-dark active:bg-pothe-dark"
        >
          <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
        </button>
      </div>

      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
        <span>{Math.round((value / Math.max(1, max)) * 100)}% of capacity</span>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setValue(0)} className="text-slate-500 underline hover:text-slate-800">
            Clear
          </button>
          <button
            type="button"
            onClick={() => setValue(max)}
            className="text-pothe underline hover:text-pothe-dark"
          >
            Fill
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Go back"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition-colors hover:bg-black/15 active:bg-black/25"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <h1 className="truncate text-lg font-extrabold tracking-tight">
              Passenger count <span className="font-bengali text-sm font-bold text-emerald-100">/ যাত্রী সংখ্যা</span>
            </h1>
          </div>
          <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold">Step 2 of 3</span>
        </div>

        {bus && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 p-3">
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold">
                {bus.licensePlate} · {bus.company}
              </h2>
              <p className="text-[11px] font-medium text-emerald-100">
                {bus.seatingCapacity} seats · {bus.standingCapacity} standing
              </p>
            </div>
            <StatusBadge tone="neutral" className="border-white/20 bg-white/15 text-white">
              {direction === 'up' ? 'Up' : 'Down'}
            </StatusBadge>
          </div>
        )}
      </header>

      <div className="flex-1 space-y-4 p-4">
        {busError && (
          <InlineAlert
            tone="warning"
            action={
              <Button variant="outline" size="sm" onClick={() => setBusReloadKey((key) => key + 1)}>
                Retry
              </Button>
            }
          >
            Bus details could not be loaded, so submission stays disabled until the plate and
            capacity are available. Check your connection and retry.
          </InlineAlert>
        )}

        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-200/70 px-3 py-2 text-[11px] font-semibold text-slate-700">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" /> Time: {timestamp}
          </span>
          <span className="text-slate-400">•</span>
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3" aria-hidden="true" /> {currentShift.checkpointName} (
            {isInsideGeofence ? 'geofence OK' : 'GPS will be verified'})
          </span>
        </div>

        {stepper('Sitting', 'বসা', sitting, setSitting, bus?.seatingCapacity ?? 36, 'brand')}
        {stepper('Standing', 'দাঁড়ানো', standing, setStanding, bus?.standingCapacity ?? 40, 'warning')}

        {isHighCount && (
          <InlineAlert tone="warning">
            Total count ({total}) exceeds the bus capacity ({bus?.totalCapacity}). Please recheck before submitting.
          </InlineAlert>
        )}

        {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

        <Button size="lg" fullWidth disabled={!canSubmit} onClick={() => setConfirming(true)}>
          Review &amp; submit
          <span className="font-bengali font-semibold text-emerald-100">/ জমা দিন</span>
        </Button>
      </div>

      {/* In-flow confirmation (no new route) */}
      {confirming && bus && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm passenger count"
          className="fixed inset-0 z-50 mx-auto flex max-w-md items-end bg-slate-950/50 p-4 pb-[max(16px,env(safe-area-inset-bottom))]"
        >
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-popover">
            <h2 className="text-sm font-extrabold text-slate-900">
              Confirm count <span className="font-bengali font-semibold text-slate-500">/ নিশ্চিত করুন</span>
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-600">
              {bus.licensePlate} at {currentShift.checkpointName}
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Sitting</dt>
                <dd className="text-2xl font-extrabold text-slate-900">{sitting}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Standing</dt>
                <dd className="text-2xl font-extrabold text-slate-900">{standing}</dd>
              </div>
            </dl>

            <p className="mt-2 text-center text-[11px] font-semibold text-slate-500">
              Total {total} passengers · editable for a few minutes after submission
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => setConfirming(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button loading={submitting} onClick={handleSubmit}>
                <Check className="h-4 w-4" aria-hidden="true" />
                Submit
              </Button>
            </div>
          </div>
        </div>
      )}

      <CheckerBottomNav />
    </div>
  );
};
