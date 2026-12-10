import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  CheckCircle,
  Eye,
  FileText,
  RefreshCw,
  AlertTriangle,
  Inbox,
} from 'lucide-react';
import type { Complaint } from '@pothe/mock-data';
import { ComplaintApiService } from '@pothe/api-client';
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

const statusLabel = {
  open: 'Open',
  in_review: 'In review',
  resolved: 'Resolved',
} as const;

function complaintTone(status: Complaint['status']) {
  return statusTone[status] ?? 'neutral';
}

export const GovComplaintsScreen: React.FC = () => {
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [filterStatus, setFilterStatus] = useState<'all' | Complaint['status']>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadComplaints = useCallback(() => {
    let active = true;
    setState('loading');
    ComplaintApiService.getComplaints()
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

  const counts = useMemo(
    () => ({
      total: complaints.length,
      open: complaints.filter((complaint) => complaint.status === 'open').length,
      in_review: complaints.filter((complaint) => complaint.status === 'in_review').length,
      resolved: complaints.filter((complaint) => complaint.status === 'resolved').length,
    }),
    [complaints]
  );

  const filtered = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return complaints.filter((complaint) => {
      const matchesStatus = filterStatus === 'all' || complaint.status === filterStatus;
      const matchesSearch =
        !query ||
        complaint.id.toLowerCase().includes(query) ||
        complaint.category.toLowerCase().includes(query) ||
        complaint.targetName.toLowerCase().includes(query) ||
        (complaint.busLicensePlate || '').toLowerCase().includes(query);
      return matchesStatus && matchesSearch;
    });
  }, [complaints, filterStatus, searchTerm]);

  const handleUpdateStatus = async (id: string, newStatus: 'in_review' | 'resolved') => {
    setUpdatingId(id);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await ComplaintApiService.updateComplaintStatus(
        id,
        newStatus,
        newStatus === 'resolved' ? 'Resolved by Government Authority' : 'Under investigation'
      );
      setComplaints((previous) =>
        previous.map((complaint) => (complaint.id === id ? updated : complaint))
      );
      setSelectedComplaint((current) => (current?.id === id ? updated : current));
      setActionSuccess(
        `Complaint ${id} status updated to ${statusLabel[newStatus].toLowerCase()}.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Could not update this complaint. Please try again.'
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const summaryCards = [
    { label: 'Total grievances', value: counts.total, description: 'All registered complaints', tone: 'text-neutral-900' },
    { label: 'Pending review', value: counts.open, description: 'Requires authority inquiry', tone: 'text-status-red' },
    { label: 'Under investigation', value: counts.in_review, description: 'Owner responses requested', tone: 'text-status-warningDark' },
    { label: 'Resolved & closed', value: counts.resolved, description: 'With penalties or warnings', tone: 'text-status-green' },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Citizen grievance redressal"
        title="Public complaints & inquiries"
        subtitle="Oversight of passenger submissions concerning fare extortion, checker accuracy, and reckless driving."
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

      {actionSuccess && (
        <InlineAlert tone="success">{actionSuccess}</InlineAlert>
      )}
      {actionError && <InlineAlert tone="error">{actionError}</InlineAlert>}

      {state === 'error' ? (
        <ErrorState
          title="Could not load complaints"
          description="Citizen grievances are unavailable right now. Check the backend connection and retry."
          onRetry={loadComplaints}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {summaryCards.map((card) => (
              <div key={card.label} className="surface-card p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                  {card.label}
                </span>
                {state === 'loading' ? (
                  <div className="mt-2 h-7 w-12 animate-pulse rounded bg-neutral-200" aria-hidden="true" />
                ) : (
                  <p className={cn('mt-1 text-2xl font-extrabold tracking-tight', card.tone)}>
                    {card.value}
                  </p>
                )}
                <span className="mt-0.5 block text-[11px] font-medium text-neutral-500">
                  {card.description}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="surface-card overflow-hidden lg:col-span-2" aria-label="Complaint list">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-neutral-50/60 p-4">
                <label htmlFor="complaint-status" className="sr-only">
                  Filter complaints by status
                </label>
                <select
                  id="complaint-status"
                  value={filterStatus}
                  onChange={(event) =>
                    setFilterStatus(event.target.value as 'all' | Complaint['status'])
                  }
                  className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-800 outline-none transition focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="in_review">In review</option>
                  <option value="resolved">Resolved</option>
                </select>

                <div className="relative w-full sm:w-64">
                  <label htmlFor="complaint-search" className="sr-only">
                    Search complaints
                  </label>
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
                  <input
                    id="complaint-search"
                    type="search"
                    placeholder="Search complaint, category, target…"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    className="w-full rounded-lg border border-neutral-300 bg-white py-1.5 pl-9 pr-3 text-xs font-medium text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-pothe focus:ring-2 focus:ring-pothe/15"
                  />
                </div>
              </div>

              {state === 'loading' ? (
                <div className="divide-y divide-neutral-100">
                  {[0, 1, 2, 3].map((index) => (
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
                    icon={searchTerm || filterStatus !== 'all' ? Search : Inbox}
                    title={
                      complaints.length === 0
                        ? 'No complaints filed'
                        : 'No complaints match these filters'
                    }
                    description={
                      complaints.length === 0
                        ? 'Passenger grievances will appear here once submitted.'
                        : 'Clear the search or choose a different status to see more records.'
                    }
                    action={
                      complaints.length > 0 ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSearchTerm('');
                            setFilterStatus('all');
                          }}
                        >
                          Clear filters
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
                            <StatusBadge tone={complaintTone(complaint.status)}>
                              {statusLabel[complaint.status] ?? complaint.status}
                            </StatusBadge>
                          </div>

                          <p className="mt-1 text-xs font-semibold text-neutral-800">
                            {complaint.category}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs font-medium text-neutral-500">
                            {complaint.description}
                          </p>
                          <p className="mt-1 text-[10px] font-medium text-neutral-400">
                            Filed {complaint.createdAt}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          <span className="block text-xs font-semibold text-neutral-700">
                            {complaint.busLicensePlate || complaint.targetName}
                          </span>
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-pothe-700">
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            Review details
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {state === 'ready' && (
                <div className="border-t border-neutral-100 px-4 py-2.5 text-[11px] font-medium text-neutral-500">
                  Showing {filtered.length} of {complaints.length} complaints
                </div>
              )}
            </section>

            <section className="surface-card flex flex-col p-5" aria-label="Complaint detail">
              {selectedComplaint ? (
                <div className="flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Inquiry docket
                      </span>
                      <h2 className="mt-0.5 text-sm font-bold text-neutral-900">
                        {selectedComplaint.id}
                      </h2>
                    </div>
                    <StatusBadge tone={complaintTone(selectedComplaint.status)}>
                      {statusLabel[selectedComplaint.status] ?? selectedComplaint.status}
                    </StatusBadge>
                  </div>

                  <dl className="mt-4 space-y-3">
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Category
                      </dt>
                      <dd className="mt-0.5 text-xs font-semibold text-neutral-900">
                        {selectedComplaint.category}
                      </dd>
                      <dd className="font-bengali text-[11px] text-neutral-500">
                        {selectedComplaint.categoryBn}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Target of grievance
                      </dt>
                      <dd className="mt-0.5 text-xs font-semibold text-neutral-900">
                        {selectedComplaint.targetName}
                        {selectedComplaint.busLicensePlate
                          ? ` (${selectedComplaint.busLicensePlate})`
                          : ''}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                        Description
                      </dt>
                      <dd className="mt-1 rounded-lg border border-neutral-200 bg-neutral-50 p-2.5 text-xs font-medium leading-relaxed text-neutral-700">
                        {selectedComplaint.description}
                      </dd>
                    </div>

                    {selectedComplaint.photoUrl && (
                      <div>
                        <dt className="mb-1 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                          Attached evidence
                        </dt>
                        <dd>
                          <img
                            src={selectedComplaint.photoUrl}
                            alt={`Evidence attached to complaint ${selectedComplaint.id}`}
                            className="h-32 w-full rounded-lg border border-neutral-200 object-cover"
                            loading="lazy"
                          />
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="mt-auto space-y-2 border-t border-neutral-100 pt-4">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Authority disposition
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={updatingId === selectedComplaint.id}
                        disabled={selectedComplaint.status === 'in_review'}
                        onClick={() => handleUpdateStatus(selectedComplaint.id, 'in_review')}
                      >
                        Mark in review
                      </Button>
                      <Button
                        size="sm"
                        loading={updatingId === selectedComplaint.id}
                        disabled={selectedComplaint.status === 'resolved'}
                        onClick={() => handleUpdateStatus(selectedComplaint.id, 'resolved')}
                      >
                        {selectedComplaint.status === 'resolved' ? 'Resolved' : 'Resolve & close'}
                      </Button>
                    </div>
                    {selectedComplaint.status === 'resolved' && (
                      <p className="flex items-center gap-1.5 text-[10px] font-medium text-status-green">
                        <CheckCircle className="h-3 w-3" aria-hidden="true" />
                        This complaint is closed.
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <FileText className="h-8 w-8 text-neutral-400" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-neutral-600">
                    Select a complaint to review details and take action.
                  </p>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};
