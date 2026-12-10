import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Pencil, Bus, Route as RouteIcon } from 'lucide-react';
import type { Route } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingList,
  SectionHeader,
  StatusBadge,
  cn,
} from '../components/UI';

type FilterKey = 'best' | 'traffic' | 'distance';

const FILTERS: Array<{ key: FilterKey; label: string; labelBn: string }> = [
  { key: 'best', label: 'Best match', labelBn: 'সেরা' },
  { key: 'traffic', label: 'Least traffic', labelBn: 'কম যানজট' },
  { key: 'distance', label: 'Shortest', labelBn: 'কম দূরত্ব' },
];

export const P06_RouteResultsScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const origin = (location.state as { origin?: string } | null)?.origin || 'Mirpur 10';
  const destination = (location.state as { destination?: string } | null)?.destination || 'Motijheel';

  const [filter, setFilter] = useState<FilterKey>('best');
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadRoutes = React.useCallback(() => {
    let active = true;
    setLoading(true);
    setError(false);
    BusApiService.getRoutes({ activeOnly: true })
      .then((data) => {
        if (active) setRoutes(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadRoutes(), [loadRoutes]);

  const sortedRoutes = useMemo(() => {
    const copy = [...routes];
    if (filter === 'distance') {
      return copy.sort((a, b) => a.distanceKm - b.distanceKm);
    }
    if (filter === 'traffic') {
      const rank = { light: 0, moderate: 1, heavy: 2 };
      return copy.sort((a, b) => rank[a.trafficLevel] - rank[b.trafficLevel]);
    }
    return copy.sort((a, b) => Number(Boolean(b.isRecommended)) - Number(Boolean(a.isRecommended)));
  }, [routes, filter]);

  const handleViewBuses = (routeId: string) => {
    navigate('/buses-behind', { state: { routeId, origin, destination } });
  };

  const trafficTone = (level: Route['trafficLevel']) =>
    level === 'light' ? 'success' : level === 'moderate' ? 'warning' : 'danger';

  const trafficLabel = (level: Route['trafficLevel']) =>
    level === 'light' ? 'Light traffic' : level === 'moderate' ? 'Moderate traffic' : 'Heavy traffic';

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))] shadow-2xs backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Go back"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900">
              {origin} <span className="text-slate-400">→</span> {destination}
            </h1>
            <p className="text-[11px] font-semibold text-slate-500">Available routes today</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/home')}
            aria-label="Edit search"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 active:bg-slate-200"
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="-mx-1 mt-3 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 no-scrollbar" role="tablist">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                {f.label}
                <span className={cn('ml-1 font-bengali text-[10px]', active ? 'text-slate-300' : 'text-slate-400')}>
                  {f.labelBn}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        {loading && <LoadingList count={3} label="Finding live routes…" />}

        {!loading && error && (
          <ErrorState
            title="Could not load routes"
            description="We couldn't reach the live route service. Check your connection and try again."
            onRetry={loadRoutes}
          />
        )}

        {!loading && !error && sortedRoutes.length === 0 && (
          <EmptyState
            icon={RouteIcon}
            title="No active routes found"
            description="There are no routes running right now. Try a different destination or check back later."
            action={
              <Button variant="outline" size="sm" onClick={() => navigate('/home')}>
                Change destination
              </Button>
            }
          />
        )}

        {!loading &&
          !error &&
          sortedRoutes.map((route) => {
            const isRec = route.isRecommended;
            return (
              <article
                key={route.id}
                className={cn(
                  'surface-card p-4',
                  isRec && 'border-pothe/40 ring-1 ring-pothe/20'
                )}
              >
                {isRec && (
                  <div className="mb-2.5">
                    <StatusBadge tone="brand">
                      Recommended
                      <span className="font-bengali normal-case">/ প্রস্তাবিত</span>
                    </StatusBadge>
                  </div>
                )}

                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-pothe-200 bg-pothe-50 text-pothe">
                    <Bus className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-sm font-extrabold leading-tight text-slate-900">{route.name}</h2>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500">{route.via}</p>
                  </div>
                  <StatusBadge tone={trafficTone(route.trafficLevel)}>{trafficLabel(route.trafficLevel)}</StatusBadge>
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-center">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Distance</dt>
                    <dd className="text-sm font-extrabold text-slate-900">{route.distanceKm} km</dd>
                  </div>
                  <div className="border-x border-slate-200">
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Duration</dt>
                    <dd className="text-sm font-extrabold text-slate-900">{route.durationMin} min</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">Behind you</dt>
                    <dd className="text-sm font-extrabold text-slate-900">
                      {route.busesBehindCount} {route.busesBehindCount === 1 ? 'bus' : 'buses'}
                    </dd>
                  </div>
                </dl>

                <Button
                  fullWidth
                  variant={isRec ? 'primary' : 'outline'}
                  className={cn('mt-3.5', !isRec && 'border-pothe text-pothe hover:bg-pothe-50')}
                  onClick={() => handleViewBuses(route.id)}
                >
                  View buses <span className="font-bengali font-semibold opacity-80">/ বাস দেখুন</span>
                </Button>
              </article>
            );
          })}

        {!loading && !error && sortedRoutes.length > 0 && (
          <p className="pt-1 text-center text-[11px] font-medium text-slate-500">
            Ranked by distance and live traffic
          </p>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};
