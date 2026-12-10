import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CheckCircle2, Bus as BusIcon, ArrowRight } from 'lucide-react';
import type { Bus } from '@pothe/mock-data';
import { CheckerApiService } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, EmptyState, ErrorState, LoadingList, cn } from '../components/UI';

export const C03_SelectBusIdScreen: React.FC = () => {
  const navigate = useNavigate();
  const { currentShift } = useChecker();

  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [search, setSearch] = useState('');
  const [buses, setBuses] = useState<Bus[]>([]);
  const [selectedBusId, setSelectedBusId] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadBuses = useCallback(() => {
    let active = true;
    setState('loading');
    CheckerApiService.getRegisteredBuses()
      .then((list) => {
        if (!active) return;
        setBuses(list);
        if (list.length > 0) setSelectedBusId(list[0].id);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadBuses(), [loadBuses]);

  const filteredBuses = buses.filter(
    (b) =>
      b.licensePlate.toLowerCase().includes(search.toLowerCase()) ||
      b.company.toLowerCase().includes(search.toLowerCase())
  );

  const selectedBus = buses.find((b) => b.id === selectedBusId) || null;

  const handleNext = () => {
    if (!selectedBus) return;
    navigate('/enter-counts', { state: { busId: selectedBus.id, bus: selectedBus, direction } });
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-extrabold tracking-tight">
            Select bus <span className="font-bengali text-sm font-bold text-emerald-100">/ বাস নির্বাচন</span>
          </h1>
          <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold">Step 1 of 3</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Direction">
          {(['up', 'down'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              role="tab"
              aria-selected={direction === dir}
              onClick={() => setDirection(dir)}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-colors',
                direction === dir
                  ? 'bg-white text-pothe shadow-xs'
                  : 'bg-black/20 text-emerald-100 hover:bg-black/30'
              )}
            >
              <span className="capitalize">{dir}</span>
              <span className="font-bengali font-semibold">
                ({dir === 'up' ? 'উর্ধ্বগামী' : 'নিম্নগামী'})
              </span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 space-y-3.5 p-4">
        <div>
          <label htmlFor="bus-search" className="sr-only">
            Search buses
          </label>
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-300 bg-white px-4 py-3 shadow-2xs transition focus-within:border-pothe focus-within:ring-2 focus-within:ring-pothe/15">
            <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              id="bus-search"
              type="text"
              placeholder="Type bus number or operator…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        <p className="px-1 text-[11px] font-semibold text-slate-600">
          Registered buses on <span className="font-bold text-slate-900">{currentShift.route}</span>
        </p>

        {state === 'loading' && <LoadingList count={3} label="Loading registered buses…" />}

        {state === 'error' && (
          <ErrorState
            title="Could not load buses"
            description="The registered bus list is unavailable. Check your connection and retry."
            onRetry={loadBuses}
          />
        )}

        {state === 'ready' && filteredBuses.length === 0 && (
          <EmptyState
            icon={BusIcon}
            title={search ? 'No matching buses' : 'No buses registered'}
            description={
              search
                ? 'Try a different plate number or operator name.'
                : 'No buses are registered for this route yet.'
            }
          />
        )}

        {state === 'ready' && filteredBuses.length > 0 && (
          <div className="space-y-3" role="radiogroup" aria-label="Select a bus">
            {filteredBuses.map((bus) => {
              const isSelected = selectedBusId === bus.id;
              return (
                <button
                  key={bus.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedBusId(bus.id)}
                  className={cn(
                    'flex min-h-[72px] w-full items-center justify-between gap-3 rounded-2xl border-2 bg-white p-4 text-left shadow-2xs transition-colors',
                    isSelected
                      ? 'border-pothe bg-pothe-50/40'
                      : 'border-slate-200 hover:border-slate-300'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                        isSelected ? 'bg-pothe text-white' : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      {isSelected ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <BusIcon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-sm font-extrabold text-slate-900">{bus.licensePlate}</h2>
                      <p className="truncate text-xs font-medium text-slate-500">
                        {bus.company} · <span className="font-bengali">{bus.companyBn}</span>
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {direction === 'up' ? 'Up' : 'Down'}
                    </span>
                    <span className="mt-1 block text-[10px] font-medium text-slate-400">
                      Cap {bus.totalCapacity}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-2">
          <Button size="lg" fullWidth disabled={!selectedBus} onClick={handleNext}>
            Next: enter counts
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
