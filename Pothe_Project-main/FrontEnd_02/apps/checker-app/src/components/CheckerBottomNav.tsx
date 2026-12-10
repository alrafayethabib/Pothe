import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Plus, Clock, RefreshCw, User } from 'lucide-react';
import { useChecker } from '../context/CheckerContext';
import { cn } from './UI';

export const CheckerBottomNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { language, pendingSyncCount } = useChecker();

  const tabs = [
    {
      id: 'entry',
      path: '/shift',
      alternatePaths: ['/select-bus', '/enter-counts', '/entry-success', '/geofence-error'],
      labelEn: 'Entry',
      labelBn: 'নতুন এন্ট্রি',
      icon: Plus,
    },
    {
      id: 'history',
      path: '/history',
      alternatePaths: ['/correct-entry'],
      labelEn: 'History',
      labelBn: 'ইতিহাস',
      icon: Clock,
    },
    {
      id: 'sync',
      path: '/sync',
      labelEn: 'Sync',
      labelBn: 'সিঙ্ক',
      icon: RefreshCw,
      badge: pendingSyncCount > 0 ? pendingSyncCount : undefined,
    },
    {
      id: 'profile',
      path: '/profile',
      labelEn: 'Profile',
      labelBn: 'প্রোফাইল',
      icon: User,
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t border-slate-200 bg-white/95 px-2 pt-1.5 pb-[max(10px,env(safe-area-inset-bottom))] shadow-popover backdrop-blur-md"
    >
      <div className="flex items-stretch justify-around">
        {tabs.map((tab) => {
          const isActive =
            location.pathname === tab.path ||
            Boolean(tab.alternatePaths && tab.alternatePaths.some((p) => location.pathname.startsWith(p)));
          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => navigate(tab.path)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors',
                isActive ? 'text-pothe' : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <span
                className={cn(
                  'relative flex h-8 w-11 items-center justify-center rounded-xl transition-colors',
                  isActive ? 'bg-pothe-50' : 'bg-transparent'
                )}
              >
                <Icon className={cn('h-5 w-5', isActive ? 'stroke-[2.4]' : 'stroke-2')} aria-hidden="true" />
                {tab.badge !== undefined && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-amber px-1 text-[9px] font-bold text-white ring-2 ring-white">
                    {tab.badge}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  'font-bengali text-[10px] leading-none tracking-tight',
                  isActive ? 'font-bold text-pothe' : 'font-semibold'
                )}
              >
                {language === 'bn' ? tab.labelBn : tab.labelEn}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
