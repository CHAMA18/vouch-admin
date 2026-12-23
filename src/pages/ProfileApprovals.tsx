import { useState } from 'react';
import {
  ArrowRight, ClipboardCheck, RefreshCw, Search, ShieldCheck, ShieldX,
} from 'lucide-react';
import {
  Avatar, Badge, Button, EmptyState, ErrorPanel, InlineNote, cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import { dateTime, money, pct } from '../lib/format';

interface ProfileSnapshot {
  location: string;
  occupation: string;
  employer: string;
  employmentType: string;
  monthlyIncomeCents: number;
  monthlyDebtsCents: number;
}

interface ChangeDiffRow {
  field: string;
  label: string;
  before: string | number;
  after: string | number;
}

interface ApprovalRequest {
  id: number;
  userId: number;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  current: ProfileSnapshot;
  requested: ProfileSnapshot;
  diff: ChangeDiffRow[];
  userNote: string;
  adminName: string;
  reviewNote: string;
  createdAt: string;
  reviewedAt: string | null;
  metrics: {
    before: { dtiBps: number; headroomCents: number };
    after: { dtiBps: number; headroomCents: number };
  };
  user: { id: number; name: string; email: string; phone: string };
}

interface ApprovalCounts {
  pending: number;
  approved: number;
  rejected: number;
  withdrawn: number;
  total: number;
}

interface ApprovalQueue {
  requests: ApprovalRequest[];
  counts: ApprovalCounts;
}

type Filter = 'pending' | 'all' | 'approved' | 'rejected' | 'withdrawn';

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'all', label: 'All requests' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];

