import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Building2,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Info,
  LogOut,
  RefreshCw,
  RotateCcw,
  SearchX,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorPanel,
  InlineNote,
  Modal,
  PageHeader,
  RequestStatusBadge,
  RoleBadge,
  SearchInput,
  Skeleton,
  TableSkeleton,
  TextArea,
  VerifiedBadge,
  cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import {
  DOC_KIND_LABEL,
  compactMoney,
  dateShort,
  dateTime,
  formatBytes,
  money,
  pct,
  timeAgo,
} from '../lib/format';
import type { AdminUser, AdminUserDetail, Role } from '../lib/types';

interface UsersResponse {
  users: AdminUser[];
  counts: { total: number; borrowers: number; lenders: number; admins: number; suspended: number };
  query: { q: string; role: string; status: string };
}

interface UserDetailResponse extends AdminUserDetail {}

const ROLE_FILTERS: { value: '' | Role; label: string }[] = [
  { value: '', label: 'All users' },
  { value: 'borrower', label: 'Borrowers' },
  { value: 'lender', label: 'Lenders' },
  { value: 'admin', label: 'Admins' },
];

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="tile p-3">
      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">{label}</p>
      <p className="mt-1 break-words text-[12.5px] font-bold leading-snug text-fg">{value}</p>
    </div>
  );
}

