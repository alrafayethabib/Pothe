import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, MessageSquare, RefreshCw } from 'lucide-react';
import type { Complaint } from '@pothe/mock-data';
import { ComplaintApiService } from '@pothe/api-client';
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

type Tab = 'all' | 'open' | 'in_review' | 'resolved';

const statusTone = {
  open: 'neutral',
  in_review: 'warning',
  resolved: 'success',
} as const;

const statusLabel = {
  open: 'Open',
  in_review: 'In review',
  resolved: 'Resolved',
} as const;

export const P12_MyComplaintsTrackingScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<Tab>('all');
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [expandedId, setExpandedId] = useState<string>('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  const loadComplaints = useCallback(() => {
    if (!user) {
      setComplaints([]);
      setState('ready');
      return;
    }
    let active = true;
    setState('loading');
    ComplaintApiService.getComplaints()
      .then((list) => {
        if (!active) return;
        setComplaints(list);
        if (list.length > 0) setExpandedId(list[0].id);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => loadComplaints(), [loadComplaints]);

  const filtered =
    activeTab === 'all' ? complaints : complaints.filter((c) => c.status === activeTab);

  const counts = {
    all: complaints.length,
    open: complaints.filter((c) => c.status === 'open').length,
    in_review: complaints.filter((c) => c.status === 'in_review').length,
    resolved: complaints.filter((c) => c.status === 'resolved').length,
  };

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'open', label: 'Open' },
    { id: 'in_review', label: 'In review' },
    { id: 'resolved', label: 'Resolved' },
  ];

  return (
    <div className="relative flex min-h-screen flex-col bg-neutral-bg pb-28">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-5 pb-3 pt-[max(16px,env(safe-area-inset-top))] shadow-2xs backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900">
            My complaints <span className="font-bengali text-sm font-bold text-slate-500">/ আমার অভিযোগ</span>
          </h1>
          <button
            type="button"
            onClick={loadComplaints}
            aria-label="Refresh complaints"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-600 transition-colors hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="-mx-1 mt-3 flex items-center gap-2 overflow-x-auto px-1 pb-0.5 no-scrollbar" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                  active
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                {tab.label} ({counts[tab.id]})
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex-1 space-y-4 p-4">
        {state === 'loading' && <LoadingList count={2} label="Loading your complaints…" />}

        {state === 'error' && (
          <ErrorState
            title="Could not load complaints"
            description="We couldn't reach the complaints service. Please try again."
            onRetry={loadComplaints}
          />
        )}

        {state === 'ready' && !user && (
          <EmptyState
            icon={MessageSquare}
            title="Sign in to track complaints"
            description="Create an account or log in to file a complaint and follow its status."
            action={
              <Button size="sm" onClick={() => navigate('/login')}>
                Log in
              </Button>
            }
          />
        )}

        {state === 'ready' && user && filtered.length === 0 && (
          <EmptyState
            icon={MessageSquare}
            title={activeTab === 'all' ? 'No complaints yet' : `No ${statusLabel[activeTab as Exclude<Tab, 'all'>]} complaints`}
            description={
              activeTab === 'all'
                ? 'When you report an issue, you can track its progress here.'
                : 'Nothing matches this filter right now.'
            }
            action={
              activeTab === 'all' ? (
                <Button size="sm" leftIcon={Plus} onClick={() => navigate('/submit-complaint')}>
                  File a complaint
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setActiveTab('all')}>
                  View all
                </Button>
              )
            }
          />
        )}

        {state === 'ready' &&
          user &&
          filtered.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <article key={item.id} className="surface-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? '' : item.id)}
                  aria-expanded={isExpanded}
                  className="w-full p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-slate-400">#{item.id}</p>
                      <h2 className="mt-0.5 truncate text-sm font-extrabold text-slate-900">{item.category}</h2>
                      <p className="mt-0.5 truncate text-xs font-medium text-slate-600">{item.targetName}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-[10px] font-medium text-slate-500">{item.createdAt}</span>
                      <StatusBadge tone={statusTone[item.status]} className="mt-1">
                        {statusLabel[item.status]}
                      </StatusBadge>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="space-y-3 border-t border-slate-100 px-4 pb-4 pt-3">
                    <p className="text-xs font-medium leading-relaxed text-slate-600">{item.description}</p>

                    {item.timeline.length > 0 && (
                      <ol className="relative space-y-3 pl-1">
                        <div
                          className="absolute bottom-2 left-[5px] top-2 w-0.5 bg-slate-200"
                          aria-hidden="true"
                        />
                        {item.timeline.map((step, sIdx) => (
                          <li key={sIdx} className="relative z-10 flex items-start gap-3">
                            <span
                              className={cn(
                                'mt-0.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-white',
                                step.isCompleted ? 'bg-pothe' : 'bg-slate-300'
                              )}
                            />
                            <div className="-mt-0.5 flex-1">
                              <p className="text-xs font-bold text-slate-900">{step.title}</p>
                              <p className="text-[10px] font-medium text-slate-500">{step.time}</p>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}

                    {item.resolutionNote && (
                      <div className="rounded-xl rounded-tl-none border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                        {item.resolutionNote}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
      </div>

      <div className="fixed bottom-24 right-4 z-30">
        <Button
          leftIcon={Plus}
          onClick={() => navigate('/submit-complaint')}
          className="rounded-full shadow-popover"
        >
          New complaint
        </Button>
      </div>

      <BottomNavBar />
    </div>
  );
};
