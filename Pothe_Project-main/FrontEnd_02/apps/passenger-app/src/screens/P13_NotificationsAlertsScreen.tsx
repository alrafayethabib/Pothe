import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, Bus, CheckCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import type { NotificationItem, RouteAlertSubscription } from '@pothe/mock-data';
import { NotificationApiService } from '@pothe/api-client';
import { BottomNavBar } from '../components/BottomNavBar';
import { useAuth } from '../context/AuthContext';
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingList,
  StatusBadge,
  cn,
} from '../components/UI';

export const P13_NotificationsAlertsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'notif' | 'routes'>('notif');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [subscriptions, setSubscriptions] = useState<RouteAlertSubscription[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const load = useCallback(() => {
    if (!user) {
      setState('ready');
      return;
    }
    let active = true;
    setState('loading');
    Promise.all([
      NotificationApiService.getNotifications().catch(() => [] as NotificationItem[]),
      NotificationApiService.getRouteSubscriptions().catch(() => [] as RouteAlertSubscription[]),
    ])
      .then(([notifs, subs]) => {
        if (!active) return;
        setNotifications(notifs);
        setSubscriptions(subs);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => load(), [load]);

  const toggleSub = async (routeId: string) => {
    const target = subscriptions.find((s) => s.routeId === routeId);
    const nextEnabled = !(target?.isEnabled ?? false);
    setSubscriptions((prev) =>
      prev.map((s) => (s.routeId === routeId ? { ...s, isEnabled: nextEnabled } : s))
    );
    try {
      await NotificationApiService.toggleSubscription(routeId, nextEnabled);
    } catch {
      setSubscriptions((prev) =>
        prev.map((s) => (s.routeId === routeId ? { ...s, isEnabled: !nextEnabled } : s))
      );
    }
  };

  const unreadCount = notifications.filter((n) => n.isUnread).length;

  return (
    <div className="flex min-h-screen flex-col bg-neutral-bg pb-24">
      <header className="sticky top-0 z-30 bg-pothe px-5 pb-4 pt-[max(16px,env(safe-area-inset-top))] text-white shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-extrabold tracking-tight">
              Alerts <span className="font-bengali text-sm font-bold text-emerald-100">/ বিজ্ঞপ্তি</span>
            </h1>
            <p className="text-xs font-medium text-emerald-100">
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'Route and complaint alerts'}
            </p>
          </div>
          <div className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/15">
            <Bell className="h-5 w-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-status-red px-1 text-[9px] font-bold text-white ring-2 ring-pothe">
                {unreadCount}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center rounded-xl border border-white/10 bg-black/20 p-1" role="tablist">
          {[
            { id: 'notif' as const, label: 'Notifications', bn: `বিজ্ঞপ্তি (${unreadCount})` },
            { id: 'routes' as const, label: 'Route alerts', bn: 'রুট সাবস্ক্রিপশন' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex-1 rounded-lg py-2 text-center text-xs font-bold transition-colors',
                activeTab === tab.id ? 'bg-white text-pothe shadow-xs' : 'text-white/90 hover:text-white'
              )}
            >
              <span className="block">{tab.label}</span>
              <span className="block font-bengali text-[10px] font-semibold opacity-80">{tab.bn}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        {!user && (
          <EmptyState
            icon={Bell}
            title="Sign in to get alerts"
            description="Log in to receive bus-approach, traffic, and complaint-resolution notifications."
            action={
              <Button size="sm" onClick={() => navigate('/login')}>
                Log in
              </Button>
            }
          />
        )}

        {user && state === 'loading' && <LoadingList count={3} label="Loading alerts…" />}

        {user && state === 'error' && (
          <ErrorState
            title="Could not load alerts"
            description="We couldn't reach the alerts service. Please try again."
            onRetry={load}
          />
        )}

        {user && state === 'ready' && activeTab === 'notif' && (
          <>
            {notifications.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="No notifications yet"
                description="Bus-approach and complaint alerts will appear here."
                action={
                  <Button variant="outline" size="sm" leftIcon={RefreshCw} onClick={load}>
                    Refresh
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {notifications.map((notif) => {
                  const isBus = notif.type === 'bus_approaching';
                  const isComplaint = notif.type === 'complaint_resolved';
                  const tone = isBus ? 'success' : isComplaint ? 'info' : 'warning';
                  const Icon = isBus ? Bus : isComplaint ? CheckCircle : AlertTriangle;
                  return (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => {
                        if (notif.busId) navigate('/bus-detail', { state: { busId: notif.busId } });
                        else if (notif.complaintId) navigate('/complaints');
                      }}
                      className={cn(
                        'w-full rounded-2xl border bg-white p-4 text-left shadow-card transition-colors hover:bg-slate-50',
                        notif.isUnread ? 'border-pothe-200' : 'border-slate-200'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            isBus
                              ? 'bg-status-successLight text-status-green'
                              : isComplaint
                                ? 'bg-status-infoLight text-status-info'
                                : 'bg-status-warningLight text-status-warningDark'
                          )}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate text-xs font-extrabold text-slate-900">{notif.title}</h3>
                            {notif.isUnread && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-pothe" aria-label="Unread" />
                            )}
                          </div>
                          <p className="mt-1 text-xs font-medium leading-snug text-slate-600">{notif.message}</p>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-medium text-slate-400">
                              {notif.timeAgo} · <span className="font-bengali">{notif.timeAgoBn}</span>
                            </span>
                            {notif.etaPill && <StatusBadge tone={tone}>{notif.etaPill}</StatusBadge>}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {user && state === 'ready' && activeTab === 'routes' && (
          <>
            <div className="surface-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <h2 className="text-xs font-extrabold text-slate-900">
                  Active route alerts
                  <span className="ml-1 font-bengali font-semibold text-slate-500">/ সতর্কবার্তা</span>
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/route-results')}
                  className="text-xs font-bold text-pothe hover:underline"
                >
                  + Subscribe
                </button>
              </div>

              {subscriptions.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs font-medium text-slate-500">
                  No route subscriptions yet. Subscribe to a route to get arrival alerts.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {subscriptions.map((sub) => (
                    <li key={sub.routeId} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={cn(
                            'h-2.5 w-2.5 shrink-0 rounded-full',
                            sub.isEnabled ? 'bg-pothe' : 'bg-slate-400'
                          )}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <h3 className="truncate text-xs font-bold text-slate-900">{sub.routeName}</h3>
                          <p className="truncate font-bengali text-[11px] text-slate-500">{sub.routeNameBn}</p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={sub.isEnabled}
                        aria-label={`Toggle alerts for ${sub.routeName}`}
                        onClick={() => toggleSub(sub.routeId)}
                        className={cn(
                          'flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors',
                          sub.isEnabled ? 'bg-pothe' : 'bg-slate-300'
                        )}
                      >
                        <span
                          className={cn(
                            'h-5 w-5 rounded-full bg-white shadow-md transition-transform',
                            sub.isEnabled ? 'translate-x-5' : 'translate-x-0'
                          )}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="px-1 text-[11px] font-medium leading-relaxed text-slate-500">
              Route alerts notify you when a subscribed bus is approaching your stop.
            </p>
          </>
        )}
      </div>

      <BottomNavBar />
    </div>
  );
};