function UserModal({
  userId,
  open,
  onClose,
  onChanged,
}: {
  userId: number | null;
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const { data, loading, error, refresh } = useResource<UserDetailResponse>(
    open && userId ? `/api/admin/users/${userId}` : null
  );
  const [mode, setMode] = useState<'none' | 'suspend' | 'reactivate' | 'signout'>('none');
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [acting, setActing] = useState(false);

  useEffect(() => {
    setMode('none');
    setReason('');
    setActionError('');
  }, [userId, open]);

  const detail = data;
  const user = detail?.user ?? null;

  const startMode = (next: 'suspend' | 'reactivate' | 'signout') => {
    setActionError('');
    if (next === 'suspend') setReason('');
    setMode(next);
  };

  const cancelMode = () => {
    if (acting) return;
    setMode('none');
    setActionError('');
  };

  const refreshAll = () => {
    refresh();
    onChanged();
  };

  const submitSuspend = async () => {
    if (!user || acting) return;
    const cleaned = reason.trim();
    if (cleaned.length < 3) {
      setActionError('Give a short reason (at least 3 characters) for the suspension.');
      return;
    }
    setActing(true);
    setActionError('');
    try {
      await api(`/api/admin/users/${user.id}/suspend`, { method: 'POST', body: { reason: cleaned } });
      toast({
        title: 'Account suspended',
        message: `${user.name} has been signed out and can no longer sign in until reactivated.`,
      });
      setMode('none');
      refreshAll();
    } catch (err) {
      setActionError(errorMessage(err) || 'The account could not be suspended.');
    } finally {
      setActing(false);
    }
  };

  const submitReactivate = async () => {
    if (!user || acting) return;
    setActing(true);
    setActionError('');
    try {
      await api(`/api/admin/users/${user.id}/reactivate`, { method: 'POST', body: {} });
      toast({ title: 'Account reactivated', message: `${user.name} can sign in to Vouch again.` });
      setMode('none');
      refreshAll();
    } catch (err) {
      setActionError(errorMessage(err) || 'The account could not be reactivated.');
    } finally {
      setActing(false);
    }
  };

  const submitSignout = async () => {
    if (!user || acting) return;
    setActing(true);
    setActionError('');
    try {
      const result = await api<{ ok: boolean; sessions: number }>(`/api/admin/users/${user.id}/signout`, {
        method: 'POST',
        body: {},
      });
      toast({
        title: 'Sessions ended',
        message:
          result.sessions > 0
            ? `${result.sessions} active ${result.sessions === 1 ? 'session was' : 'sessions were'} ended. ${user.name} must sign in again.`
            : `${user.name} had no active sessions to end.`,
        tone: 'info',
      });
      setMode('none');
      refreshAll();
    } catch (err) {
      setActionError(errorMessage(err) || 'The sessions could not be ended.');
    } finally {
      setActing(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!acting) onClose();
      }}
      eyebrow="User record"
      title={user ? user.name : loading ? 'Loading user...' : 'User record'}
      description={user ? user.email : undefined}
      size="xl"
      dismissible={!acting}
      footer={
        mode === 'none' && user ? (
          <>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
            {user.role !== 'admin' ? (
              <>
                <Button variant="outline" size="sm" icon={<LogOut size={13} />} onClick={() => startMode('signout')}>
                  Sign out sessions
                </Button>
                {user.suspendedAt ? (
                  <Button variant="lime" size="sm" icon={<RotateCcw size={13} />} onClick={() => startMode('reactivate')}>
                    Reactivate account
                  </Button>
                ) : (
                  <Button variant="danger-soft" size="sm" icon={<Ban size={13} />} onClick={() => startMode('suspend')}>
                    Suspend account
                  </Button>
                )}
              </>
            ) : null}
          </>
        ) : mode !== 'none' ? (
          <Button variant="ghost" size="sm" onClick={cancelMode} disabled={acting}>
            Back
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {loading && !data ? (
        <div className="space-y-4" aria-label="Loading user">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-20" />
            <Skeleton className="h-6 w-28" />
          </div>
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-3 sm:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
        </div>
      ) : error && !data ? (
        <ErrorPanel message={error.message || 'This user record could not be loaded.'} onRetry={refresh} />
      ) : detail && user ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <RoleBadge role={user.role} />
            {user.suspendedAt ? (
              <Badge tone="coral" dot>
                Suspended
              </Badge>
            ) : (
              <Badge tone="lime" dot>
                Active
              </Badge>
            )}
            <Badge tone="neutral">Joined {dateShort(user.createdAt)}</Badge>
            {user.role !== 'admin' ? (
              <Badge tone={detail.activeSessions > 0 ? 'sky' : 'neutral'}>
                {detail.activeSessions} active {detail.activeSessions === 1 ? 'session' : 'sessions'}
              </Badge>
            ) : null}
            {detail.lastSessionAt ? (
              <span className="text-[11px] font-medium text-faint">Last session {timeAgo(detail.lastSessionAt)}</span>
            ) : null}
          </div>

          {user.suspendedAt ? (
            <InlineNote tone="coral" icon={<AlertTriangle size={14} />}>
              <span className="font-extrabold">Suspended {dateTime(user.suspendedAt)}.</span>{' '}
              {user.suspendedReason || 'No reason was recorded.'} This account cannot sign in while suspended.
            </InlineNote>
          ) : null}

          {user.role === 'borrower' ? (
            <>
              <section>
                <h3 className="mb-2.5 text-[13px] font-extrabold tracking-[-0.02em] text-fg">Borrower profile</h3>
                {detail.profile && detail.profile.onboarded ? (
                  <>
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      <InfoCell label="Location" value={detail.profile.location || '—'} />
                      <InfoCell label="Occupation" value={detail.profile.occupation || '—'} />
                      <InfoCell label="Employment" value={detail.profile.employmentType || '—'} />
                      <InfoCell label="Employer" value={detail.profile.employer || '—'} />
                      <InfoCell label="Credit band" value={detail.profile.creditBand || '—'} />
                      <InfoCell label="Monthly income" value={money(detail.profile.monthlyIncomeCents)} />
                      <InfoCell label="Monthly debts" value={money(detail.profile.monthlyDebtsCents)} />
                      <InfoCell label="Debt-to-income" value={pct(detail.profile.dtiBps, 1)} />
                      <InfoCell label="Monthly headroom" value={money(detail.profile.monthlyHeadroomCents)} />
                    </div>
                  </>
                ) : (
                  <InlineNote tone="amber" icon={<Info size={14} />}>
                    This borrower has not completed onboarding or added their financial profile.
                  </InlineNote>
                )}
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-extrabold tracking-[-0.02em] text-fg">Document vault</h3>
                  <span className="text-[11px] font-bold text-faint">{detail.documents.length} files</span>
                </div>
                {detail.documents.length === 0 ? (
                  <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3 text-[12px] font-medium text-muted">
                    This borrower has not uploaded any documents.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[6px] border border-line">
                    {detail.documents.map((doc) => {
                      const isImage = doc.mimeType.startsWith('image/');
                      return (
                        <li key={doc.id} className="flex items-center gap-2.5 bg-[var(--input-bg)] px-3.5 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border border-line text-muted">
                            {isImage ? <ImageIcon size={14} /> : <FileText size={14} />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[12.5px] font-bold text-fg">{doc.title}</p>
                            <p className="truncate text-[10.5px] font-medium text-faint">
                              {DOC_KIND_LABEL[doc.kind] || doc.kind} · {formatBytes(doc.sizeBytes)} · {dateShort(doc.createdAt)}
                            </p>
                          </div>
                          <a
                            href={`/api/admin/documents/${doc.id}/file`}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-outline btn-xs shrink-0"
                          >
                            View
                            <ArrowUpRight size={11} />
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <p className="mt-2 text-[10.5px] font-medium text-faint">Opening a document is recorded in the audit trail.</p>
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-extrabold tracking-[-0.02em] text-fg">Recent requests</h3>
                  <span className="text-[11px] font-bold text-faint">
                    {user.requestsCount} total
                  </span>
                </div>
                {detail.requests.length === 0 ? (
                  <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3 text-[12px] font-medium text-muted">
                    This borrower has not published any requests yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[6px] border border-line">
                    {detail.requests.map((request) => (
                      <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 bg-[var(--input-bg)] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <Link
                            to={`/requests/${request.id}`}
                            className="block truncate text-[12.5px] font-bold text-fg hover:underline hover:decoration-lime hover:underline-offset-4"
                          >
                            {request.title}
                          </Link>
                          <p className="num mt-0.5 text-[10.5px] font-bold text-faint">
                            {request.ref} · {money(request.amountCents)} · {dateShort(request.createdAt)}
                          </p>
                        </div>
                        <RequestStatusBadge status={request.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}

          {user.role === 'lender' ? (
            <>
              <section>
                <h3 className="mb-2.5 text-[13px] font-extrabold tracking-[-0.02em] text-fg">Lending institution</h3>
                {detail.institution ? (
                  <div className="rounded-[8px] border border-line bg-[var(--input-bg)] p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar
                          name={detail.institution.initials || detail.institution.name}
                          accent={detail.institution.accent}
                          size={40}
                          square
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13.5px] font-extrabold tracking-[-0.02em] text-fg">{detail.institution.name}</p>
                          <p className="mt-0.5 text-[11.5px] font-medium text-faint">
                            {detail.institution.type} · {detail.institution.usersCount} {detail.institution.usersCount === 1 ? 'user' : 'users'}
                          </p>
                        </div>
                      </div>
                      <VerifiedBadge verified={detail.institution.verified} compact />
                    </div>
                    <div className="mt-3.5 grid grid-cols-3 gap-px overflow-hidden rounded-[6px] border border-line bg-[var(--line)]">
                      <div className="bg-surface px-2.5 py-2">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Proposals</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">{detail.institution.offersTotal}</p>
                      </div>
                      <div className="bg-surface px-2.5 py-2">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Accepted</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">{detail.institution.offersAccepted}</p>
                      </div>
                      <div className="bg-surface px-2.5 py-2">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Funded</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">{compactMoney(detail.institution.fundedVolumeCents)}</p>
                      </div>
                    </div>
                    <Link to={`/lenders?q=${encodeURIComponent(detail.institution.name)}`} className="btn btn-outline btn-sm mt-3.5 w-full">
                      Manage institution
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>
                ) : (
                  <InlineNote tone="amber" icon={<Info size={14} />}>
                    This lender is not linked to a lending institution.
                  </InlineNote>
                )}
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <h3 className="text-[13px] font-extrabold tracking-[-0.02em] text-fg">Recent proposals</h3>
                  <span className="text-[11px] font-bold text-faint">{user.offersCount} submitted</span>
                </div>
                {detail.offers.length === 0 ? (
                  <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3 text-[12px] font-medium text-muted">
                    This lender has not submitted any proposals yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[6px] border border-line">
                    {detail.offers.map((offer) => (
                      <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 bg-[var(--input-bg)] px-3.5 py-2.5">
                        <div className="min-w-0">
                          <Link
                            to={`/requests/${offer.requestId}`}
                            className="block truncate text-[12.5px] font-bold text-fg hover:underline hover:decoration-lime hover:underline-offset-4"
                          >
                            {offer.request?.title || `Request #${offer.requestId}`}
                          </Link>
                          <p className="num mt-0.5 text-[10.5px] font-bold text-faint">
                            {offer.request?.ref} · {money(offer.amountCents)} at {pct(offer.aprBps)} APR
                          </p>
                        </div>
                        <Badge
                          tone={
                            offer.status === 'accepted'
                              ? 'lime'
                              : offer.status === 'active'
                                ? 'sky'
                                : offer.status === 'declined'
                                  ? 'coral'
                                  : offer.status === 'expired'
                                    ? 'amber'
                                    : 'neutral'
                          }
                          dot
                        >
                          {offer.status.charAt(0).toUpperCase() + offer.status.slice(1)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}

          {user.role === 'admin' ? (
            <InlineNote tone="violet" icon={<ShieldCheck size={14} />}>
              This person can sign in to the operations console with full access to requests, documents, lenders, and users. Add or review operator seats in Settings.
            </InlineNote>
          ) : null}

          {mode === 'suspend' ? (
            <div className="rounded-[8px] border border-coral/30 bg-coral/[0.06] p-3.5">
              <h3 className="text-[13px] font-extrabold text-fg">Suspend this account?</h3>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
                {user.name} will be signed out immediately and blocked from signing in. Their existing requests, proposals, and documents stay on record.
              </p>
              <label className="label mt-3.5" htmlFor="suspend-reason">
                Reason for suspension
              </label>
              <TextArea
                id="suspend-reason"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={200}
                placeholder="For example: suspected fraudulent documents or repeated policy breaches"
                disabled={acting}
                autoFocus
              />
              <div className="mt-1 flex justify-end text-[10.5px] font-bold text-faint">{reason.length}/200</div>
              {actionError ? (
                <div className="mt-2">
                  <InlineNote tone="coral">{actionError}</InlineNote>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={cancelMode} disabled={acting}>
                  Cancel
                </Button>
                <Button variant="danger" size="sm" loading={acting} icon={<Ban size={13} />} onClick={submitSuspend}>
                  Confirm suspension
                </Button>
              </div>
            </div>
          ) : null}

          {mode === 'reactivate' ? (
            <div className="rounded-[8px] border border-lime/30 bg-lime/[0.06] p-3.5">
              <h3 className="text-[13px] font-extrabold text-fg">Reactivate this account?</h3>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
                {user.name} will be able to sign in to Vouch again. The suspension history stays in the audit trail.
              </p>
              {actionError ? (
                <div className="mt-2.5">
                  <InlineNote tone="coral">{actionError}</InlineNote>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={cancelMode} disabled={acting}>
                  Cancel
                </Button>
                <Button variant="lime" size="sm" loading={acting} icon={<RotateCcw size={13} />} onClick={submitReactivate}>
                  Confirm reactivation
                </Button>
              </div>
            </div>
          ) : null}

          {mode === 'signout' ? (
            <div className="rounded-[8px] border border-line bg-[var(--input-bg)] p-3.5">
              <h3 className="text-[13px] font-extrabold text-fg">End all sessions?</h3>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
                This signs {user.name} out on every device. They will need to sign in again with their password. Their account stays active.
              </p>
              {actionError ? (
                <div className="mt-2.5">
                  <InlineNote tone="coral">{actionError}</InlineNote>
                </div>
              ) : null}
              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={cancelMode} disabled={acting}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" loading={acting} icon={<LogOut size={13} />} onClick={submitSignout}>
                  Sign out sessions
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </Modal>
  );
}

export default function UsersPage() {
  const [searchParams] = useSearchParams();
  const urlQuery = searchParams.get('q') || '';
  const [role, setRole] = useState<'' | Role>('');
  const [status, setStatus] = useState<'' | 'active' | 'suspended'>('');
  const [search, setSearch] = useState(urlQuery);
  const debouncedSearch = useDebouncedValue(search);
  const path = `/api/admin/users${buildQuery({ q: debouncedSearch, role, status })}`;
  const { data, loading, error, refresh } = useResource<UsersResponse>(path);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (urlQuery) setSearch(urlQuery);
  }, [urlQuery]);

  const users = data?.users ?? [];
  const counts = data?.counts ?? { total: 0, borrowers: 0, lenders: 0, admins: 0, suspended: 0 };
  const hasFilters = Boolean(role || status || search.trim());

  const clearFilters = () => {
    setRole('');
    setStatus('');
    setSearch('');
  };

  const openUser = (id: number) => {
    setSelectedId(id);
    setModalOpen(true);
  };

  const closeUser = () => {
    setModalOpen(false);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Community"
        title="Users"
        description="Search borrowers, lenders, and operators. Inspect records, review documents, and control account access."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
            Refresh
          </Button>
        }
      />

      <section className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="User totals">
        {[
          { label: 'Total accounts', value: counts.total, color: '#C8F169' },
          { label: 'Borrowers', value: counts.borrowers, color: '#8FC7FF' },
          { label: 'Lenders', value: counts.lenders, color: '#5EE6A0' },
          { label: 'Operators', value: counts.admins, color: '#B79CFF' },
          { label: 'Suspended', value: counts.suspended, color: '#FF7A59' },
        ].map((item) => (
          <div key={item.label} className="card-flat flex items-center gap-3 px-3.5 py-3">
            <span className="h-7 w-1 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden="true" />
            <div className="min-w-0">
              <p className="truncate text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">{item.label}</p>
              <p className="num mt-0.5 text-[20px] font-extrabold leading-none tracking-[-0.03em] text-fg">{item.value}</p>
            </div>
          </div>
        ))}
      </section>

      {error && !data ? (
        <div className="card">
          <ErrorPanel message={error.message || 'Users could not be loaded.'} onRetry={refresh} />
        </div>
      ) : loading && !data ? (
        <TableSkeleton rows={6} columns={5} />
      ) : (
        <div className={cn('card overflow-hidden transition-opacity duration-200', loading && data ? 'opacity-70' : 'opacity-100')}>
          <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar xl:pb-0" role="group" aria-label="Filter users by role">
              {ROLE_FILTERS.map((filter) => (
                <button
                  key={filter.value || 'all'}
                  type="button"
                  className="filter-pill"
                  data-active={role === filter.value ? 'true' : 'false'}
                  onClick={() => setRole(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <select
                className="input h-[38px] w-full py-0 text-[12px] sm:w-[150px]"
                value={status}
                onChange={(event) => setStatus(event.target.value as '' | 'active' | 'suspended')}
                aria-label="Filter users by status"
              >
                <option value="">All statuses</option>
                <option value="active">Active only</option>
                <option value="suspended">Suspended only</option>
              </select>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search name, email, or institution..."
                aria-label="Search users"
                className="w-full sm:w-[290px]"
              />
            </div>
          </div>

          {users.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="No users match these filters"
                description="Try a different role, clear the status filter, or search for another name or email."
                action={
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={UserPlus}
                title="No users yet"
                description="Borrowers and lenders appear here as soon as they register in the Vouch app."
              />
            )
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[880px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[var(--input-bg)]">
                      <th className="table-th">User</th>
                      <th className="table-th">Role</th>
                      <th className="table-th">Context</th>
                      <th className="table-th">Status</th>
                      <th className="table-th">Joined</th>
                      <th className="table-th text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="row-link border-b border-line last:border-b-0">
                        <td className="table-td max-w-[260px]">
                          <div className="flex items-center gap-2.5">
                            <Avatar
                              name={user.name}
                              accent={user.role === 'lender' ? user.institution?.accent : undefined}
                              square={user.role === 'lender'}
                              size={32}
                            />
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-extrabold text-fg">{user.name}</p>
                              <p className="truncate text-[11px] font-medium text-faint">{user.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-td">
                          <RoleBadge role={user.role} />
                        </td>
                        <td className="table-td max-w-[260px]">
                          {user.role === 'borrower' ? (
                            <>
                              <p className="text-[12px] font-bold text-fg">
                                {user.requestsCount} {user.requestsCount === 1 ? 'request' : 'requests'} · {user.documentsCount} {user.documentsCount === 1 ? 'doc' : 'docs'}
                              </p>
                              <p className="text-[11px] font-medium text-faint">
                                {user.onboarded ? 'Profile complete' : 'Onboarding pending'}
                              </p>
                            </>
                          ) : user.role === 'lender' ? (
                            <>
                              <p className="flex items-center gap-1.5 truncate text-[12px] font-bold text-fg">
                                <Building2 size={12} className="shrink-0 text-faint" />
                                <span className="truncate">{user.institution?.name || 'No institution'}</span>
                                {user.institution?.verified ? <ShieldCheck size={12} className="shrink-0 text-lime" aria-label="Verified institution" /> : null}
                              </p>
                              <p className="text-[11px] font-medium text-faint">
                                {user.offersCount} {user.offersCount === 1 ? 'proposal' : 'proposals'} · {user.institution?.verified ? 'Verified' : 'Awaiting review'}
                              </p>
                            </>
                          ) : (
                            <>
                              <p className="text-[12px] font-bold text-fg">Vouch operations</p>
                              <p className="text-[11px] font-medium text-faint">Console access</p>
                            </>
                          )}
                        </td>
                        <td className="table-td">
                          {user.suspendedAt ? (
                            <Badge tone="coral" dot title={user.suspendedReason}>
                              Suspended
                            </Badge>
                          ) : (
                            <Badge tone="lime" dot>
                              Active
                            </Badge>
                          )}
                        </td>
                        <td className="table-td">
                          <p className="text-[12px] font-bold text-fg">{dateShort(user.createdAt)}</p>
                          <p className="text-[11px] font-medium text-faint">{timeAgo(user.createdAt)}</p>
                        </td>
                        <td className="table-td text-right">
                          <Button
                            variant="outline"
                            size="xs"
                            iconRight={<ChevronRight size={12} />}
                            onClick={() => openUser(user.id)}
                          >
                            Manage
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[var(--line)] md:hidden">
                {users.map((user) => (
                  <div key={user.id} className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={user.name}
                          accent={user.role === 'lender' ? user.institution?.accent : undefined}
                          square={user.role === 'lender'}
                          size={36}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-extrabold text-fg">{user.name}</p>
                          <p className="truncate text-[11px] font-medium text-faint">{user.email}</p>
                        </div>
                      </div>
                      {user.suspendedAt ? <Badge tone="coral" dot>Suspended</Badge> : <Badge tone="lime" dot>Active</Badge>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <RoleBadge role={user.role} />
                      <span className="text-[11px] font-medium text-muted">
                        {user.role === 'borrower'
                          ? `${user.requestsCount} ${user.requestsCount === 1 ? 'request' : 'requests'} · ${user.documentsCount} ${user.documentsCount === 1 ? 'doc' : 'docs'}`
                          : user.role === 'lender'
                            ? `${user.institution?.name || 'No institution'} · ${user.offersCount} ${user.offersCount === 1 ? 'proposal' : 'proposals'}`
                            : 'Vouch operations'}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-faint">Joined {dateShort(user.createdAt)}</span>
                      <Button variant="outline" size="sm" iconRight={<ChevronRight size={12} />} onClick={() => openUser(user.id)}>
                        Manage
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[11px] font-medium text-faint">
                <span>
                  Showing {users.length} {users.length === 1 ? 'user' : 'users'} · newest first
                </span>
                {loading ? <span>Refreshing...</span> : <span>Up to 250 records per view</span>}
              </div>
            </>
          )}
        </div>
      )}

      <UserModal userId={selectedId} open={modalOpen} onClose={closeUser} onChanged={refresh} />
    </div>
  );
}
