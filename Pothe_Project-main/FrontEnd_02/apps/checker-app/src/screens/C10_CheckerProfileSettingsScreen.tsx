import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  LogOut,
  PhoneCall,
  Server,
  ChevronDown,
  ShieldAlert,
  BadgeCheck,
} from 'lucide-react';
import { getApiBaseUrl, setApiBaseUrl } from '@pothe/api-client';
import { CheckerBottomNav } from '../components/CheckerBottomNav';
import { useChecker } from '../context/CheckerContext';
import { Button, InlineAlert, cn } from '../components/UI';

export const C10_CheckerProfileSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const {
    user,
    largeTextMode,
    setLargeTextMode,
    language,
    setLanguage,
    currentShift,
    pendingSyncCount,
    logout,
  } = useChecker();

  const [apiUrl, setApiUrl] = useState(() => getApiBaseUrl());
  const [urlSaved, setUrlSaved] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [showPinHelp, setShowPinHelp] = useState(false);

  const handleLogout = async () => {
    setLogoutError(null);
    if (pendingSyncCount > 0) {
      setLogoutError(
        `You have ${pendingSyncCount} unsynced entr${pendingSyncCount === 1 ? 'y' : 'ies'}. Sync them before logging out.`
      );
      return;
    }
    if (!window.confirm('Log out of the checker app?')) return;
    await logout();
    navigate('/login');
  };

  const initials = (user?.name || 'CH')
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const staffBadge = ((user as { loginId?: string } | null)?.loginId || 'CHK-8801').toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-6 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-extrabold tracking-tight">
            Checker profile <span className="font-bengali text-sm font-bold text-emerald-100">/ প্রোফাইল</span>
          </h1>
          <span className="rounded-full border border-white/20 bg-black/20 px-3 py-0.5 text-[10px] font-bold text-emerald-100">
            Active shift
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-xl font-extrabold text-pothe shadow-md">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-extrabold text-white">{user?.name || 'Checker'}</h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/20 bg-black/20 px-1.5 py-0.5 text-[10px] font-bold">
                <BadgeCheck className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                #{staffBadge}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-emerald-100">{user?.phone || ''}</p>
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card space-y-3 p-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
            <span className="text-xs font-semibold text-slate-500">
              Assigned stop <span className="font-bengali">/ চেকপয়েন্ট</span>
            </span>
            <span className="text-right text-xs font-bold text-slate-900">{currentShift.checkpointName}</span>
          </div>
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2.5">
            <span className="text-xs font-semibold text-slate-500">Authorized route</span>
            <span className="text-right text-xs font-bold text-slate-900">{currentShift.route}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-500">Current shift</span>
            <span className="text-right text-xs font-bold text-pothe">{currentShift.shiftHours}</span>
          </div>
        </div>

        <div className="surface-card divide-y divide-slate-100 overflow-hidden">
          <div className="flex items-center justify-between gap-3 p-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Large text mode <span className="font-bengali font-semibold text-slate-500">/ বড় হরফ</span>
              </h3>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">Better legibility in direct sunlight</p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={largeTextMode}
              aria-label="Toggle large text mode"
              onClick={() => setLargeTextMode(!largeTextMode)}
              className={cn(
                'flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
                largeTextMode ? 'bg-pothe' : 'bg-slate-300'
              )}
            >
              <span
                className={cn(
                  'h-5 w-5 rounded-full bg-white shadow-md transition-transform',
                  largeTextMode ? 'translate-x-5' : 'translate-x-0'
                )}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3 p-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Language <span className="font-bengali font-semibold text-slate-500">/ ভাষা</span>
              </h3>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">English &amp; বাংলা</p>
            </div>

            <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {(['en', 'bn'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                    lang === 'bn' && 'font-bengali',
                    language === lang ? 'bg-white text-pothe shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {lang === 'en' ? 'EN' : 'বাং'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowPinHelp((v) => !v)}
            aria-expanded={showPinHelp}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">Change PIN / password</h3>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">Handled by your admin</p>
            </div>
            <ChevronDown
              className={cn('h-4 w-4 text-slate-400 transition-transform', showPinHelp && 'rotate-180')}
              aria-hidden="true"
            />
          </button>

          {showPinHelp && (
            <div className="bg-slate-50 px-4 py-3 text-[11px] font-medium leading-relaxed text-slate-600">
              PIN and password changes are performed by your admin. Call dispatch at{' '}
              <a href="tel:16216" className="font-bold text-pothe underline">
                16216
              </a>
              .
            </div>
          )}

          <a
            href="tel:16216"
            className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-slate-50"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900">Help / contact admin</h3>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">Dispatch support: 16216</p>
            </div>
            <PhoneCall className="h-4 w-4 text-pothe" aria-hidden="true" />
          </a>
        </div>

        <div className="surface-card space-y-2 p-4">
          <label htmlFor="checker-api-url" className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Server className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>API server URL</span>
          </label>
          <div className="flex gap-2">
            <input
              id="checker-api-url"
              type="text"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="field-input flex-1 font-mono text-[11px]"
            />
            <button
              type="button"
              onClick={() => {
                setApiBaseUrl(apiUrl);
                setUrlSaved(true);
                window.setTimeout(() => setUrlSaved(false), 1500);
              }}
              className="shrink-0 rounded-xl bg-pothe px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-pothe-dark"
            >
              {urlSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>

        {pendingSyncCount > 0 ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-status-warningBorder bg-status-warningLight p-3.5 text-xs font-semibold text-status-warningDark">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {pendingSyncCount} unsynced entr{pendingSyncCount === 1 ? 'y' : 'ies'}. Sync before logging out to
              avoid losing unsent counts.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 rounded-xl border border-status-successBorder bg-status-successLight p-3.5 text-xs font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-status-green" aria-hidden="true" />
            <span>All entries are synced. It is safe to log out.</span>
          </div>
        )}

        {logoutError && <InlineAlert tone="error">{logoutError}</InlineAlert>}

        <Button variant="danger" fullWidth leftIcon={LogOut} onClick={handleLogout}>
          Log out <span className="font-bengali font-semibold">/ লগআউট</span>
        </Button>
      </div>

      <CheckerBottomNav />
    </div>
  );
};
