import React from 'react';

interface AdminPageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}

export const AdminPageHeader: React.FC<AdminPageHeaderProps> = ({
  title,
  subtitle,
  actions,
  eyebrow,
}) => (
  <div className="flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0">
      {eyebrow && (
        <p className="text-[11px] font-bold uppercase tracking-wider text-pothe-700">{eyebrow}</p>
      )}
      <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-neutral-900 sm:text-2xl">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1 max-w-2xl text-sm font-medium leading-relaxed text-neutral-500">
          {subtitle}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);
