import React, { useId } from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Info,
  Loader2,
  type LucideIcon,
} from 'lucide-react';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ---------------------------------- Button --------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-pothe text-white shadow-xs hover:bg-pothe-dark active:bg-pothe-dark disabled:bg-pothe/60',
  secondary:
    'bg-slate-900 text-white shadow-xs hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-500',
  outline:
    'border border-slate-300 bg-white text-slate-800 shadow-2xs hover:bg-slate-50 active:bg-slate-100 disabled:text-slate-400',
  ghost: 'text-slate-700 hover:bg-slate-100 active:bg-slate-200 disabled:text-slate-400',
  danger:
    'border border-status-red/30 bg-white text-status-red hover:bg-status-red/5 active:bg-status-red/10 disabled:text-status-red/50',
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-11 gap-2 rounded-xl px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-sm',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
  leftIcon?: LucideIcon;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  leftIcon: LeftIcon,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={cn(
      'inline-flex select-none items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed',
      buttonVariants[variant],
      buttonSizes[size],
      fullWidth && 'w-full',
      className
    )}
    {...rest}
  >
    {loading ? (
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
    ) : (
      LeftIcon && <LeftIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
    )}
    {children}
  </button>
);

/* -------------------------------- IconButton ------------------------------- */

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: LucideIcon;
}

export const IconButton: React.FC<IconButtonProps> = ({
  label,
  icon: Icon,
  className,
  ...rest
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    className={cn(
      'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 active:bg-slate-200',
      className
    )}
    {...rest}
  >
    <Icon className="h-5 w-5" aria-hidden="true" />
  </button>
);

/* --------------------------------- FormField ------------------------------- */

interface FieldShellProps {
  label?: string;
  labelBn?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}

const FieldShell: React.FC<FieldShellProps> = ({
  label,
  labelBn,
  hint,
  error,
  required,
  htmlFor,
  children,
}) => (
  <div>
    {label && (
      <label htmlFor={htmlFor} className="field-label">
        {label}
        {labelBn && <span className="ml-1 font-bengali text-slate-500">/ {labelBn}</span>}
        {required && <span className="ml-0.5 text-status-red">*</span>}
      </label>
    )}
    {children}
    {hint && !error && <p className="mt-1 text-[11px] font-medium text-slate-500">{hint}</p>}
    {error && (
      <p className="field-error" role="alert">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{error}</span>
      </p>
    )}
  </div>
);

export interface TextInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelBn?: string;
  hint?: string;
  error?: string;
  leftIcon?: LucideIcon;
  rightSlot?: React.ReactNode;
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(
  (
    { label, labelBn, hint, error, leftIcon: LeftIcon, rightSlot, className, id, required, ...rest },
    ref
  ) => {
    const autoId = useId();
    const inputId = id || autoId;

    return (
      <FieldShell
        label={label}
        labelBn={labelBn}
        hint={hint}
        error={error}
        required={required}
        htmlFor={inputId}
      >
        <div className="relative">
          {LeftIcon && (
            <LeftIcon
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          )}
          <input
            ref={ref}
            id={inputId}
            required={required}
            aria-invalid={Boolean(error)}
            className={cn(
              'field-input',
              LeftIcon && 'pl-10',
              rightSlot && 'pr-11',
              error && 'border-status-red focus:border-status-red focus:ring-status-red/15',
              className
            )}
            {...rest}
          />
          {rightSlot && (
            <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{rightSlot}</div>
          )}
        </div>
      </FieldShell>
    );
  }
);
TextInput.displayName = 'TextInput';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  labelBn?: string;
  hint?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, labelBn, hint, error, className, id, required, ...rest }, ref) => {
    const autoId = useId();
    const inputId = id || autoId;

    return (
      <FieldShell
        label={label}
        labelBn={labelBn}
        hint={hint}
        error={error}
        required={required}
        htmlFor={inputId}
      >
        <textarea
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={cn(
            'field-input min-h-[104px] resize-y leading-relaxed',
            error && 'border-status-red focus:border-status-red focus:ring-status-red/15',
            className
          )}
          {...rest}
        />
      </FieldShell>
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  labelBn?: string;
  hint?: string;
  error?: string;
  options?: Array<{ value: string; label: string }>;
}

export const Select: React.FC<SelectProps> = ({
  label,
  labelBn,
  hint,
  error,
  options,
  className,
  id,
  required,
  children,
  ...rest
}) => {
  const autoId = useId();
  const inputId = id || autoId;

  return (
    <FieldShell
      label={label}
      labelBn={labelBn}
      hint={hint}
      error={error}
      required={required}
      htmlFor={inputId}
    >
      <select
        id={inputId}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn('field-input appearance-none pr-9', error && 'border-status-red', className)}
        {...rest}
      >
        {options ? options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        )) : children}
      </select>
    </FieldShell>
  );
};

/* ------------------------------- StatusBadge ------------------------------- */

type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'brand';

const badgeTones: Record<BadgeTone, string> = {
  success: 'bg-status-successLight text-status-green border-status-successBorder',
  warning: 'bg-status-warningLight text-status-warningDark border-status-warningBorder',
  danger: 'bg-status-dangerLight text-status-dangerDark border-status-dangerBorder',
  info: 'bg-status-infoLight text-status-info border-status-infoBorder',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  brand: 'bg-pothe-50 text-pothe-800 border-pothe-200',
};

export const StatusBadge: React.FC<{
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
      badgeTones[tone],
      className
    )}
  >
    {children}
  </span>
);

/* ---------------------------------- Card ---------------------------------- */

export const Card: React.FC<{
  className?: string;
  children: React.ReactNode;
  as?: 'div' | 'section' | 'article';
}> = ({ className, children, as: Tag = 'div' }) => (
  <Tag className={cn('surface-card', className)}>{children}</Tag>
);

