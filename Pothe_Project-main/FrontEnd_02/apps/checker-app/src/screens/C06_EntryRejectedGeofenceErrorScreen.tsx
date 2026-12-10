import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertCircle, AlertTriangle, Check, X, RefreshCw, ArrowLeft } from 'lucide-react';
import type { Bus } from '@pothe/mock-data';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, InlineAlert, cn } from '../components/UI';

interface GeofenceState {
  bus?: Bus;
  sitting?: number;
  standing?: number;
  direction?: 'up' | 'down';
  message?: string;
}

function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const C06_EntryRejectedGeofenceErrorScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { assignment, currentShift, setIsInsideGeofence } = useChecker();

  const navState = (location.state as GeofenceState | null) || {};
  const [retrying, setRetrying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [distance, setDistance] = useState<number | null>(null);

  const handleRetryLocation = () => {
    setErrorMsg(null);
    setDistance(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErrorMsg('GPS is not available on this device. Move closer to the checkpoint and try again.');
      return;
    }

    setRetrying(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const radius = assignment?.checkpointLocation?.radiusMeters ?? null;
        const d = distanceMeters(pos.coords.latitude, pos.coords.longitude, currentShift.lat, currentShift.lng);
        setDistance(Math.round(d));
        setRetrying(false);

        if (radius === null) {
          setErrorMsg(
            'Your position was read, but the checkpoint geofence radius is unknown. Ask your admin to confirm the assignment.'
          );
          return;
        }
        if (d <= radius) {
          setIsInsideGeofence(true);
          navigate('/enter-counts', {
            state: {
              bus: navState.bus,
              busId: navState.bus?.id,
              direction: navState.direction,
              sitting: navState.sitting,
              standing: navState.standing,
            },
          });
        } else {
          setIsInsideGeofence(false);
          setErrorMsg(
            `You are still about ${Math.round(d)} m from the checkpoint (allowed ${radius} m). Move closer and retry.`
          );
        }
      },
      () => {
        setRetrying(false);
        setErrorMsg('Could not read your GPS location. Enable location permission and try again.');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="flex min-h-screen flex-col justify-between pb-24">
      <header className="bg-status-red px-5 pb-5 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/shift')}
            aria-label="Back to dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition-colors hover:bg-black/15"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-extrabold tracking-tight">Entry not accepted</h1>
            <p className="truncate font-bengali text-xs font-semibold text-red-100">এন্ট্রি গ্রহণ করা হয়নি</p>
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card space-y-4 border-status-dangerBorder p-5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-status-red">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              <span>Geofence check failed</span>
            </div>
            <p className="mt-2 text-xs font-medium leading-relaxed text-slate-700">
              You were outside the{' '}
              <span className="font-bold text-slate-900">{currentShift.checkpointName}</span> checkpoint area
              {distance !== null ? ` (about ${distance} m away)` : ''}.
              {navState.message ? ` ${navState.message}` : ''}
            </p>
          </div>

          <div className="flex h-44 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            <svg className="h-full w-full" viewBox="0 0 300 160" aria-hidden="true">
              <line x1="20" y1="60" x2="280" y2="120" stroke="#A7F3D0" strokeWidth="8" strokeLinecap="round" />
              <circle cx="140" cy="85" r="45" fill="#ECFDF5" stroke="#0F7B4F" strokeWidth="2" strokeDasharray="4 4" />
              <circle cx="140" cy="85" r="5" fill="#0F7B4F" />
              <text x="140" y="32" textAnchor="middle" fill="#0F7B4F" fontSize="10" fontWeight="bold">
                {currentShift.checkpointName} geofence
              </text>
              <circle cx="230" cy="110" r="7" fill="#2563EB" stroke="white" strokeWidth="2" />
              <text x="230" y="130" textAnchor="middle" fill="#2563EB" fontSize="10" fontWeight="bold">
                You
              </text>
            </svg>
          </div>
        </div>

        <div className="surface-card space-y-2.5 p-5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">Validation checks</h2>

          <div className="flex items-center gap-2.5 text-xs font-semibold text-status-green">
            <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
            <span>Passenger counts are whole numbers</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-status-red">
            <X className="h-4 w-4 stroke-[3]" aria-hidden="true" />
            <span>Checker GPS coordinate out of bounds</span>
          </div>
          <div className="flex items-center gap-2.5 text-xs font-semibold text-status-green">
            <Check className="h-4 w-4 stroke-[3]" aria-hidden="true" />
            <span>Standing count within bus threshold</span>
          </div>
        </div>

        {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

        <div className="space-y-3 pt-1">
          <Button size="lg" fullWidth loading={retrying} leftIcon={RefreshCw} onClick={handleRetryLocation}>
            Retry location check
          </Button>

          <Button variant="outline" fullWidth onClick={() => navigate('/shift')}>
            Back to dashboard
          </Button>
        </div>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
