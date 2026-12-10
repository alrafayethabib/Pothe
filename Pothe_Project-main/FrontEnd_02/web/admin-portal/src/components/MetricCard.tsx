import React from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from './UI';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
    period?: string;
  };
  variant?: 'default' | 'pothe' | 'warning' | 'danger';
  loading?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'default',
  loading = false,
}) => {
  const iconStyles = {
    pothe: 'border-pothe-200 bg-pothe-50 text-pothe-700',
    warning: 'border-status-warningBorder bg-status-warningLight text-status-warningDark',
    danger: 'border-status-dangerBorder bg-status-dangerLight text-status-red',
    default: 'border-neutral-200 bg-neutral-50 text-neutral-600',
  }[variant];

  return (
    <div className="surface-card p-5 transition-shadow hover:shadow-popover">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            {title}
          </p>
          {loading ? (
            <div className="mt-2 h-7 w-24 animate-pulse rounded-md bg-neutral-200" aria-hidden="true" />
          ) : (
            <p className="mt-1 text-2xl font-extrabold tracking-tight text-neutral-900">{value}</p>
          )}
        </div>
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
            iconStyles
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-[11px]">
          {trend ? (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-bold',
                trend.isPositive ? 'text-status-green' : 'text-status-red'
              )}
            >
              <span aria-hidden="true">{trend.isPositive ? '↑' : '↓'}</span>
              <span>{trend.value}</span>
              {trend.period && (
                <span className="font-medium text-neutral-500">{trend.period}</span>
              )}
            </span>
          ) : (
            <span />
          )}
          {subtitle && (
            <span className="truncate text-right font-medium text-neutral-500">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
};
