import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpDown,
  Bell,
  Bus as BusIcon,
  MapPin,
  RefreshCw,
  Search,
} from 'lucide-react';
import type { EstimatedBus } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  EmptyState,
  ErrorState,
  InlineAlert,
  SectionHeader,
  Skeleton,
  StatusBadge,
  cn,
} from '../components/UI';

const RECENT_DESTINATIONS = [
  { name: 'Farmgate', nameBn: 'ফার্মগেট' },
  { name: 'Motijheel', nameBn: 'মতিঝিল' },
  { name: 'Shahbag', nameBn: 'শাহবাগ' },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export const P05_HomeDestinationSearchScreen: React.FC = () => {
  const navigate = useNavigate();
  const { language, toggleLanguage } = useLanguage();
  const { user } = useAuth();

  const [origin, setOrigin] = useState('Mirpur 10');
  const [destination, setDestination] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [nearbyBuses, setNearbyBuses] = useState<EstimatedBus[]>([]);
  const [nearbyState, setNearbyState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadNearbyBuses = React.useCallback(() => {
    let active = true;
    setNearbyState('loading');
    BusApiService.getBusesBehindPassenger({
      routeId: 'route-7',
      checkpointId: 'cp-kazipara',
      direction: 'up',
    })
      .then((res) => {
        if (!active) return;
        setNearbyBuses([...res.mostLikely, ...res.lessLikely]);
        setNearbyState('ready');
      })
      .catch(() => {
        if (active) setNearbyState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const cleanup = loadNearbyBuses();
    return cleanup;
  }, [loadNearbyBuses]);

  const userName = user?.name ? user.name.split(' ')[0] : 'Traveler';
  const greeting = useMemo(getGreeting, []);

  const handleSwap = () => {
    if (!destination.trim()) return;
    setOrigin(destination);
    setDestination(origin);
    setFormError(null);
  };

  const goToResults = (targetDestination: string) => {
    navigate('/route-results', { state: { origin: origin.trim(), destination: targetDestination } });
  };

  const handleFindBuses = (e: React.FormEvent) => {
    e.preventDefault();
    if (!origin.trim()) {
      setFormError('Please enter your start point.');
      return;
    }
    if (!destination.trim()) {
      setFormError('Please enter a destination to find buses.');
      return;
    }
    setFormError(null);
    goToResults(destination.trim());
  };

  const selectRecent = (dest: string) => {
    setDestination(dest);
    setFormError(null);
    goToResults(dest);
  };

  const visibleBuses = nearbyBuses.slice(0, 3);

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      {/* Greeting header */}
      <header className="px-5 pt-[max(16px,env(safe-area-inset-top))] pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pothe <span className="font-bengali">/ পথে</span>
            </p>
            <h1 className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-slate-900">
              {greeting}, {userName}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Know your bus before it arrives
              <span className="font-bengali"> / বাস আসার আগেই জানুন</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Toggle language"
              className="h-9 rounded-full border border-slate-300 bg-white px-3 text-[11px] font-bold text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-100"
            >
              {language === 'en' ? 'EN | বাং' : 'বাং | EN'}
            </button>

            <button
              type="button"
              onClick={() => navigate('/alerts')}
              aria-label="View alerts"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-100"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-status-red ring-2 ring-white" />
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-5 px-5">
        {/* Pilot route context */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-pothe-200 bg-pothe-50 px-3.5 py-2">
          <span className="text-[11px] font-bold text-pothe-800">
            Pilot route <span className="font-bengali">/ পাইলট রুট</span>
          </span>
          <span className="text-[11px] font-semibold text-pothe-900">Thikana Paribahan</span>
        </div>

        {/* Primary search card */}
        <form onSubmit={handleFindBuses} className="surface-card space-y-4 p-4" noValidate>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-slate-900">
                Where are you going?
              </h2>
              <p className="text-xs font-medium text-slate-500 font-bengali">আপনি কোথায় যাবেন?</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-pothe-50 px-2 py-1 text-[10px] font-bold text-pothe-800">
              <span className="h-1.5 w-1.5 rounded-full bg-pothe" aria-hidden="true" />
              GPS ready
            </span>
          </div>

          {/* Origin */}
          <div>
            <label htmlFor="origin-input" className="field-label">
              Start point <span className="font-bengali text-slate-500">/ কোথা থেকে</span>
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span
                  className="absolute left-3.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-pothe ring-4 ring-pothe/10"
                  aria-hidden="true"
                />
                <input
                  id="origin-input"
                  type="text"
                  value={origin}
                  onChange={(e) => {
                    setOrigin(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="Enter start point"
                  autoComplete="off"
                  className="field-input pl-9 font-semibold"
                />
              </div>
              <button
                type="button"
                onClick={handleSwap}
                disabled={!destination.trim()}
                aria-label="Swap start and destination"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-pothe shadow-2xs transition-colors hover:bg-pothe-50 disabled:cursor-not-allowed disabled:text-slate-300"
              >
                <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Destination */}
          <div>
            <label htmlFor="destination-input" className="field-label">
              Destination <span className="font-bengali text-slate-500">/ গন্তব্য</span>
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="destination-input"
                type="text"
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  setFormError(null);
                }}
                placeholder="Search destination / গন্তব্য খুঁজুন"
                autoComplete="off"
                className="field-input pl-10 font-semibold"
              />
            </div>
          </div>

          {formError && <InlineAlert tone="error">{formError}</InlineAlert>}

          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-pothe text-sm font-bold text-white shadow-sm transition-colors hover:bg-pothe-dark active:bg-pothe-dark"
          >
            <BusIcon className="h-4 w-4" aria-hidden="true" />
            <span>Find buses</span>
            <span className="font-bengali font-semibold text-emerald-100">/ বাস খুঁজুন</span>
          </button>
        </form>

        {/* Recent destinations */}
        <section aria-label="Recent destinations">
          <SectionHeader title="Recent destinations" titleBn="সাম্প্রতিক গন্তব্য" />
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
            {RECENT_DESTINATIONS.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => selectRecent(item.name)}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-pothe-200 hover:bg-pothe-50 active:bg-pothe-100"
              >
                <MapPin className="h-3.5 w-3.5 text-pothe" aria-hidden="true" />
                <span>{item.name}</span>
                <span className="font-bengali font-semibold text-slate-500">{item.nameBn}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Nearby buses */}
        <section aria-label="Buses near you">
          <SectionHeader
            title="Buses near you"
            titleBn="আপনার কাছে বাস"
            action={
              <button
                type="button"
                onClick={() => navigate('/buses-behind')}
                className="text-xs font-bold text-pothe hover:text-pothe-dark"
              >
                See all →
              </button>
            }
          />

          {nearbyState === 'loading' && (
            <div className="flex gap-3 overflow-hidden pb-1" aria-busy="true">
              {[0, 1].map((i) => (
                <div key={i} className="w-56 shrink-0 space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                  <div className="flex justify-between">
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-3 w-full" />
                </div>
              ))}
            </div>
          )}

          {nearbyState === 'error' && (
            <ErrorState
              title="Could not load nearby buses"
              description="Live bus data is unavailable right now. Check your connection and retry."
              onRetry={loadNearbyBuses}
            />
          )}

          {nearbyState === 'ready' && visibleBuses.length === 0 && (
            <EmptyState
              icon={BusIcon}
              title="No buses detected nearby"
              description="No live observations are available for this route yet. Try refreshing in a moment."
              action={
                <button
                  type="button"
                  onClick={loadNearbyBuses}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-pothe"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </button>
              }
            />
          )}

          {nearbyState === 'ready' && visibleBuses.length > 0 && (
            <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2 no-scrollbar">
              {visibleBuses.map((bus) => (
                <button
                  key={bus.id}
                  type="button"
                  onClick={() => navigate('/bus-detail', { state: { busId: bus.id } })}
                  className="w-60 shrink-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition-colors hover:border-pothe-300 hover:shadow-sm active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900">{bus.licensePlate}</p>
                      <p className="truncate text-xs font-medium text-slate-500">{bus.company}</p>
                    </div>
                    <StatusBadge tone="brand">ETA {bus.etaMinutes}m</StatusBadge>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
                    <span className="font-semibold text-slate-600">
                      {bus.sittingCount} sitting · {bus.standingCount} standing
                    </span>
                    <span
                      className={cn(
                        'font-bold',
                        bus.crowdStatus === 'high'
                          ? 'text-status-red'
                          : bus.crowdStatus === 'medium'
                            ? 'text-status-amber'
                            : 'text-status-green'
                      )}
                    >
                      {bus.crowdStatus === 'high' ? 'Crowded' : bus.crowdStatus === 'medium' ? 'Filling' : 'Seats free'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <BottomNavBar />
    </div>
  );
};
