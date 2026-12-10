import React, { useCallback, useEffect, useState } from 'react';
import { Bus, MapPin, Users, AlertCircle, Clock, RefreshCw } from 'lucide-react';
import type { EstimatedBus, Route } from '@pothe/mock-data';
import { BusApiService } from '@pothe/api-client';
import { Button, ErrorState, Skeleton, cn } from './UI';

export const LiveFleetMap: React.FC<{ filterCompany?: string }> = ({ filterCompany }) => {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string>('');
  const [estimatedBuses, setEstimatedBuses] = useState<EstimatedBus[]>([]);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [routesState, setRoutesState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busesState, setBusesState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');

  const loadRoutes = useCallback(() => {
    setRoutesState('loading');
    BusApiService.getRoutes({ activeOnly: true })
      .then((list) => {
        setRoutes(list);
        setSelectedRouteId((current) => {
          if (current && list.some((route) => route.id === current)) return current;
          return list[0]?.id ?? '';
        });
        setRoutesState('ready');
      })
      .catch(() => setRoutesState('error'));
  }, []);

  useEffect(() => {
    loadRoutes();
  }, [loadRoutes]);

  const route = routes.find((item) => item.id === selectedRouteId) || routes[0] || null;

  useEffect(() => {
    if (!route) {
      setEstimatedBuses([]);
      setBusesState('idle');
      return;
    }
    const lastCheckpoint = route.checkpoints[route.checkpoints.length - 1]?.id;
    if (!lastCheckpoint) {
      setEstimatedBuses([]);
      setBusesState('ready');
      return;
    }

    let active = true;
    setBusesState('loading');
    setEstimatedBuses([]);
    setSelectedBusId(null);
    BusApiService.getBusesBehindPassenger({
      routeId: route.id,
      checkpointId: lastCheckpoint,
      direction: 'up',
    })
      .then((res) => {
        if (!active) return;
        setEstimatedBuses([...res.mostLikely, ...res.lessLikely]);
        setBusesState('ready');
      })
      .catch(() => {
        if (active) setBusesState('error');
      });

    return () => {
      active = false;
    };
  }, [route]);

  const buses = estimatedBuses.filter((bus) => {
    if (filterCompany && bus.company !== filterCompany) return false;
    return bus.routeId === route?.id;
  });

  const selectedBus = buses.find((bus) => bus.id === selectedBusId) || buses[0] || null;

  if (routesState === 'loading') {
    return (
      <div className="surface-card space-y-4 p-5" aria-busy="true">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-8 w-40" />
        </div>
        <Skeleton className="h-40 w-full" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      </div>
    );
  }

  if (routesState === 'error') {
    return (
      <ErrorState
        title="Live fleet telemetry unavailable"
        description="Routes and checkpoint estimates could not be loaded. Check the backend connection and retry."
        onRetry={loadRoutes}
      />
    );
  }

  if (routes.length === 0) {
    return (
      <div className="surface-card flex flex-col items-center px-6 py-10 text-center">
        <Bus className="h-7 w-7 text-neutral-400" aria-hidden="true" />
        <h3 className="mt-2 text-sm font-bold text-neutral-900">No active corridors</h3>
        <p className="mt-1 max-w-sm text-xs font-medium text-neutral-500">
          There are no active routes to monitor right now. Fleet positions appear once a route is
          active and checkers begin recording counts.
        </p>
      </div>
    );
  }

  return (
    <section className="surface-card overflow-hidden" aria-label="Live fleet telemetry">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-900">
            <span className="h-2 w-2 shrink-0 rounded-full bg-status-green" aria-hidden="true" />
            <span>Dhaka transit corridor · live telemetry</span>
          </h2>
          <p className="mt-0.5 text-xs font-medium text-neutral-500">
            Checkpoint detections and estimated inter-stop trajectories
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="live-fleet-route" className="font-medium text-neutral-500">
            Corridor
          </label>
          <select
            id="live-fleet-route"
            value={route?.id ?? ''}
            onChange={(event) => setSelectedRouteId(event.target.value)}
            className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-800 outline-none transition focus:border-pothe focus:ring-2 focus:ring-pothe/15"
          >
            {routes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.origin} ↔ {item.destination})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-5">
        {/* Corridor checkpoints */}
        <div className="overflow-x-auto pb-2">
          <div className="relative min-w-[560px] px-4 py-6">
            <div className="absolute left-8 right-8 top-1/2 h-2 -translate-y-1/2 rounded-full bg-pothe-100" aria-hidden="true" />

            <div className="relative z-10 flex items-center justify-between gap-3">
              {(route?.checkpoints || []).map((checkpoint, index) => {
                const crowdClass =
                  checkpoint.crowdLevel === 'high'
                    ? 'border-crowd-high bg-crowd-high text-white'
                    : checkpoint.crowdLevel === 'medium'
                      ? 'border-crowd-med bg-crowd-med text-neutral-900'
                      : 'border-crowd-low bg-crowd-low text-white';

                return (
                  <div key={checkpoint.id} className="flex min-w-16 flex-col items-center text-center">
                    <span className="mb-1.5 text-[10px] font-semibold text-neutral-500">
                      CP #{index + 1}
                    </span>
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-full border-4 shadow-xs',
                        crowdClass
                      )}
                    >
                      <MapPin className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="mt-2 max-w-24">
                      <p className="text-xs font-bold leading-tight text-neutral-800">
                        {checkpoint.name}
                      </p>
                      <p className="mt-0.5 font-bengali text-[10px] leading-none text-neutral-500">
                        {checkpoint.nameBn}
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-neutral-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-neutral-600">
                        {checkpoint.crowdLevel || 'normal'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-dashed border-neutral-200 pt-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-neutral-500">
            <span>Active fleet tracking on route</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="font-bold text-neutral-800">{buses.length}</span>
              <span>vehicle{buses.length === 1 ? '' : 's'} in transit</span>
              <button
                type="button"
                onClick={() => {
                  if (!route) return;
                  const checkpointId = route.checkpoints[route.checkpoints.length - 1]?.id;
                  if (!checkpointId) return;
                  setSelectedBusId(null);
                  setBusesState('loading');
                  BusApiService.getBusesBehindPassenger({
                    routeId: route.id,
                    checkpointId,
                    direction: 'up',
                  })
                    .then((res) => {
                      setEstimatedBuses([...res.mostLikely, ...res.lessLikely]);
                      setBusesState('ready');
                    })
                    .catch(() => setBusesState('error'));
                }}
                aria-label="Refresh live fleet positions"
                className="ml-1 inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
              >
                <RefreshCw className={cn('h-3.5 w-3.5', busesState === 'loading' && 'animate-spin')} aria-hidden="true" />
              </button>
            </span>
          </div>

          {busesState === 'loading' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          )}

          {busesState === 'error' && (
            <div className="rounded-xl border border-status-dangerBorder bg-status-dangerLight p-4 text-xs font-semibold text-red-900">
              Estimated fleet positions could not be loaded. The checkpoint timeline above is still
              current.
            </div>
          )}

          {busesState === 'ready' && buses.length === 0 && (
            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center">
              <Bus className="mx-auto h-6 w-6 text-neutral-400" aria-hidden="true" />
              <p className="mt-2 text-xs font-bold text-neutral-700">No buses currently estimated</p>
              <p className="mt-0.5 text-[11px] font-medium text-neutral-500">
                {filterCompany
                  ? `No ${filterCompany} vehicles are mid-route on this corridor.`
                  : 'No vehicles have been detected between checkpoints on this corridor.'}
              </p>
            </div>
          )}

          {busesState === 'ready' && buses.length > 0 && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {buses.map((bus) => {
                const isSelected = selectedBus?.id === bus.id;
                const crowdTone =
                  bus.crowdStatus === 'high'
                    ? 'bg-status-dangerLight text-status-red'
                    : bus.crowdStatus === 'medium'
                      ? 'bg-status-warningLight text-status-warningDark'
                      : 'bg-status-successLight text-status-green';

                return (
                  <button
                    key={bus.id}
                    type="button"
                    onClick={() => setSelectedBusId(bus.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      'rounded-xl border p-3 text-left transition-colors',
                      isSelected
                        ? 'border-pothe bg-pothe-50/50 ring-2 ring-pothe/15'
                        : 'border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50/60'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-pothe text-white">
                          <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-neutral-900">{bus.licensePlate}</p>
                          <p className="truncate text-[10px] font-medium text-neutral-500">{bus.company}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-bold text-neutral-700">
                        ETA {bus.etaMinutes}m
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-neutral-600">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                        {bus.sittingCount} sit / {bus.standingCount} stand
                      </span>
                      <span className={cn('rounded-sm px-1.5 py-0.5 text-[9px] font-bold uppercase', crowdTone)}>
                        {bus.crowdStatus}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center gap-1 text-[10px] text-neutral-500">
                      <Clock className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                      <span>
                        Last at {bus.lastSeenCheckpoint} ({bus.lastSeenTimeAgo})
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {selectedBus && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-neutral-200 bg-neutral-50/70 p-4 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                Selected vehicle
              </span>
              <span className="text-sm font-bold text-neutral-900">{selectedBus.licensePlate}</span>
              <span className="ml-1.5 text-neutral-500">({selectedBus.company})</span>
            </div>
            <div className="h-7 w-px bg-neutral-300" />
            <div>
              <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                Confidence
              </span>
              <span className="text-sm font-extrabold text-pothe">{selectedBus.confidenceScore}%</span>
              <span className="ml-1 text-neutral-500">position match</span>
            </div>
            <div className="hidden h-7 w-px bg-neutral-300 sm:block" />
            <div className="hidden sm:block">
              <span className="block text-[10px] font-semibold uppercase text-neutral-500">
                Occupancy
              </span>
              <span className="font-bold text-neutral-900">
                {selectedBus.sittingCount + selectedBus.standingCount} /{' '}
                {selectedBus.sittingCapacity + selectedBus.standingCapacity} pax
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedBus.missingAtLastCheckpoint && (
              <span className="flex items-center gap-1 rounded-md bg-status-dangerLight px-2 py-1 text-[11px] font-semibold text-status-red">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Bypassed checkpoint</span>
              </span>
            )}
            <span className="text-[11px] text-neutral-500">
              {Math.round(selectedBus.currentSegmentProgress * 100)}% to next stop
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
