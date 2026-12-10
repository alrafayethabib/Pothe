import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

export const P02_RegistrationScreen: React.FC = () => {
  const navigate = useNavigate();
  const { loginWithGoogle } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(true);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleSignUp = async () => {
    setGoogleLoading(true);
    setErrorMsg(null);
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (res.success) {
      navigate('/home');
    } else {
      setErrorMsg(res.error || 'Google sign-in failed.');
    }
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!email.trim() && phone.replace(/\D/g, '').length < 6) {
      setErrorMsg('Please provide your email or a valid phone number.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (!agreed) {
      setErrorMsg('Please accept the terms and privacy policy to continue.');
      return;
    }
    setErrorMsg(null);
    navigate('/otp', {
      state: {
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || '1712-345678',
        password,
      },
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))] backdrop-blur">
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Go back"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 active:bg-slate-200"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900">
          Create account <span className="font-bengali text-sm font-bold text-slate-500">/ অ্যাকাউন্ট খুলুন</span>
        </h1>
      </header>

      <div className="flex-1 px-5 pb-8 pt-5">
        <p className="text-xs font-medium leading-relaxed text-slate-600">
          Register with your phone number to file complaints and get alerts.
        </p>

        <form onSubmit={handleSendOtp} className="mt-5 space-y-4" noValidate>
          <TextInput
            label="Full name"
            labelBn="আপনার নাম"
            required
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setErrorMsg(null);
            }}
            placeholder="e.g. Rahim Uddin"
            autoComplete="name"
          />

          <TextInput
            label="Email"
            labelBn="ইমেইল (ঐচ্ছিক)"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            leftIcon={Mail}
            autoComplete="email"
            hint="Optional if you register with a phone number."
          />

          <div>
            <label htmlFor="phone-input" className="field-label">
              Phone number <span className="font-bengali text-slate-500">/ মোবাইল নম্বর</span>
              <span className="ml-0.5 text-status-red">*</span>
            </label>
            <div className="flex items-stretch overflow-hidden rounded-xl border border-slate-300 bg-white transition focus-within:border-pothe focus-within:ring-2 focus-within:ring-pothe/15">
              <span className="flex items-center gap-1.5 border-r border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-700">
                <Phone className="h-4 w-4 text-slate-400" aria-hidden="true" />
                +880
              </span>
              <input
                id="phone-input"
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="1712-345678"
                autoComplete="tel"
                className="w-full bg-transparent px-3.5 py-3 text-sm font-semibold text-slate-900 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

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
            placeholder="At least 6 characters"
            leftIcon={Lock}
            autoComplete="new-password"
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

          <label className="flex cursor-pointer items-start gap-2.5 pt-1">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => {
                setAgreed(e.target.checked);
                if (e.target.checked) setErrorMsg(null);
              }}
              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-pothe"
            />
            <span className="text-xs font-medium leading-relaxed text-slate-700">
              I agree to the <span className="font-bold text-pothe underline">Terms &amp; Privacy Policy</span>
            </span>
          </label>

          {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}

          <Button type="submit" size="lg" fullWidth disabled={!agreed}>
            Send OTP <span className="font-bengali font-semibold text-emerald-100">/ ওটিপি পাঠান</span>
          </Button>

          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">or</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            disabled={googleLoading}
            onClick={handleGoogleSignUp}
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
            <span>{googleLoading ? 'Connecting…' : 'Continue with Google'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs font-medium text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-extrabold text-pothe hover:underline"
          >
            Log in <span className="font-bengali">/ লগইন করুন</span>
          </button>
        </p>
      </div>
    </div>
  );
};
