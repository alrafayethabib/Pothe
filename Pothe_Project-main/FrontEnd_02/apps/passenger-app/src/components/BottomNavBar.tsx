import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Compass, Bell, MessageSquare, User } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { cn } from './UI';

export const BottomNavBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();

  const tabs = [
    {
      id: 'home',
      labelEn: 'Home',
      labelBn: 'হোম',
      path: '/home',
      icon: Home,
      match: ['/home'],
    },
    {
      id: 'buses',
      labelEn: 'Buses',
      labelBn: 'বাস সমূহ',
      path: '/buses-behind',
      icon: Compass,
      match: ['/buses-behind', '/route-results', '/bus-detail', '/route-crowd', '/checker-counts'],
    },
    {
      id: 'alerts',
      labelEn: 'Alerts',
      labelBn: 'অ্যালার্ট',
      path: '/alerts',
      icon: Bell,
      match: ['/alerts'],
    },
    {
      id: 'complaints',
      labelEn: 'Complaints',
      labelBn: 'অভিযোগ',
      path: '/complaints',
      icon: MessageSquare,
      match: ['/complaints', '/submit-complaint'],
    },
    {
      id: 'profile',
      labelEn: 'Profile',
      labelBn: 'প্রোফাইল',
      path: '/profile',
      icon: User,
      match: ['/profile'],
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 mx-auto max-w-md border-t border-slate-200 bg-white/95 px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))] shadow-popover backdrop-blur-md"
    >
      <div className="flex items-stretch justify-around">
        {tabs.map((tab) => {
          const isActive = tab.match.some(
            (path) => location.pathname === path || (path !== '/home' && location.pathname.startsWith(path))
          );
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
                  'flex h-8 w-11 items-center justify-center rounded-xl transition-colors',
                  isActive ? 'bg-pothe-50' : 'bg-transparent'
                )}
              >
                <Icon className={cn('h-5 w-5', isActive ? 'stroke-[2.4]' : 'stroke-2')} aria-hidden="true" />
              </span>
              <span
                className={cn(
                  'font-bengali text-[10px] leading-none tracking-tight',
                  isActive ? 'font-bold text-pothe' : 'font-semibold'
                )}
              >
                {t(tab.labelEn, tab.labelBn)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
