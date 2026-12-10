import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Building,
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  Radio,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

type PortalRole = 'government' | 'bus_owner';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<PortalRole>('government');
  const [identifier, setIdentifier] = useState('planning@dtca.gov.bd');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickLoading, setQuickLoading] = useState<PortalRole | null>(null);

  const goToPortal = (nextRole: PortalRole) => {
    navigate(nextRole === 'government' ? '/gov/overview' : '/owner/fleet');
  };

  const handleRoleChange = (newRole: PortalRole) => {
    setRole(newRole);
    setError(null);
    setIdentifier(
      newRole === 'government' ? 'planning@dtca.gov.bd' : 'rafiqul@thikanabus.com'
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError('Please provide your ID/email and password.');
      return;
    }

    setLoading(true);
    setError(null);
    const res = await login(role, identifier.trim(), password);
    setLoading(false);
    if (res.success) {
      goToPortal(role);
    } else {
      setError(res.error || 'Invalid credentials.');
    }
  };

  const handleQuickLogin = async (targetRole: PortalRole) => {
    const email =
      targetRole === 'government' ? 'planning@dtca.gov.bd' : 'rafiqul@thikanabus.com';
    setRole(targetRole);
    setIdentifier(email);
    setPassword('PotheDemo#2026');
    setQuickLoading(targetRole);
    setError(null);
    const res = await login(targetRole, email, 'PotheDemo#2026');
    setQuickLoading(null);
    if (res.success) {
      goToPortal(targetRole);
    } else {
      setError(res.error || 'Demo login failed.');
    }
  };

  const busy = loading || quickLoading !== null;

  return (
    <div className="min-h-screen bg-neutral-bg">
      <div className="mx-auto grid min-h-screen max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-2 lg:px-8">
        {/* Brand / context panel */}
        <section className="order-2 lg:order-1">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pothe text-2xl font-extrabold text-white shadow-card">
              প
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-neutral-900">
                Pothe (পথে) Transit Portal
              </h1>
              <p className="text-xs font-semibold text-neutral-500">
                Government intelligence &amp; fleet operations
              </p>
            </div>
          </div>

          <h2 className="mt-8 max-w-md text-2xl font-extrabold leading-tight tracking-tight text-neutral-900 sm:text-3xl">
            One portal for Dhaka&apos;s transit oversight.
          </h2>
          <p className="mt-3 max-w-md text-sm font-medium leading-relaxed text-neutral-600">
            Monitor geofence-verified passenger counts, corridor congestion, operator compliance,
            and citizen grievances in a single audited workspace.
          </p>

          <ul className="mt-6 space-y-3 text-sm">
            {[
              'Live checkpoint telemetry from human checkers',
              'Demand prediction and corridor load analytics',
              'Statutory export for DTCA and BRTA reporting',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5 font-medium text-neutral-700">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-pothe-50 text-pothe">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-8 inline-flex items-center gap-2 rounded-full border border-status-successBorder bg-status-successLight px-3 py-1.5 text-[11px] font-bold text-emerald-800">
            <Radio className="h-3.5 w-3.5 text-status-green" aria-hidden="true" />
            <span>Live checkpoint network</span>
          </div>
        </section>

        {/* Sign-in card */}
        <section className="order-1 lg:order-2">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-card sm:p-8">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-neutral-900">Sign in</h2>
              <p className="mt-1 text-xs font-medium text-neutral-500">
                Choose your operating role to continue.
              </p>
            </div>

            <div className="mt-5">
              <span className="field-label">Select operating role</span>
              <div className="mt-1 grid grid-cols-2 gap-2 rounded-xl border border-neutral-200 bg-neutral-100 p-1">
                {(
                  [
                    { id: 'government' as const, label: 'Government', icon: Building2 },
                    { id: 'bus_owner' as const, label: 'Bus owner', icon: Building },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const active = role === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => handleRoleChange(option.id)}
                      aria-pressed={active}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-bold transition-colors',
                        active
                          ? 'border border-neutral-200 bg-white text-pothe shadow-2xs'
                          : 'text-neutral-600 hover:text-neutral-900'
                      )}
                    >
                      <Icon className={cn('h-4 w-4', active ? 'text-pothe' : 'text-neutral-500')} aria-hidden="true" />
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <InlineAlert tone="error" className="mt-4">
                {error}
              </InlineAlert>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
              <TextInput
                label={role === 'government' ? 'DTCA officer ID / official email' : 'Operator company ID / email'}
                required
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  setError(null);
                }}
                leftIcon={Mail}
                placeholder={
                  role === 'government' ? 'planning@dtca.gov.bd' : 'rafiqul@thikanabus.com'
                }
                autoComplete="username"
                className="font-medium"
              />

              <TextInput
                label="Password"
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                leftIcon={Lock}
                placeholder="Enter your password"
                autoComplete="current-password"
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-800"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                }
              />

              <Button type="submit" size="lg" fullWidth loading={loading} disabled={busy}>
                {loading ? 'Authenticating…' : 'Sign in'}
                {!loading && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </Button>
            </form>

            <div className="mt-6 border-t border-neutral-200 pt-5">
              <p className="text-center text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                Seeded demo accounts
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleQuickLogin('government')}
                  disabled={busy}
                  className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2.5 text-left transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="block text-xs font-bold text-neutral-900">
                    {quickLoading === 'government' ? 'Signing in…' : 'Gov (DTCA)'}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] font-medium text-neutral-500">
                    Dr. Shahabuddin
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('bus_owner')}
                  disabled={busy}
                  className="rounded-xl border border-neutral-300 bg-neutral-50 px-3 py-2.5 text-left transition-colors hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="block text-xs font-bold text-neutral-900">
                    {quickLoading === 'bus_owner' ? 'Signing in…' : 'Owner (Thikana)'}
                  </span>
                  <span className="mt-0.5 block truncate text-[10px] font-medium text-neutral-500">
                    Al-Haj Rafiqul
                  </span>
                </button>
              </div>
            </div>
          </div>

          <p className="mx-auto mt-5 flex max-w-md items-center justify-center gap-1.5 px-4 text-center text-[11px] font-medium text-neutral-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-status-green" aria-hidden="true" />
            <span>SE231 capstone transit infrastructure · simulated security protocol</span>
          </p>
        </section>
      </div>
    </div>
  );
};
