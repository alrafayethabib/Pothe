import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Server, Lock, UserRound } from 'lucide-react';
import {
  getApiBaseUrl,
  resetPasswordForIdentifier,
  setApiBaseUrl,
  testApiConnection,
} from '@pothe/api-client';
import { PotheLogo } from '../components/PotheLogo';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

export const P04_LoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { language, toggleLanguage } = useLanguage();
  const { login, loginWithGoogle, loginAsGuest } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [serverStatus, setServerStatus] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMsg('Please enter your email/phone and password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const result = await login(identifier, password);
    setSubmitting(false);
    if (result.success) {
      navigate('/home');
    } else {
      setErrorMsg(result.error || 'Login failed. Please check your credentials.');
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setInfoMsg(null);
    const result = await loginWithGoogle();
    setSubmitting(false);
    if (result.success) {
      navigate('/home');
    } else {
      setErrorMsg(result.error || 'Google sign-in failed.');
    }
  };

  const handleForgotPassword = async () => {
    if (!identifier.trim() || !identifier.includes('@')) {
      setErrorMsg('Enter your registered email address first, then click Forgot password.');
      return;
    }
    try {
      setErrorMsg(null);
      await resetPasswordForIdentifier(identifier);
      setInfoMsg(`Password reset email sent to ${identifier.trim().toLowerCase()}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  const handleGuest = () => {
    loginAsGuest();
    navigate('/home');
  };

  const fillDemoAccount = () => {
    setIdentifier('ramim@example.com');
    setPassword('PotheDemo#2026');
    setErrorMsg(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="flex-1 px-6 pb-8 pt-[max(16px,env(safe-area-inset-top))]">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label="Toggle language"
            className="rounded-full border border-pothe-200 bg-pothe-50 px-3 py-1 text-[11px] font-bold text-pothe transition-colors hover:bg-pothe-100"
          >
            {language === 'en' ? 'EN | বাং' : 'বাং | EN'}
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center">
          <PotheLogo size={68} />
          <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
            Welcome back <span className="font-bengali text-lg font-bold text-slate-500">/ স্বাগতম</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500">Log in to track your bus and get alerts.</p>
        </div>

        <form onSubmit={handleLogin} className="mt-8 space-y-4" noValidate>
          <TextInput
            label="Email or phone number"
            labelBn="ইমেইল বা ফোন"
            required
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="name@gmail.com or +880 17…"
            leftIcon={UserRound}
            autoComplete="username"
          />

          <TextInput
            label="Password"
            labelBn="পাসওয়ার্ড"
            required
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="Enter your password"
            leftIcon={Lock}
            autoComplete="current-password"
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <div className="flex items-center justify-between gap-2 text-xs">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded accent-pothe"
              />
              <span className="font-medium text-slate-700">Remember me</span>
            </label>

            <button
              type="button"
              onClick={handleForgotPassword}
              className="font-bold text-pothe hover:underline"
            >
              Forgot password?
            </button>
          </div>

          {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}
          {infoMsg && <InlineAlert tone="success">{infoMsg}</InlineAlert>}

          <Button type="submit" size="lg" fullWidth loading={submitting}>
            {submitting ? 'Signing in…' : 'Log in'}
            <span className="font-bengali font-semibold text-emerald-100">/ লগইন</span>
          </Button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={fillDemoAccount}
              className="text-[11px] font-bold text-pothe hover:underline"
            >
              Fill seeded demo passenger
            </button>
          </div>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">or</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
            className={cn(
              'flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-800 shadow-2xs transition-colors',
              'hover:bg-slate-50 active:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60'
            )}
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98 3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          <button
            type="button"
            onClick={handleGuest}
            className="flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700 transition-colors hover:bg-slate-50 active:bg-slate-100"
          >
            Continue as guest
            <span className="font-bengali font-semibold text-slate-500">/ অতিথি হিসেবে দেখুন</span>
          </button>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-100 px-6 pb-[max(20px,env(safe-area-inset-bottom))] pt-5 text-center">
        <p className="text-xs font-medium text-slate-600">
          Don't have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="font-extrabold text-pothe hover:underline"
          >
            Sign up <span className="font-bengali">/ সাইন আপ</span>
          </button>
        </p>

        <div>
          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 transition-colors hover:text-slate-800"
          >
            <Server className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showServerConfig ? 'Hide server URL' : 'Server connection settings'}</span>
          </button>

          {showServerConfig && (
            <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-left">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Wi-Fi', url: 'http://172.20.72.182:4000/api/v1' },
                  { label: 'Emulator', url: 'http://10.0.2.2:4000/api/v1' },
                  { label: 'USB/Local', url: 'http://127.0.0.1:4000/api/v1' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setServerUrl(preset.url);
                      setApiBaseUrl(preset.url);
                      setServerStatus(null);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[10px] font-bold text-slate-700 transition-colors hover:bg-slate-100"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  aria-label="API base URL"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 outline-none focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setApiBaseUrl(serverUrl);
                    const res = await testApiConnection(serverUrl);
                    setServerStatus(res.message);
                  }}
                  className="rounded-lg bg-pothe px-3 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-pothe-dark"
                >
                  Test
                </button>
              </div>
              {serverStatus && (
                <p className="text-[11px] font-semibold text-slate-700" role="status">
                  {serverStatus}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
