import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { PotheLogo } from '../components/PotheLogo';
import { useLanguage, Language } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { cn } from '../components/UI';

export const P01_SplashLanguageScreen: React.FC = () => {
  const navigate = useNavigate();
  const { language, setLanguage } = useLanguage();
  const { loginAsGuest } = useAuth();
  const [selectedLang, setSelectedLang] = useState<Language>(language || 'bn');

  const handleContinue = () => {
    setLanguage(selectedLang);
    navigate('/login');
  };

  const handleGuest = () => {
    setLanguage(selectedLang);
    loginAsGuest();
    navigate('/home');
  };

  const options: Array<{ id: Language; label: string; sub: string; bengali?: boolean }> = [
    { id: 'en', label: 'English', sub: 'Continue in English' },
    { id: 'bn', label: 'বাংলা', sub: 'বাংলায় চালিয়ে যান', bengali: true },
  ];

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#EAF5EF] px-6 pb-10 pt-14">
      {/* Subtle transit watermark */}
      <svg
        className="pointer-events-none absolute -bottom-12 -right-12 h-80 w-80 text-pothe opacity-[0.08]"
        viewBox="0 0 200 200"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M20 180 C 60 180, 80 120, 120 120 C 160 120, 170 40, 190 20"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <circle cx="20" cy="180" r="10" fill="white" stroke="currentColor" strokeWidth="6" />
        <circle cx="120" cy="120" r="10" fill="white" stroke="currentColor" strokeWidth="6" />
        <circle cx="190" cy="20" r="10" fill="white" stroke="currentColor" strokeWidth="6" />
      </svg>

      <div className="relative z-10 flex flex-col items-center text-center">
        <PotheLogo size={76} showText />
        <p className="mt-4 text-sm font-semibold text-slate-700">Know your bus before it arrives</p>
        <p className="font-bengali text-sm font-medium text-slate-600">বাস আসার আগেই জানুন</p>
      </div>

      <div className="relative z-10 my-auto py-8">
        <p className="mb-3 text-center text-[11px] font-bold uppercase tracking-widest text-slate-500">
          Choose your language <span className="font-bengali normal-case">/ ভাষা নির্বাচন করুন</span>
        </p>

        <div className="mx-auto grid max-w-sm grid-cols-2 gap-3" role="radiogroup" aria-label="Language">
          {options.map((option) => {
            const isSelected = selectedLang === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedLang(option.id)}
                className={cn(
                  'relative flex h-36 flex-col items-center justify-center rounded-2xl border-2 bg-white px-4 shadow-xs transition-colors',
                  isSelected
                    ? 'border-pothe bg-pothe-50/50 ring-2 ring-pothe/10'
                    : 'border-slate-200 hover:border-slate-300 active:bg-slate-50'
                )}
              >
                {isSelected && (
                  <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-pothe text-white">
                    <Check className="h-3.5 w-3.5 stroke-[3]" aria-hidden="true" />
                  </span>
                )}
                <span
                  className={cn(
                    'text-xl font-extrabold text-slate-900',
                    option.bengali && 'font-bengali text-2xl'
                  )}
                >
                  {option.label}
                </span>
                <span
                  className={cn(
                    'mt-1 text-center text-[11px] font-medium text-slate-500',
                    option.bengali && 'font-bengali'
                  )}
                >
                  {option.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={handleContinue}
          className="h-12 w-full max-w-sm rounded-xl bg-pothe text-sm font-bold text-white shadow-sm transition-colors hover:bg-pothe-dark active:bg-pothe-dark"
        >
          Continue <span className="font-bengali font-semibold text-emerald-100">/ চালিয়ে যান</span>
        </button>

        <button
          type="button"
          onClick={handleGuest}
          className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
        >
          Continue as guest <span className="font-bengali">/ অতিথি হিসেবে দেখুন</span>
        </button>
      </div>
    </div>
  );
};