const STATUS_META: Record<ApprovalRequest['status'], { label: string; tone: 'amber' | 'lime' | 'coral' | 'neutral' }> = {
  pending: { label: 'Pending approval', tone: 'amber' },
  approved: { label: 'Approved', tone: 'lime' },
  rejected: { label: 'Rejected', tone: 'coral' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral' },
};

function formatValue(field: string, value: string | number): string {
  if (field === 'monthlyIncomeCents' || field === 'monthlyDebtsCents') return money(Number(value) || 0);
  return String(value ?? '—') || '—';
}

function riskFlags(request: ApprovalRequest) {
  const { current, requested } = request;
  const flags: Array<{ label: string; tone: 'amber' | 'mint' | 'coral' }> = [];
  if (current.monthlyIncomeCents > 0 && requested.monthlyIncomeCents > current.monthlyIncomeCents) {
    const change = Math.round(((requested.monthlyIncomeCents - current.monthlyIncomeCents) / current.monthlyIncomeCents) * 100);
    flags.push({ label: change >= 20 ? `Income up ${change}% · check proof` : `Income up ${change}%`, tone: 'amber' });
  }
  if (requested.monthlyDebtsCents < current.monthlyDebtsCents) {
    flags.push({ label: `Debts down ${money(current.monthlyDebtsCents - requested.monthlyDebtsCents)}/mo`, tone: 'mint' });
  }
  if (requested.monthlyDebtsCents > current.monthlyDebtsCents) {
    flags.push({ label: `Debts up ${money(requested.monthlyDebtsCents - current.monthlyDebtsCents)}/mo`, tone: 'coral' });
  }
  return flags;
}

export default function ProfileApprovalsPage() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<Filter>('pending');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const path = `/api/admin/profile-change-requests${buildQuery({
    status: filter === 'all' ? '' : filter,
    q: debouncedSearch.trim(),
  })}`;
  const { data, loading, error, refresh } = useResource<ApprovalQueue>(path);

  async function review(request: ApprovalRequest, action: 'approve' | 'reject') {
    const note = (notes[request.id] || '').trim();
    if (action === 'reject' && note.length < 4) {
      toast({ title: 'Add a short reason', message: 'The borrower needs to know why the change was rejected.', tone: 'error' });
      return;
    }
    setBusy(`${request.id}:${action}`);
    try {
      const res = await api<{ ok: boolean; counts: ApprovalCounts }>(`/api/admin/profile-change-requests/${request.id}/${action}`, {
        method: 'POST',
        body: { note },
      });
      toast({
        title: action === 'approve' ? 'Profile change approved' : 'Profile change rejected',
        message: action === 'approve'
          ? `${request.user.name}'s lender snapshot now uses the approved figures.`
          : `${request.user.name} has been told why the change was not approved.`,
        tone: 'success',
      });
      setNotes((current) => ({ ...current, [request.id]: '' }));
      window.dispatchEvent(new CustomEvent('vouch-admin-profile-approvals-changed', { detail: { pending: res.counts.pending } }));
      refresh();
    } catch (err) {
      toast({ title: 'Review failed', message: errorMessage(err), tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2 text-faint">Borrower profile governance</p>
          <h1 className="display text-[30px] text-fg sm:text-[36px]">Profile approvals</h1>
          <p className="mt-2 max-w-2xl text-[13px] font-medium leading-relaxed text-muted">
            Borrowers cannot change the figures lenders price on their own. Review every income, debt, employment, or location edit here. Approved changes replace the live snapshot at once; rejected changes never reach lenders.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>Refresh</Button>
        </div>
      </div>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="card p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Pending review</p>
            <p className={cn('num mt-2 text-[26px] font-extrabold', data.counts.pending > 0 ? 'text-fg' : 'text-faint')}>{data.counts.pending}</p>
          </div>
          <div className="card p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Approved</p>
            <p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.approved}</p>
          </div>
          <div className="card p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Rejected</p>
            <p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.rejected}</p>
          </div>
          <div className="card p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Total requests</p>
            <p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.total}</p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setFilter(tab.value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] font-extrabold transition',
                filter === tab.value ? 'border-fg bg-fg text-surface' : 'border-line text-muted hover:text-fg'
              )}
            >
              {tab.label}
              {tab.value === 'pending' && data?.counts.pending ? (
                <span className={cn('rounded-full px-1.5 text-[10px]', filter === 'pending' ? 'bg-surface/15' : 'bg-amber/20 text-fg')}>{data.counts.pending}</span>
              ) : null}
            </button>
          ))}
        </div>
        <div className="relative w-full lg:w-72">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search borrower name, email, or phone"
            aria-label="Search profile change requests"
            className="input w-full pl-9 text-[12px]"
          />
        </div>
      </div>

      {error && !data ? (
        <div className="card"><ErrorPanel message={error.message || 'Profile change requests could not be loaded.'} onRetry={refresh} /></div>
      ) : null}

      {data && data.requests.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardCheck}
            title={filter === 'pending' ? 'No profile changes are waiting' : 'No profile change requests found'}
            description={filter === 'pending'
              ? 'When a borrower asks to update income, debts, employment, or location, the request will wait here for your approval.'
              : 'Try another filter or clear the search.'}
          />
        </div>
      ) : null}

      <div className="space-y-3">
        {data?.requests.map((request) => {
          const meta = STATUS_META[request.status];
          const flags = riskFlags(request);
          const headroomChange = request.metrics.after.headroomCents - request.metrics.before.headroomCents;
          const dtiWorse = request.metrics.after.dtiBps > request.metrics.before.dtiBps;
          return (
            <section key={request.id} className="card overflow-hidden">
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={request.user.name} size={38} />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-extrabold text-fg">
                        {request.user.name} <span className="font-medium text-faint">· {request.user.email}</span>
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-faint">
                        <span>Borrower #{request.user.id}</span>
                        <span>·</span>
                        <span>Sent {dateTime(request.createdAt)}</span>
                        {request.user.phone ? <><span>·</span><span>{request.user.phone}</span></> : null}
                        {request.reviewedAt ? <><span>·</span><span>Reviewed {dateTime(request.reviewedAt)}</span></> : null}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {request.status === 'pending' && headroomChange > 0 ? (
                      <Badge tone="amber">Headroom up {money(headroomChange)}/mo</Badge>
                    ) : null}
                    <Badge tone={meta.tone} dot>{meta.label}</Badge>
                  </div>
                </div>

                {request.userNote ? (
                  <div className="mt-4 rounded-[8px] border border-line bg-paper px-3.5 py-2.5 text-[12px] font-medium leading-relaxed text-muted">
                    <span className="font-extrabold text-fg">Borrower note: </span>{request.userNote}
                  </div>
                ) : null}

                <div className="mt-4 overflow-hidden rounded-[10px] border border-line">
                  <div className="grid grid-cols-[1fr_1fr_1fr] gap-2 border-b border-line bg-paper px-3.5 py-2 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                    <span>Field</span>
                    <span>Current live value</span>
                    <span>Requested value</span>
                  </div>
                  {request.diff.map((item) => (
                    <div key={item.field} className="grid grid-cols-[1fr_1fr_1fr] items-center gap-2 border-b border-line px-3.5 py-2.5 last:border-b-0">
                      <span className="text-[11.5px] font-bold text-muted">{item.label}</span>
                      <span className="break-words text-[12px] font-semibold text-faint line-through">{formatValue(item.field, item.before)}</span>
                      <span className="flex min-w-0 items-center gap-1.5 break-words text-[12px] font-extrabold text-fg">
                        <ArrowRight size={12} className="shrink-0 text-faint" />
                        {formatValue(item.field, item.after)}
                      </span>
                    </div>
                  ))}
                  {request.diff.length === 0 ? (
                    <div className="px-3.5 py-3 text-[12px] font-medium text-faint">No field differences were recorded.</div>
                  ) : null}
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div className="rounded-[8px] border border-line bg-paper px-3.5 py-2.5">
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Debt-to-income impact</p>
                    <p className="mt-1 flex items-center gap-2 text-[13px] font-extrabold text-fg">
                      <span className="text-faint line-through">{pct(request.metrics.before.dtiBps, 1)}</span>
                      <ArrowRight size={12} className="text-faint" />
                      <span className={dtiWorse ? 'text-coral' : 'text-fg'}>{pct(request.metrics.after.dtiBps, 1)}</span>
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-line bg-paper px-3.5 py-2.5">
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Borrowing headroom impact</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-extrabold text-fg">
                      <span className="text-faint line-through">{money(request.metrics.before.headroomCents)}</span>
                      <ArrowRight size={12} className="text-faint" />
                      <span>{money(request.metrics.after.headroomCents)}<span className="text-[10px] font-bold text-faint">/mo</span></span>
                    </p>
                  </div>
                </div>

                {flags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {flags.map((flag) => <Badge key={flag.label} tone={flag.tone}>{flag.label}</Badge>)}
                  </div>
                ) : null}

                {request.status === 'pending' ? (
                  <div className="mt-4 space-y-3 border-t border-line pt-4">
                    <div>
                      <label htmlFor={`profile-review-note-${request.id}`} className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint">
                        Review note
                        <span className="text-[10px] font-bold normal-case tracking-normal text-faint">Required when rejecting</span>
                      </label>
                      <textarea
                        id={`profile-review-note-${request.id}`}
                        value={notes[request.id] || ''}
                        onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))}
                        maxLength={500}
                        rows={2}
                        placeholder="For example: Payslip and employer letter in the vault confirm the new salary."
                        className="input mt-1.5 w-full text-[12.5px]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="lime"
                        loading={busy === `${request.id}:approve`}
                        disabled={Boolean(busy) && busy !== `${request.id}:approve`}
                        icon={<ShieldCheck size={14} />}
                        onClick={() => void review(request, 'approve')}
                      >
                        Approve and update profile
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busy === `${request.id}:reject`}
                        disabled={Boolean(busy) && busy !== `${request.id}:reject`}
                        icon={<ShieldX size={14} />}
                        onClick={() => void review(request, 'reject')}
                      >
                        Reject change
                      </Button>
                    </div>
                    <p className="text-[11px] font-medium leading-relaxed text-faint">
                      Approve only when proof supports the new figures. Approval updates the live lender snapshot at once. Rejection leaves the current profile in place and notifies the borrower with your note.
                    </p>
                  </div>
                ) : (
                  <div className="mt-4 border-t border-line pt-3.5">
                    <InlineNote tone={request.status === 'approved' ? 'lime' : request.status === 'rejected' ? 'coral' : 'neutral'}>
                      {request.status === 'approved'
                        ? 'Approved'
                        : request.status === 'rejected'
                          ? 'Rejected'
                          : 'Withdrawn by borrower'}
                      {request.adminName ? ` by ${request.adminName}` : ''}
                      {request.reviewedAt ? ` · ${dateTime(request.reviewedAt)}` : ''}
                      {request.reviewNote ? `. Note: ${request.reviewNote}` : '.'}
                    </InlineNote>
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