export const SectionHeader: React.FC<{
  title: string;
  titleBn?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ title, titleBn, action, className }) => (
  <div className={cn('mb-2 flex items-center justify-between gap-3', className)}>
    <h2 className="section-title">
      {title}
      {titleBn && <span className="ml-1 font-bengali text-xs font-semibold text-slate-500">/ {titleBn}</span>}
    </h2>
    {action}
  </div>
);

/* -------------------------------- PageHeader ------------------------------- */

export const PageHeader: React.FC<{
  title: string;
  titleBn?: string;
  showBack?: boolean;
  onBack?: () => void;
  right?: React.ReactNode;
  variant?: 'white' | 'green';
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ title, titleBn, showBack, onBack, right, variant = 'white', subtitle, children }) => {
  const isGreen = variant === 'green';

  return (
    <header
      className={cn(
        'sticky top-0 z-30 px-4 pb-3 pt-[max(14px,env(safe-area-inset-top))]',
        isGreen
          ? 'bg-pothe text-white shadow-sm'
          : 'border-b border-slate-200 bg-white/95 text-slate-900 shadow-2xs backdrop-blur'
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {showBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Go back"
              className={cn(
                'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors',
                isGreen
                  ? 'text-white hover:bg-black/15 active:bg-black/25'
                  : 'text-slate-700 hover:bg-slate-100 active:bg-slate-200'
              )}
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-extrabold tracking-tight">
              {title}
              {titleBn && (
                <span
                  className={cn(
                    'ml-1 font-bengali text-sm font-bold',
                    isGreen ? 'text-emerald-100' : 'text-slate-500'
                  )}
                >
                  / {titleBn}
                </span>
              )}
            </h1>
            {subtitle && <div className="mt-0.5">{subtitle}</div>}
          </div>
        </div>
        {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
      </div>
      {children}
    </header>
  );
};

/* --------------------------------- Alerts --------------------------------- */

export const InlineAlert: React.FC<{
  tone?: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, children, action, className }) => {
  const styles = {
    success: {
      wrap: 'border-status-successBorder bg-status-successLight text-emerald-900',
      icon: CheckCircle2,
      iconColor: 'text-status-green',
    },
    error: {
      wrap: 'border-status-dangerBorder bg-status-dangerLight text-red-900',
      icon: AlertTriangle,
      iconColor: 'text-status-red',
    },
    warning: {
      wrap: 'border-status-warningBorder bg-status-warningLight text-amber-900',
      icon: AlertTriangle,
      iconColor: 'text-status-warningDark',
    },
    info: {
      wrap: 'border-status-infoBorder bg-status-infoLight text-blue-900',
      icon: Info,
      iconColor: 'text-status-info',
    },
  }[tone];
  const Icon = styles.icon;

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2.5 rounded-xl border p-3 text-xs', styles.wrap, className)}
    >
      <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', styles.iconColor)} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold">{title}</p>}
        <div className={cn('font-medium leading-relaxed', title && 'mt-0.5')}>{children}</div>
      </div>
      {action}
    </div>
  );
};

/* ------------------------------ Empty / Error ------------------------------ */

export const EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon: Icon, title, description, action, className }) => (
  <div className={cn('surface-card flex flex-col items-center px-6 py-10 text-center', className)}>
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
      <Icon className="h-6 w-6" aria-hidden="true" />
    </div>
    <h3 className="text-sm font-bold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-xs text-xs font-medium leading-relaxed text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  description?: string;
  onRetry?: () => void;
  className?: string;
}> = ({ title = 'Something went wrong', description, onRetry, className }) => (
  <div className={cn('surface-card border-status-dangerBorder px-6 py-8 text-center', className)}>
    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-status-dangerLight text-status-red">
      <AlertTriangle className="h-5 w-5" aria-hidden="true" />
    </div>
    <h3 className="text-sm font-bold text-slate-900">{title}</h3>
    <p className="mx-auto mt-1 max-w-xs text-xs font-medium leading-relaxed text-slate-600">
      {description || 'Please check your connection and try again.'}
    </p>
    {onRetry && (
      <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

/* -------------------------------- Skeletons -------------------------------- */

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-lg bg-slate-200/80', className)} aria-hidden="true" />
);

export const SkeletonCard: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="surface-card space-y-3 p-4" aria-hidden="true">
    <div className="flex items-center justify-between">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-5 w-16 rounded-full" />
    </div>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton key={i} className={cn('h-3', i === lines - 1 ? 'w-2/3' : 'w-full')} />
    ))}
  </div>
);

export const LoadingList: React.FC<{ count?: number; label?: string }> = ({
  count = 3,
  label = 'Loading live data…',
}) => (
  <div className="space-y-3" aria-busy="true" aria-live="polite">
    <p className="text-center text-xs font-semibold text-slate-500">{label}</p>
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonCard key={i} />
    ))}
  </div>
);

/* ------------------------------- ProgressBar ------------------------------- */

export const ProgressBar: React.FC<{
  value: number;
  tone?: 'brand' | 'warning' | 'danger' | 'success';
  label?: string;
  className?: string;
}> = ({ value, tone = 'brand', label, className }) => {
  const width = Math.max(0, Math.min(100, value));
  const toneClass = {
    brand: 'bg-pothe',
    success: 'bg-status-green',
    warning: 'bg-status-amber',
    danger: 'bg-status-red',
  }[tone];

  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-slate-200', className)}
      role="progressbar"
      aria-valuenow={Math.round(width)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-300', toneClass)} style={{ width: `${width}%` }} />
    </div>
  );
};
