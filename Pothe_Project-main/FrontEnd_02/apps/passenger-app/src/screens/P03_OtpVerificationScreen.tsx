import React, { useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, RefreshCw, Delete } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, cn } from '../components/UI';

const OTP_LENGTH = 6;

export const P03_OtpVerificationScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { register } = useAuth();
  const regState = (location.state as {
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
  }) || {};
  const phone = regState.phone || '1712-345678';

  const [digits, setDigits] = useState<string[]>(Array(OTP_LENGTH).fill(''));
  const [activeIdx, setActiveIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const code = useMemo(() => digits.join(''), [digits]);
  const isComplete = code.length === OTP_LENGTH && digits.every((d) => d !== '');

  const handleKeyPress = (num: string) => {
    if (activeIdx >= OTP_LENGTH) return;
    const next = [...digits];
    next[activeIdx] = num;
    setDigits(next);
    setActiveIdx(Math.min(activeIdx + 1, OTP_LENGTH));
    setErrorMsg(null);
  };

  const handleBackspace = () => {
    if (activeIdx === 0) return;
    const targetIdx = digits[activeIdx] ? activeIdx : activeIdx - 1;
    const next = [...digits];
    next[targetIdx] = '';
    setDigits(next);
    setActiveIdx(targetIdx);
  };

  const handleVerify = async () => {
    if (!regState.password || !regState.name) {
      navigate('/register');
      return;
    }
    if (!isComplete) {
      setErrorMsg('Please enter the full 6-digit code.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    const res = await register({
      name: regState.name,
      email: regState.email,
      phone: `+880 ${phone}`,
      password: regState.password,
    });
    setSubmitting(false);
    if (res.success) {
      navigate('/home');
    } else {
      setErrorMsg(res.error || 'Registration failed. Please try again.');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg">
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-pothe px-4 pb-3.5 pt-[max(14px,env(safe-area-inset-top))] text-white shadow-sm">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white transition-colors hover:bg-black/15 active:bg-black/25"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="truncate text-base font-extrabold tracking-tight">
          Verify your phone <span className="font-bengali text-sm font-bold text-emerald-100">/ ফোন যাচাই করুন</span>
        </h1>
      </header>

      <div className="flex flex-1 flex-col items-center px-6 pb-4 pt-8">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-pothe-200 bg-pothe-50 text-pothe shadow-xs">
          <ShieldCheck className="h-7 w-7" aria-hidden="true" />
        </div>

        <h2 className="text-center text-lg font-extrabold tracking-tight text-slate-900">
          Enter 6-digit code
          <span className="mt-0.5 block font-bengali text-sm font-bold text-slate-600">৬-সংখ্যার কোড দিন</span>
        </h2>
        <p className="mt-2 max-w-xs text-center text-xs font-medium text-slate-600">
          Sent via SMS to <span className="font-bold text-slate-900">+880 {phone}</span>
        </p>

        <div className="mt-7 flex items-center gap-2.5" role="group" aria-label="One-time code">
          {digits.map((digit, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIdx(idx)}
              aria-label={`Digit ${idx + 1}${digit ? `: ${digit}` : ', empty'}`}
              className={cn(
                'flex h-14 w-11 items-center justify-center rounded-xl border-2 bg-white text-xl font-extrabold shadow-2xs transition-all',
                activeIdx === idx
                  ? 'border-pothe text-slate-900 ring-2 ring-pothe/20'
                  : digit
                    ? 'border-slate-300 text-slate-900'
                    : 'border-slate-200 text-slate-400'
              )}
            >
              {digit || (activeIdx === idx ? <span className="h-0.5 w-2 animate-pulse rounded bg-pothe" /> : '')}
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2 text-xs">
          <span className="font-medium text-slate-600">Didn't get the code?</span>
          <button
            type="button"
            onClick={() => {
              setDigits(['7', '2', '9', '4', '1', '5']);
              setActiveIdx(OTP_LENGTH);
              setErrorMsg(null);
            }}
            className="inline-flex items-center gap-1 font-extrabold text-pothe hover:underline"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Resend OTP
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setDigits(['1', '2', '3', '4', '5', '6']);
            setActiveIdx(OTP_LENGTH);
            setErrorMsg(null);
          }}
          className="mt-4 rounded-full bg-slate-200 px-3 py-1 text-[11px] font-bold text-slate-700 transition-colors hover:bg-slate-300"
        >
          Auto-fill demo code (123456)
        </button>

        {errorMsg && (
          <div className="mt-4 w-full max-w-sm">
            <InlineAlert tone="error">{errorMsg}</InlineAlert>
          </div>
        )}

        <Button
          size="lg"
          fullWidth
          loading={submitting}
          disabled={!isComplete}
          onClick={handleVerify}
          className="mt-5 max-w-sm"
        >
          {submitting ? 'Creating account…' : 'Verify & continue'}
          <span className="font-bengali font-semibold text-emerald-100">/ যাচাই করুন</span>
        </Button>

        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-3 text-xs font-bold text-slate-600 underline underline-offset-2 hover:text-slate-900"
        >
          Change phone number
        </button>
      </div>

      <div className="border-t border-slate-300/70 bg-slate-200/90 p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-xs grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => handleKeyPress(n)}
              className="flex h-12 items-center justify-center rounded-xl bg-white text-lg font-bold text-slate-900 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-200"
            >
              {n}
            </button>
          ))}
          <div className="h-12" aria-hidden="true" />
          <button
            type="button"
            onClick={() => handleKeyPress('0')}
            className="flex h-12 items-center justify-center rounded-xl bg-white text-lg font-bold text-slate-900 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-200"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="flex h-12 items-center justify-center rounded-xl bg-white text-slate-800 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-200"
          >
            <Delete className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
