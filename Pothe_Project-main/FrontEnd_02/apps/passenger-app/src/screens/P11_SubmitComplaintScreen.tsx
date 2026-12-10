import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Camera, Lock, Check } from 'lucide-react';
import { ComplaintApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import { useAuth } from '../context/AuthContext';
import { Button, InlineAlert, TextInput, cn } from '../components/UI';

const CATEGORIES = [
  'Checker Misbehavior',
  'Inaccurate Count',
  'Overcharging',
  'Reckless Driving',
  'Other',
];

const TARGETS = [
  { id: 'checker', label: 'Checker', labelBn: 'চেকার' },
  { id: 'bus_staff', label: 'Bus staff', labelBn: 'বাস কর্মী' },
  { id: 'bus', label: 'Bus', labelBn: 'বাস' },
] as const;

export const P11_SubmitComplaintScreen: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const stateAgainst =
    (location.state as { against?: 'checker' | 'bus_staff' | 'bus' } | null)?.against || 'checker';
  const stateBus = (location.state as { busLicense?: string } | null)?.busLicense || '';
  const stateCat =
    (location.state as { category?: string } | null)?.category || 'Checker Misbehavior';

  const [against, setAgainst] = useState<'checker' | 'bus_staff' | 'bus'>(stateAgainst);
  const [busPlate, setBusPlate] = useState(stateBus);
  const [category, setCategory] = useState(stateCat);
  const [description, setDescription] = useState('');
  const [hasPhoto, setHasPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setErrorMsg('Please sign in first to submit a complaint.');
      return;
    }
    if (against === 'bus' && !busPlate.trim()) {
      setErrorMsg('Please enter the bus plate number.');
      return;
    }
    if (description.trim().length < 5) {
      setErrorMsg('Please describe what happened (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      await ComplaintApiService.submitComplaint({
        complaintAgainst: against,
        targetName:
          against === 'checker'
            ? 'Checker'
            : against === 'bus_staff'
              ? 'Bus staff'
              : `Bus ${busPlate.trim()}`,
        busLicensePlate: busPlate.trim() || undefined,
        category,
        categoryBn: category,
        description: description.trim(),
      });
      setSuccess(true);
      window.setTimeout(() => navigate('/complaints'), 700);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to submit complaint. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))] shadow-2xs backdrop-blur">
        <h1 className="text-base font-extrabold tracking-tight text-slate-900">
          File a complaint <span className="font-bengali text-sm font-bold text-slate-500">/ অভিযোগ করুন</span>
        </h1>
      </header>

      <div className="flex-1 p-4">
        <form onSubmit={handleSubmit} className="surface-card space-y-4 p-5" noValidate>
          <div>
            <span className="field-label">
              Complaint against <span className="font-bengali text-slate-500">/ কার বিরুদ্ধে</span>
            </span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Complaint against">
              {TARGETS.map((item) => {
                const isSelected = against === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setAgainst(item.id);
                      setErrorMsg(null);
                    }}
                    className={cn(
                      'flex flex-col items-center rounded-xl border px-2 py-2.5 text-xs font-bold transition-colors',
                      isSelected
                        ? 'border-pothe bg-pothe-50 text-pothe-800 ring-1 ring-pothe/20'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    )}
                  >
                    <span>{item.label}</span>
                    <span className="font-bengali text-[10px] font-medium text-slate-500">{item.labelBn}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <TextInput
            label="Bus plate"
            labelBn="বাস নম্বর"
            value={busPlate}
            onChange={(e) => setBusPlate(e.target.value)}
            placeholder="e.g. DM-11-2345"
            hint="Optional unless the complaint is about a specific bus."
          />

          <div>
            <label htmlFor="complaint-category" className="field-label">
              Category <span className="font-bengali text-slate-500">/ বিভাগ</span>
            </label>
            <select
              id="complaint-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="field-input font-semibold"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="complaint-description" className="field-label">
              Describe what happened <span className="font-bengali text-slate-500">/ ঘটনার বিবরণ</span>
              <span className="ml-0.5 text-status-red">*</span>
            </label>
            <textarea
              id="complaint-description"
              rows={4}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                setErrorMsg(null);
              }}
              maxLength={500}
              placeholder="What happened, where, and when?"
              className="field-input min-h-[104px] resize-y font-medium leading-relaxed"
            />
            <p className="mt-1 text-right text-[10px] font-medium text-slate-400">
              {description.length}/500
            </p>
          </div>

          <div>
            <span className="field-label">
              Add photo (optional) <span className="font-bengali text-slate-500">/ ছবি যুক্ত করুন</span>
            </span>
            <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-3">
              <button
                type="button"
                onClick={() => setHasPhoto((v) => !v)}
                aria-pressed={hasPhoto}
                className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 shadow-2xs transition-colors hover:bg-slate-50 active:bg-slate-100"
              >
                <Camera className="h-6 w-6" aria-hidden="true" />
              </button>
              <p className="flex-1 text-[11px] font-medium text-slate-500">
                {hasPhoto
                  ? 'A sample photo is attached for this complaint.'
                  : 'Tap to attach a photo (optional).'}
              </p>
              {hasPhoto && (
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-pothe text-white">
                  <Check className="h-4 w-4" aria-hidden="true" />
                </span>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-pothe-200 bg-pothe-50 p-3 text-xs font-medium text-pothe-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-pothe" aria-hidden="true" />
            <span>Your identity is hidden from the person you report.</span>
          </div>

          {errorMsg && <InlineAlert tone="error">{errorMsg}</InlineAlert>}
          {success && <InlineAlert tone="success">Complaint submitted. Redirecting…</InlineAlert>}

          <Button type="submit" size="lg" fullWidth loading={submitting} disabled={success}>
            {submitting ? 'Submitting…' : 'Submit complaint'}
            <span className="font-bengali font-semibold text-emerald-100">/ জমা দিন</span>
          </Button>
        </form>
      </div>

      <BottomNavBar />
    </div>
  );
};
