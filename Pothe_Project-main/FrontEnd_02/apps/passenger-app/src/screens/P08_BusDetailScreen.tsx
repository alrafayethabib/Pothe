import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Check, AlertTriangle, Bus as BusIcon } from 'lucide-react';
import type { Bus, Route } from '@pothe/mock-data';
import { BusApiService, NotificationApiService } from '@pothe/api-client';
import { useAuth } from '../context/AuthContext';
import {
  ErrorState,
  InlineAlert,
  ProgressBar,
  Skeleton,
  StatusBadge,
  cn,
} from '../components/UI';

interface EstimatedPosition {
  lastSeenCheckpoint: string;
  lastSeenCheckpointBn?: string;
  lastSeenTimeAgo: string;
  sittingCount: number;
  standingCount: number;
  crowdStatus: 'low' | 'medium' | 'high';
}

export const P08_BusDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { id: paramBusId } = useParams<{ id?: string }>();
  const { user } = useAuth();

  const busId =
    paramBusId || (location.state as { busId?: string } | null)?.busId || 'bus-thikana-2345';

  const [bus, setBus] = useState<Bus | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [est, setEst] = useState<EstimatedPosition | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [alertSet, setAlertSet] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);

  const load = useCallback(() => {
    let active = true;
    setState('loading');
    BusApiService.getBusDetail(busId)
      .then((res) => {
        if (!active) return;
        setBus(res.bus);
        setRoute(res.route);
        setEst(res.estimatedPosition);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [busId]);

  useEffect(() => load(), [load]);

  const handleSetAlert = async () => {
    setAlertError(null);
    if (user && bus?.routeId) {
      try {
        await NotificationApiService.toggleSubscription(bus.routeId, true);
      } catch (err) {
        setAlertError(
          err instanceof Error ? err.message : 'Could not update alerts. Please try again.'
        );
        return;
      }
    }
    setAlertSet(true);
    window.setTimeout(() => navigate('/alerts'), 600);
  };

  const sitCount = est?.sittingCount ?? 0;
  const standCount = est?.standingCount ?? 0;
  const sitCap = bus?.seatingCapacity ?? 0;
  const standCap = bus?.standingCapacity ?? 0;
  const sitPct = sitCap > 0 ? Math.min(100, Math.round((sitCount / sitCap) * 100)) : 0;
  const standPct = standCap > 0 ? Math.min(100, Math.round((standCount / standCap) * 100)) : 0;

  const timelineStops = (route?.checkpoints ?? [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .slice(0, 5);
  const lastSeenIndex = est
    ? timelineStops.findIndex((cp) => cp.name === est.lastSeenCheckpoint)
    : -1;

  return (
    <div className="relative flex min-h-screen flex-col bg-neutral-bg">
      {/* Floating header */}
      <div className="absolute left-0 right-0 top-0 z-20 flex items-center gap-3 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-800 shadow-popover transition-colors hover:bg-slate-100"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="rounded-2xl border border-slate-200 bg-white/95 px-4 py-2 shadow-popover">
          <h1 className="text-sm font-extrabold tracking-tight text-slate-900">
            Bus details <span className="font-bengali text-xs font-bold text-slate-500">/ বাসের বিস্তারিত</span>
          </h1>
        </div>
      </div>

      {/* Map / schematic visual */}
      <div className="relative h-[42vh] w-full overflow-hidden bg-[#E5ECE7]">
        <svg className="h-full w-full" viewBox="0 0 400 400" preserveAspectRatio="none" aria-hidden="true">
          <path
            d="M 0 100 L 400 120 M 0 250 L 400 240 M 120 0 L 140 400 M 280 0 L 260 400"
            stroke="#CCD8D0"
            strokeWidth="3"
          />
          <path d="M 50 0 L 350 400 M 0 350 L 400 50" stroke="#D7E2DC" strokeWidth="1.5" />
          <path
            d="M 130 70 L 135 95 L 175 130 L 200 200 L 220 250 L 195 280 L 210 320"
            stroke="#0F7B4F"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <circle cx="130" cy="70" r="8" fill="#1E293B" />
          <circle cx="135" cy="95" r="8" fill="#1E293B" />
          <circle cx="175" cy="130" r="8" fill="#1E293B" />
          <circle cx="195" cy="280" r="8" fill="#1E293B" />

          <g transform="translate(170, 115)">
            <circle cx="10" cy="10" r="6" fill="#2563EB" />
            <path d="M 10 10 L 40 -15" stroke="#1E293B" strokeWidth="1.5" />
            <rect x="42" y="-30" width="85" height="28" rx="6" fill="white" stroke="#CBD5E1" />
            <text x="47" y="-18" fontSize="8" fontWeight="bold" fill="#0F172A">
              Passenger's
            </text>
            <text x="47" y="-8" fontSize="8" fontWeight="bold" fill="#0F172A">
              current stop
            </text>
          </g>

          <g transform="translate(230, 190)">
            <circle cx="0" cy="0" r="32" fill="#0F7B4F" fillOpacity="0.12" stroke="#0F7B4F" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx="0" cy="0" r="18" fill="white" stroke="#0F7B4F" strokeWidth="2" />
            <rect x="-8" y="-8" width="16" height="16" rx="4" fill="#0F7B4F" />
            <rect x="-5" y="-5" width="10" height="5" rx="1" fill="white" />
            <circle cx="-3" cy="4" r="1.5" fill="white" />
            <circle cx="3" cy="4" r="1.5" fill="white" />
            <text x="38" y="-5" fontSize="9" fontWeight="bold" fill="#0F172A">
              Estimated position
            </text>
            <text x="38" y="7" fontSize="8" fontWeight="medium" fill="#64748B">
              (schematic, not live GPS)
            </text>
          </g>
        </svg>
      </div>

      {/* Bottom sheet */}
      <div className="z-10 -mt-6 flex flex-1 flex-col rounded-t-3xl border-t border-slate-200 bg-white p-5 shadow-popover">
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-slate-300" aria-hidden="true" />

        {state === 'loading' && (
          <div className="space-y-3" aria-busy="true">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-7 w-28" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        )}

        {state === 'error' && (
          <ErrorState
            title="Bus details unavailable"
            description="We couldn't load this bus right now. Check your connection and try again."
            onRetry={load}
          />
        )}

        {state === 'ready' && (
          <div className="flex flex-1 flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-lg font-extrabold leading-tight text-slate-900">
                    {bus?.company || 'Unknown operator'}
                  </h2>
                  <p className="truncate text-sm font-bold tracking-tight text-slate-600">
                    {bus?.licensePlate || busId}
                  </p>
                  {bus?.driverName && (
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">Driver: {bus.driverName}</p>
                  )}
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Last update
                  </span>
                  <span className="text-sm font-extrabold text-slate-900">
                    {est?.lastSeenTimeAgo || 'No scan yet'}
                  </span>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2">
                {route?.name ? (
                  <StatusBadge tone="brand">{route.name}</StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">Route not linked</StatusBadge>
                )}
                {est && (
                  <StatusBadge
                    tone={
                      est.crowdStatus === 'high' ? 'danger' : est.crowdStatus === 'medium' ? 'warning' : 'success'
                    }
                  >
                    {est.crowdStatus} crowd
                  </StatusBadge>
                )}
              </div>

              <p className="mt-2 text-xs font-medium text-slate-600">
                {est
                  ? `Last seen at ${est.lastSeenCheckpoint}, ${est.lastSeenTimeAgo}.`
                  : 'No recent checkpoint scan for this bus.'}
              </p>

              {alertError && (
                <div className="mt-3">
                  <InlineAlert tone="error">{alertError}</InlineAlert>
                </div>
              )}

              {/* Crowd breakdown */}
              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900">Onboard now</span>
                  {est && (
                    <span className="text-[11px] font-bold text-slate-500">
                      {sitCount + standCount} passengers
                    </span>
                  )}
                </div>

                {sitCap > 0 && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-slate-700">
                      <span>Sitting</span>
                      <span>
                        {sitCount}/{sitCap}
                      </span>
                    </div>
                    <ProgressBar value={sitPct} tone="brand" label="Sitting capacity used" />
                  </div>
                )}

                {standCap > 0 && (
                  <div className="mt-2.5 space-y-1">
                    <div className="flex justify-between text-[11px] font-bold text-slate-700">
                      <span>Standing</span>
                      <span>
                        {standCount}/{standCap}
                      </span>
                    </div>
                    <ProgressBar
                      value={standPct}
                      tone={standPct > 85 ? 'danger' : standPct > 60 ? 'warning' : 'success'}
                      label="Standing capacity used"
                    />
                  </div>
                )}

                {!est && (
                  <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-status-warningDark">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    No onboard count is available for this bus yet.
                  </p>
                )}
              </div>

              {/* Timeline */}
              {timelineStops.length > 0 && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="mb-3 text-xs font-extrabold text-slate-900">Route checkpoints</p>
                  <ol className="space-y-2">
                    {timelineStops.map((cp, idx) => {
                      const passed = lastSeenIndex >= 0 && idx < lastSeenIndex;
                      const isLast = lastSeenIndex >= 0 && idx === lastSeenIndex;
                      return (
                        <li key={cp.id} className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2',
                              passed
                                ? 'border-pothe bg-pothe text-white'
                                : isLast
                                  ? 'border-pothe bg-white text-pothe'
                                  : 'border-slate-300 bg-white'
                            )}
                          >
                            {passed ? (
                              <Check className="h-3 w-3 stroke-[3]" aria-hidden="true" />
                            ) : isLast ? (
                              <span className="h-2 w-2 rounded-full bg-pothe" />
                            ) : null}
                          </span>
                          <span
                            className={cn(
                              'flex-1 truncate text-xs font-semibold',
                              passed || isLast ? 'text-slate-900' : 'text-slate-500'
                            )}
                          >
                            {cp.name}
                            <span className="ml-1 font-bengali text-[11px] text-slate-400">{cp.nameBn}</span>
                          </span>
                          {isLast && <StatusBadge tone="brand">Last seen</StatusBadge>}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 pb-2 pt-5">
              <button
                type="button"
                onClick={handleSetAlert}
                className={cn(
                  'flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors',
                  alertSet
                    ? 'bg-slate-900 text-white'
                    : 'bg-pothe text-white shadow-xs hover:bg-pothe-dark active:bg-pothe-dark'
                )}
              >
                {alertSet ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-4 w-4" aria-hidden="true" /> Alert subscribed
                  </span>
                ) : (
                  <>
                    <span>Set arrival alert</span>
                    <span className="font-bengali font-semibold text-emerald-100">/ এলার্ট</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  navigate('/submit-complaint', {
                    state: { busLicense: bus?.licensePlate || 'DM-11-2345', against: 'bus' },
                  })
                }
                className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 active:bg-slate-100"
              >
                <BusIcon className="h-4 w-4" aria-hidden="true" />
                <span>Report issue</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
