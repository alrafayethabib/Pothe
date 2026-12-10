import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Send, FileText, RefreshCw, Inbox } from 'lucide-react';
import type { Complaint } from '@pothe/mock-data';
import { AnalyticsApiService, ComplaintApiService } from '@pothe/api-client';
import { useAuth } from '../../context/AuthContext';
import { AdminPageHeader } from '../../components/AdminPageHeader';
import {
  Button,
  EmptyState,
  ErrorState,
  InlineAlert,
  Skeleton,
  StatusBadge,
  cn,
} from '../../components/UI';

const statusTone = {
  open: 'danger',
  in_review: 'warning',
  resolved: 'success',
} as const;

export const OwnerComplaintsScreen: React.FC = () => {
  const { user } = useAuth();
  const company = user?.company || 'Thikana Paribahan';

  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [responseText, setResponseText] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [sending, setSending] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadComplaints = useCallback(() => {
    let active = true;
    setState('loading');
    AnalyticsApiService.getOwnerComplaints()
      .then((list) => {
        if (!active) return;
        setComplaints(list);
        setSelectedComplaint((current) => current ?? list[0] ?? null);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('error');
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => loadComplaints(), [loadComplaints]);

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return complaints;
    return complaints.filter(
      (complaint) =>
        complaint.id.toLowerCase().includes(query) ||
        complaint.category.toLowerCase().includes(query) ||
        complaint.targetName.toLowerCase().includes(query) ||
        (complaint.busLicensePlate || '').toLowerCase().includes(query)
    );
  }, [complaints, searchTerm]);

  const handleSendResponse = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedComplaint || !responseText.trim()) return;

    setSending(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await ComplaintApiService.updateComplaintStatus(
        selectedComplaint.id,
        'resolved',
        responseText.trim()
      );
      setComplaints((previous) =>
        previous.map((complaint) =>
          complaint.id === selectedComplaint.id ? updated : complaint
        )
      );
      setSelectedComplaint(updated);
      setActionSuccess(
        `Official operator response recorded for ${selectedComplaint.id}.`
      );
      setResponseText('');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Could not submit the response. Please try again.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Fleet grievance management"
        title="Complaints & resolution"
        subtitle={`Review public complaints filed against ${company} drivers and staff, and submit official redressal.`}
        actions={
          <button
            type="button"
            onClick={loadComplaints}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 shadow-2xs transition-colors hover:bg-neutral-50"
          >
            <RefreshCw className="h-4 w-4 text-neutral-600" aria-hidden="true" />
            <span>Refresh</span>
          </button>
        }
      />

      {actionSuccess && <InlineAlert tone="success">{actionSuccess}</InlineAlert>}
      {actionError && <InlineAlert tone="error">{actionError}</InlineAlert>}

      {state === 'error' ? (
        <ErrorState
          title="Could not load fleet complaints"
          description="Complaint records are unavailable right now. Check the backend connection and retry."
          onRetry={loadComplaints}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <section className="surface-card overflow-hidden lg:col-span-2" aria-label="Fleet complaints list">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
              <div>
                <h2 className="text-sm font-bold text-neutral-900">
                  Grievances involving {company}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-neutral-500">
                  {complaints.length} record{complaints.length === 1 ? '' : 's'}
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <label htmlFor="owner-complaint-search" className="sr-only">
                  Search complaints
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                <input
                  id="owner-complaint-search"
                  type="search"
                  placeholder="Search complaint or vehicle…"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  className="w-full rounded-lg border border-neutral-300 bg-white py-1.5 pl-9 pr-3 text-xs font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                />
              </div>
            </div>

            {state === 'loading' ? (
              <div className="divide-y divide-neutral-100">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="space-y-2 p-4" aria-busy="true">
                    <Skeleton className="h-3 w-48" />
                    <Skeleton className="h-3 w-64" />
                    <Skeleton className="h-2.5 w-32" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={searchTerm ? Search : Inbox}
                  title={complaints.length === 0 ? 'No complaints filed' : 'No matching complaints'}
                  description={
                    complaints.length === 0
                      ? 'Complaints involving your fleet will appear here once passengers submit them.'
                      : 'Try a different search term.'
                  }
                  action={
                    searchTerm ? (
                      <Button variant="outline" size="sm" onClick={() => setSearchTerm('')}>
                        Clear search
                      </Button>
                    ) : undefined
                  }
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {filtered.map((complaint) => {
                  const selected = selectedComplaint?.id === complaint.id;
                  return (
                    <button
                      key={complaint.id}
                      type="button"
                      onClick={() => setSelectedComplaint(complaint)}
                      aria-pressed={selected}
                      className={cn(
                        'flex w-full items-start justify-between gap-4 p-4 text-left transition-colors hover:bg-neutral-50/70',
                        selected && 'border-l-4 border-pothe-600 bg-pothe-50/40'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-neutral-900">{complaint.id}</span>
                          <StatusBadge tone="neutral">
                            {complaint.complaintAgainst.replace('_', ' ')}
                          </StatusBadge>
                          <StatusBadge tone={statusTone[complaint.status] ?? 'neutral'}>
                            {complaint.status.replace('_', ' ')}
                          </StatusBadge>
                        </div>

                        <p className="mt-1 text-xs font-semibold text-neutral-800">
                          {complaint.category}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-500">
                          {complaint.description}
                        </p>
                        <p className="mt-1 text-[10px] font-medium text-neutral-400">
                          Reported {complaint.createdAt}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="block text-xs font-semibold text-neutral-700">
                          {complaint.busLicensePlate || complaint.targetName}
                        </span>
                        <span className="mt-1 inline-block text-[10px] font-semibold text-pothe-700">
                          Draft response
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="surface-card p-5" aria-label="Operator response">
            {selectedComplaint ? (
              <div className="space-y-4">
                <div className="border-b border-neutral-100 pb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Response docket
                  </span>
                  <h2 className="mt-0.5 text-sm font-bold text-neutral-900">
                    {selectedComplaint.id}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-neutral-600">
                    {selectedComplaint.category}
                  </p>
                </div>

                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    Passenger statement
                  </span>
                  <p className="mt-1 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs font-medium leading-relaxed text-neutral-700">
                    &ldquo;{selectedComplaint.description}&rdquo;
                  </p>
                </div>

                {selectedComplaint.busLicensePlate && (
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Involved vehicle
                    </span>
                    <p className="mt-0.5 text-xs font-bold text-neutral-900">
                      {selectedComplaint.busLicensePlate}
                    </p>
                  </div>
                )}

                {selectedComplaint.status === 'resolved' ? (
                  <InlineAlert tone="success">
                    This complaint has already been resolved. Responses are read-only.
                  </InlineAlert>
                ) : (
                  <form onSubmit={handleSendResponse} className="space-y-3 border-t border-neutral-100 pt-3">
                    <div>
                      <label
                        htmlFor="owner-response"
                        className="mb-1 block text-xs font-bold text-neutral-800"
                      >
                        Official response &amp; action taken
                      </label>
                      <textarea
                        id="owner-response"
                        rows={4}
                        value={responseText}
                        onChange={(event) => setResponseText(event.target.value)}
                        placeholder="Describe the corrective action taken, e.g. conductor cautioned for overcharging and fare difference refunded."
                        className="field-input resize-y leading-relaxed"
                      />
                    </div>

                    <Button
                      type="submit"
                      fullWidth
                      loading={sending}
                      disabled={!responseText.trim()}
                      leftIcon={Send}
                    >
                      Submit redressal to DTCA
                    </Button>
                  </form>
                )}
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                <FileText className="h-8 w-8 text-neutral-400" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-neutral-600">
                  Select a complaint to inspect and submit an official response.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
