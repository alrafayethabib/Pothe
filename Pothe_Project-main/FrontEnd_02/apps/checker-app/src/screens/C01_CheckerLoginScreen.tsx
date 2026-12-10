import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Server, Lock, BadgeCheck } from 'lucide-react';
import { getApiBaseUrl, setApiBaseUrl, testApiConnection } from '@pothe/api-client';
import { useChecker } from '../context/CheckerContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

export const C01_CheckerLoginScreen: React.FC = () => {
  const navigate = useNavigate();
  const { language, toggleLanguage, login } = useChecker();

  const [checkerId, setCheckerId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(() => getApiBaseUrl());
  const [serverStatus, setServerStatus] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkerId.trim() || !password) {
      setErrorMsg('Please enter your checker ID and password.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await login(checkerId, password);
    setSubmitting(false);
    if (res.success) {
      navigate('/shift');
    } else {
      setErrorMsg(res.error || 'Login failed.');
    }
  };

  const fillDemo = () => {
    setCheckerId('CHK-8801');
    setPassword('PotheDemo#2026');
    setErrorMsg(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg">
      <header className="bg-pothe px-6 pb-8 pt-[max(20px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-lg font-extrabold">
              P
            </div>
            <span className="text-xl font-extrabold tracking-tight">Pothe</span>
          </div>

          <button
            type="button"
            onClick={toggleLanguage}
            aria-label="Toggle language"
            className="rounded-full border border-white/30 bg-white/15 px-3 py-1 text-[11px] font-bold transition-colors hover:bg-white/25"
          >
            {language === 'en' ? 'EN | বাং' : 'বাং | EN'}
          </button>
        </div>

        <h1 className="mt-6 text-xl font-extrabold tracking-tight">
          Checker portal <span className="font-bengali text-base font-bold text-emerald-100">/ চেকার পোর্টাল</span>
        </h1>
        <p className="mt-1 text-xs font-medium text-emerald-100">Passenger count entry for authorized checkers.</p>
      </header>

      <div className="z-10 -mt-6 flex flex-1 flex-col px-6 pb-8">
        <form onSubmit={handleLogin} className="surface-card space-y-5 p-6" noValidate>
          <TextInput
            label="Checker ID or phone"
            labelBn="চেকার আইডি বা ফোন"
            required
            placeholder="e.g. CHK-8801"
            value={checkerId}
            onChange={(e) => {
              setCheckerId(e.target.value);
              setErrorMsg(null);
            }}
            leftIcon={BadgeCheck}
            autoComplete="username"
            className="font-semibold"
          />

          <TextInput
            label="Password"
            labelBn="পাসওয়ার্ড"
            required
            type={showPass ? 'text' : 'password'}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrorMsg(null);
            }}
            leftIcon={Lock}
            autoComplete="current-password"
            rightSlot={
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

          <Button type="submit" size="lg" fullWidth loading={submitting} className="h-14">
            {submitting ? 'Signing in…' : 'Log in'}
            <span className="font-bengali font-semibold text-emerald-100">/ লগইন</span>
          </Button>

          <div className="text-center">
            <button
              type="button"
              onClick={fillDemo}
              className="text-xs font-bold text-pothe hover:underline"
            >
              Fill seeded demo checker (CHK-8801)
            </button>
          </div>
        </form>

        <div className="mt-6 text-center">
          <p className="text-xs font-medium text-slate-500">
            Account created by admin. Contact admin if you cannot log in.
          </p>

          <button
            type="button"
            onClick={() => setShowServerConfig((v) => !v)}
            className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 hover:text-slate-800"
          >
            <Server className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{showServerConfig ? 'Hide server URL' : 'Server connection settings'}</span>
          </button>

          {showServerConfig && (
            <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 bg-white p-3 text-left shadow-2xs">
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
                    className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[10px] font-bold text-slate-700 transition-colors hover:bg-slate-100"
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
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-800 outline-none focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                />
                <button
                  type="button"
                  onClick={async () => {
                    setApiBaseUrl(serverUrl);
                    const res = await testApiConnection(serverUrl);
                    setServerStatus(res.message);
                  }}
                  className={cn('rounded-lg bg-pothe px-3 py-1.5 text-[11px] font-bold text-white hover:bg-pothe-dark')}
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
