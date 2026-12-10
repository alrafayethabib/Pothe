import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  Lock,
  Bell,
  HelpCircle,
  ChevronRight,
  ChevronDown,
  LogOut,
  CheckCircle2,
  Edit3,
  Server,
} from 'lucide-react';
import { AuthApiService, getApiBaseUrl, setApiBaseUrl } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'P';
  const parts = cleaned.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

type InfoPanel = 'privacy' | 'help' | null;

export const P14_ProfileSettingsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
  const { user, isGuest, logout, updateProfile } = useAuth();

  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [apiUrl, setApiUrl] = useState(() => getApiBaseUrl());
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoPanel, setInfoPanel] = useState<InfoPanel>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
      setPhone(user.phone || '');
    }
  }, [user]);

  const handleLanguageChange = async (lang: 'en' | 'bn') => {
    setLanguage(lang);
    if (user) {
      try {
        await AuthApiService.updateMe({ language: lang });
      } catch {
        // Local preference is already applied.
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiBaseUrl(apiUrl);
    if (!user) {
      navigate('/login');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    const res = await updateProfile(name, email, phone);
    setSaving(false);
    if (res.success) {
      setSavedSuccess(true);
      window.setTimeout(() => setSavedSuccess(false), 2500);
    } else {
      setErrorMsg(res.error || 'Could not save your profile. Please try again.');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = user?.name || (isGuest ? 'Guest traveler' : 'Not signed in');
  const initials = getInitials(displayName);

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="bg-pothe px-5 pb-6 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-extrabold tracking-tight">
            Profile <span className="font-bengali text-sm font-bold text-emerald-100">/ প্রোফাইল</span>
          </h1>
          <span className="rounded-full border border-white/20 bg-black/20 px-3 py-1 text-[10px] font-bold text-emerald-100">
            Pothe v1.0
          </span>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-xl font-extrabold text-pothe shadow-md">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-extrabold text-white">{displayName}</h2>
              {user?.isVerified && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white">
                  <CheckCircle2 className="h-3 w-3 text-emerald-300" aria-hidden="true" />
                  Verified
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs font-medium text-emerald-100">
              {user?.email || user?.phone || 'Sign in to sync your profile and complaints'}
            </p>
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-white underline underline-offset-2 hover:text-emerald-100"
            >
              <Edit3 className="h-3 w-3" aria-hidden="true" />
              {isEditing ? 'Close editor' : 'Edit profile'}
              <span className="font-bengali font-semibold">/ এডিট</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        <div className="surface-card divide-y divide-slate-100 overflow-hidden">
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Globe className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Language <span className="font-bengali font-semibold text-slate-500">/ ভাষা</span>
                </h3>
                <p className="text-xs font-medium text-slate-500">
                  {language === 'en' ? 'English (current)' : 'বাংলা (সক্রিয়)'}
                </p>
              </div>
            </div>

            <div className="flex items-center rounded-xl bg-slate-100 p-1">
              {(['en', 'bn'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => handleLanguageChange(lang)}
                  className={cn(
                    'rounded-lg px-3 py-1 text-xs font-bold transition-colors',
                    lang === 'bn' && 'font-bengali',
                    language === lang ? 'bg-white text-pothe shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  {lang === 'en' ? 'English' : 'বাংলা'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInfoPanel(infoPanel === 'privacy' ? null : 'privacy')}
            aria-expanded={infoPanel === 'privacy'}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Lock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Privacy &amp; permissions</h3>
                <p className="text-xs font-medium text-slate-500">Location, geofencing, camera</p>
              </div>
            </div>
            <ChevronDown
              className={cn('h-4 w-4 text-slate-400 transition-transform', infoPanel === 'privacy' && 'rotate-180')}
              aria-hidden="true"
            />
          </button>

          {infoPanel === 'privacy' && (
            <div className="bg-slate-50 px-4 py-3 text-xs font-medium leading-relaxed text-slate-600">
              <p>
                <span className="font-bold text-slate-800">Location:</span> used for nearby bus discovery and stop
                detection only.
              </p>
              <p className="mt-1.5">
                <span className="font-bold text-slate-800">Camera:</span> used only when you attach a photo to a
                complaint.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('/alerts')}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
                <p className="text-xs font-medium text-slate-500">Congestion alerts, checker updates</p>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setInfoPanel(infoPanel === 'help' ? null : 'help')}
            aria-expanded={infoPanel === 'help'}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Help &amp; support</h3>
                <p className="text-xs font-medium text-slate-500">FAQs, Citizen Transit Charter</p>
              </div>
            </div>
            <ChevronDown
              className={cn('h-4 w-4 text-slate-400 transition-transform', infoPanel === 'help' && 'rotate-180')}
              aria-hidden="true"
            />
          </button>

          {infoPanel === 'help' && (
            <div className="bg-slate-50 px-4 py-3 text-xs font-medium leading-relaxed text-slate-600">
              Pothe Passenger Helpline:{' '}
              <a href="tel:16216" className="font-bold text-pothe underline">
                16216
              </a>{' '}
              (toll-free, 24/7).
            </div>
          )}
        </div>

        {isEditing && (
          <form onSubmit={handleSave} className="surface-card space-y-3.5 p-5" noValidate>
            <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
              <Edit3 className="h-4 w-4 text-pothe" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-slate-900">Edit personal information</h3>
            </div>

            {user ? (
              <>
                <TextInput
                  label="Full name"
                  labelBn="পুরো নাম"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
                <TextInput
                  label="Email address"
                  labelBn="ইমেইল"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
                <TextInput
                  label="Phone number"
                  labelBn="ফোন"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 17…"
                  autoComplete="tel"
                />
              </>
            ) : (
              <InlineAlert tone="warning">
                You are browsing as a guest. Sign in to save your profile.
              </InlineAlert>
            )}

            <div>
              <label htmlFor="api-url" className="field-label">
                <span className="inline-flex items-center gap-1">
                  <Server className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  API server URL
                </span>
              </label>
              <input
                id="api-url"
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                className="field-input font-mono text-[11px]"
              />
            </div>

            {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}
            {savedSuccess && <InlineAlert tone="success">Profile saved.</InlineAlert>}

            <Button type="submit" fullWidth loading={saving} disabled={!user}>
              {saving ? 'Saving…' : user ? 'Save changes' : 'Sign in to save'}
              <span className="font-bengali font-semibold opacity-80">/ সংরক্ষণ</span>
            </Button>
          </form>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-status-red/40 bg-white text-xs font-bold text-status-red shadow-2xs transition-colors hover:bg-status-dangerLight active:bg-status-dangerLight"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{user ? 'Log out' : 'Back to login'}</span>
          <span className="font-bengali font-semibold">/ লগআউট</span>
        </button>
      </div>

      <BottomNavBar />
    </div>
  );
};
