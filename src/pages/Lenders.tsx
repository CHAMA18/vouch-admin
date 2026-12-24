import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  Check,
  Landmark,
  Mail,
  Pencil,
  RefreshCw,
  SearchX,
  ShieldCheck,
  ShieldOff,
  Users,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  CardSkeleton,
  EmptyState,
  ErrorPanel,
  Field,
  InlineNote,
  Modal,
  OfferStatusBadge,
  PageHeader,
  SearchInput,
  Skeleton,
  VerifiedBadge,
  cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import { LenderHealthPanel } from '../components/SystemOps';
import { compactMoney, dateTime, money, pct, timeAgo } from '../lib/format';
import type { AdminInstitution, AdminOffer } from '../lib/types';

interface InstitutionsResponse {
  institutions: AdminInstitution[];
  query: { q: string; status: string };
}

interface InstitutionDetailResponse {
  institution: AdminInstitution;
  recentOffers: AdminOffer[];
}

type StatusFilter = '' | 'verified' | 'unverified';

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: '', label: 'All institutions' },
  { value: 'verified', label: 'Verified' },
  { value: 'unverified', label: 'Awaiting review' },
];

interface EditForm {
  name: string;
  type: string;
  tagline: string;
  about: string;
  accent: string;
  verified: boolean;
}

function InstitutionDetailModal({ institutionId, onClose }: { institutionId: number | null; onClose: () => void }) {
  const { data, loading, error, refresh } = useResource<InstitutionDetailResponse>(
    institutionId ? `/api/admin/institutions/${institutionId}` : null
  );

  return (
    <Modal
      open={institutionId !== null}
      onClose={onClose}
      eyebrow="Lender profile"
      title={data?.institution.name || 'Institution details'}
      description={data ? `${data.institution.type} · ${data.institution.usersCount} ${data.institution.usersCount === 1 ? 'user' : 'users'} · joined ${dateTime(data.institution.createdAt)}` : undefined}
      size="lg"
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      {loading && !data ? (
        <div className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-16" />
            ))}
          </div>
          <Skeleton className="h-32 w-full" />
        </div>
      ) : error && !data ? (
        <ErrorPanel message={error.message || 'Institution details could not be loaded.'} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3.5">
              <Avatar name={data.institution.initials || data.institution.name} accent={data.institution.accent} size={48} square />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-extrabold tracking-[-0.025em] text-fg">{data.institution.name}</p>
                <p className="mt-0.5 truncate text-[12px] font-medium text-muted">{data.institution.tagline || data.institution.type}</p>
              </div>
            </div>
            <VerifiedBadge verified={data.institution.verified} />
          </div>

          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-line bg-[var(--line)] sm:grid-cols-4">
            <div className="bg-surface p-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Funded volume</p>
              <p className="num mt-1 text-[15px] font-extrabold text-fg">{compactMoney(data.institution.fundedVolumeCents)}</p>
            </div>
            <div className="bg-surface p-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Proposals</p>
              <p className="num mt-1 text-[15px] font-extrabold text-fg">{data.institution.offersTotal}</p>
            </div>
            <div className="bg-surface p-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Accepted</p>
              <p className="num mt-1 text-[15px] font-extrabold text-fg">{data.institution.offersAccepted}</p>
            </div>
            <div className="bg-surface p-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Win rate</p>
              <p className="num mt-1 text-[15px] font-extrabold text-fg">{pct(data.institution.winRateBps, 1)}</p>
            </div>
          </div>

          {data.institution.about ? (
            <div>
              <p className="label">About</p>
              <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3 text-[12.5px] font-medium leading-relaxed text-muted">
                {data.institution.about}
              </p>
            </div>
          ) : null}

          <div>
            <p className="label">Institution users</p>
            {data.institution.users.length === 0 ? (
              <p className="text-[12px] font-medium text-muted">No users are linked to this institution.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[6px] border border-line">
                {data.institution.users.map((user) => (
                  <li key={user.id} className="flex items-center gap-2.5 bg-[var(--input-bg)] px-3.5 py-2.5">
                    <Avatar name={user.name} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold text-fg">{user.name}</p>
                      <p className="truncate text-[11px] font-medium text-faint">{user.email}</p>
                    </div>
                    {user.suspendedAt ? <Badge tone="coral">Suspended</Badge> : <Badge tone="lime" dot>Active</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="label">Recent proposals</p>
            {data.recentOffers.length === 0 ? (
              <p className="text-[12px] font-medium text-muted">This institution has not submitted any proposals yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--line)] overflow-hidden rounded-[6px] border border-line">
                {data.recentOffers.map((offer) => (
                  <li key={offer.id} className="flex flex-wrap items-center justify-between gap-2 bg-[var(--input-bg)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <Link to={`/requests/${offer.requestId}`} className="block truncate text-[12.5px] font-bold text-fg hover:underline hover:decoration-lime hover:underline-offset-4">
                        {offer.request?.title || `Request #${offer.requestId}`}
                      </Link>
                      <p className="num mt-0.5 text-[10.5px] font-bold text-faint">
                        {offer.request?.ref} · {money(offer.amountCents)} at {pct(offer.aprBps)} APR
                      </p>
                    </div>
                    <OfferStatusBadge status={offer.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function LendersPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState<StatusFilter>('');
  const path = `/api/admin/institutions${buildQuery({ q: debouncedSearch, status })}`;
  const { data, loading, error, refresh } = useResource<InstitutionsResponse>(path);

  const [busy, setBusy] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<AdminInstitution | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ name: '', type: '', tagline: '', about: '', accent: '#163C2E', verified: true });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [detailId, setDetailId] = useState<number | null>(null);

  const institutions = data?.institutions ?? [];
  const hasFilters = Boolean(search.trim() || status);

  const clearFilters = () => {
    setSearch('');
    setStatus('');
  };

  const toggleVerify = async (institution: AdminInstitution) => {
    if (busy) return;
    const next = !institution.verified;
    setBusy(`${institution.id}:verify`);
    try {
      await api(`/api/admin/institutions/${institution.id}`, { method: 'PATCH', body: { verified: next } });
      toast({
        title: next ? `${institution.name} verified` : `Verification paused for ${institution.name}`,
        message: next
          ? 'The institution can now claim first looks and submit proposals. Its team has been notified.'
          : 'The institution can no longer claim first looks or submit new proposals. Its team has been notified.',
        tone: next ? 'success' : 'info',
      });
      refresh();
    } catch (err) {
      toast({ title: 'Could not update verification', message: errorMessage(err), tone: 'error' });
    } finally {
      setBusy(null);
    }
  };

  const openEdit = (institution: AdminInstitution) => {
    setEditTarget(institution);
    setEditForm({
      name: institution.name,
      type: institution.type,
      tagline: institution.tagline || '',
      about: institution.about || '',
      accent: institution.accent || '#163C2E',
      verified: institution.verified,
    });
    setEditError('');
  };

  const closeEdit = () => {
    if (savingEdit) return;
    setEditTarget(null);
  };

  const saveEdit = async () => {
    if (!editTarget || savingEdit) return;
    setEditError('');
    if (editForm.name.trim().length < 2) {
      setEditError('Enter the institution name.');
      return;
    }
    if (editForm.type.trim().length < 2) {
      setEditError('Enter the institution type.');
      return;
    }
    if (!/^#[0-9A-Fa-f]{6}$/.test(editForm.accent)) {
      setEditError('Choose a valid accent colour.');
      return;
    }
    setSavingEdit(true);
    try {
      const verificationChanged = editForm.verified !== editTarget.verified;
      await api(`/api/admin/institutions/${editTarget.id}`, {
        method: 'PATCH',
        body: {
          name: editForm.name.trim(),
          type: editForm.type.trim(),
          tagline: editForm.tagline.trim(),
          about: editForm.about.trim(),
          accent: editForm.accent,
          verified: editForm.verified,
        },
      });
      toast({
        title: 'Institution updated',
        message: verificationChanged
          ? `${editForm.name.trim()} was saved and its verification status changed.`
          : `${editForm.name.trim()} was saved successfully.`,
      });
      setEditTarget(null);
      refresh();
    } catch (err) {
      setEditError(errorMessage(err) || 'The institution could not be saved.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Lender network"
        title="Lending institutions"
        description="Verify institutions, manage their public profiles, and control which lenders can claim first looks and bid."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
            Refresh
          </Button>
        }
      />

      <div className="mb-4">
        <LenderHealthPanel />
      </div>

      {error && !data ? (
        <div className="card">
          <ErrorPanel message={error.message || 'Lending institutions could not be loaded.'} onRetry={refresh} />
        </div>
      ) : loading && !data ? (
        <CardSkeleton count={6} />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar sm:pb-0" role="group" aria-label="Filter institutions by verification">
              {FILTERS.map((filter) => (
                <button
                  key={filter.value || 'all'}
                  type="button"
                  className="filter-pill"
                  data-active={status === filter.value ? 'true' : 'false'}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </button>
              ))}
            </div>
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Search institution or type..."
              aria-label="Search institutions"
              className="w-full sm:w-[300px]"
            />
          </div>

          {institutions.length === 0 ? (
            <div className="card">
              {hasFilters ? (
                <EmptyState
                  icon={SearchX}
                  title="No institutions match these filters"
                  description="Try a different verification state, clear your search, or view the full lender network."
                  action={
                    <Button variant="outline" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  }
                />
              ) : (
                <EmptyState
                  icon={Landmark}
                  title="No lending institutions yet"
                  description="Institutions appear here as soon as lenders register in the Vouch app. You can then verify them before they bid."
                />
              )}
            </div>
          ) : (
            <div className={cn('grid gap-4 md:grid-cols-2 xl:grid-cols-3', loading ? 'opacity-70' : 'opacity-100')}>
              {institutions.map((institution) => {
                const verifyBusy = busy === `${institution.id}:verify`;
                const editing = busy === `${institution.id}:edit`;
                return (
                  <article key={institution.id} className="card relative flex flex-col overflow-hidden p-4 sm:p-5">
                    <span className="absolute inset-x-0 top-0 h-[2px]" style={{ background: institution.accent }} aria-hidden="true" />
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={institution.initials || institution.name} accent={institution.accent} size={44} square />
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => setDetailId(institution.id)}
                            className="block max-w-full truncate text-left text-[14.5px] font-extrabold tracking-[-0.025em] text-fg transition hover:underline hover:decoration-lime hover:underline-offset-4"
                          >
                            {institution.name}
                          </button>
                          <p className="mt-0.5 truncate text-[11.5px] font-medium text-faint">
                            {institution.type} · {institution.slug}
                          </p>
                        </div>
                      </div>
                      <VerifiedBadge verified={institution.verified} compact />
                    </div>

                    <p className="mt-3.5 line-clamp-2 min-h-[36px] text-[12.5px] font-medium leading-relaxed text-muted">
                      {institution.tagline || institution.about || 'No public description has been added yet.'}
                    </p>

                    <div className="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-[6px] border border-line bg-[var(--line)]">
                      <div className="bg-surface px-2.5 py-2.5">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Funded</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">{compactMoney(institution.fundedVolumeCents)}</p>
                      </div>
                      <div className="bg-surface px-2.5 py-2.5">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Proposals</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">
                          {institution.offersAccepted}/{institution.offersTotal}
                        </p>
                      </div>
                      <div className="bg-surface px-2.5 py-2.5">
                        <p className="text-[8.5px] font-extrabold uppercase tracking-[0.1em] text-faint">Win rate</p>
                        <p className="num mt-1 text-[12.5px] font-extrabold text-fg">{pct(institution.winRateBps, 0)}</p>
                      </div>
                    </div>

                    <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] font-medium text-faint">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Users size={12} className="shrink-0" />
                        <span className="truncate">
                          {institution.usersCount} {institution.usersCount === 1 ? 'user' : 'users'}
                          {institution.contact ? ` · ${institution.contact.name}` : ''}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5">
                        <Mail size={12} />
                        <span className="max-w-[140px] truncate">{institution.contact?.email || 'No contact'}</span>
                      </span>
                    </div>

                    {!institution.verified ? (
                      <div className="mt-3.5 rounded-[6px] border border-amber/25 bg-amber/[0.08] px-2.5 py-2 text-[11px] font-semibold leading-relaxed text-[#ffd57e]">
                        Awaiting verification. This institution cannot claim first looks or submit proposals until approved.
                      </div>
                    ) : null}

                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
                      {institution.verified ? (
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<ShieldOff size={13} />}
                          loading={verifyBusy}
                          disabled={Boolean(busy)}
                          onClick={() => toggleVerify(institution)}
                        >
                          Pause verification
                        </Button>
                      ) : (
                        <Button
                          variant="lime"
                          size="sm"
                          icon={<ShieldCheck size={13} />}
                          loading={verifyBusy}
                          disabled={Boolean(busy)}
                          onClick={() => toggleVerify(institution)}
                        >
                          Verify institution
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Pencil size={12} />}
                        loading={editing}
                        disabled={Boolean(busy)}
                        onClick={() => openEdit(institution)}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="ml-auto"
                        iconRight={<ArrowUpRight size={12} />}
                        onClick={() => setDetailId(institution.id)}
                      >
                        Details
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {institutions.length > 0 ? (
            <p className="mt-4 text-center text-[11px] font-medium text-faint">
              Showing {institutions.length} {institutions.length === 1 ? 'institution' : 'institutions'} · verified institutions can claim first looks and bid
            </p>
          ) : null}
        </>
      )}

      <Modal
        open={editTarget !== null}
        onClose={closeEdit}
        eyebrow="Institution profile"
        title={editTarget ? `Edit ${editTarget.name}` : 'Edit institution'}
        description="Changes update the public profile shown in the Vouch app immediately."
        size="lg"
        dismissible={!savingEdit}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeEdit} disabled={savingEdit}>
              Cancel
            </Button>
            <Button variant="lime" size="sm" loading={savingEdit} icon={<Check size={14} />} onClick={saveEdit}>
              Save changes
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Institution name" htmlFor="inst-name">
              <input
                id="inst-name"
                className="input"
                value={editForm.name}
                onChange={(event) => setEditForm((form) => ({ ...form, name: event.target.value }))}
                maxLength={80}
                disabled={savingEdit}
              />
            </Field>
            <Field label="Institution type" htmlFor="inst-type">
              <input
                id="inst-type"
                className="input"
                value={editForm.type}
                onChange={(event) => setEditForm((form) => ({ ...form, type: event.target.value }))}
                maxLength={40}
                placeholder="Microfinance, Commercial bank..."
                disabled={savingEdit}
              />
            </Field>
          </div>

          <Field label="Tagline" htmlFor="inst-tagline" hint="A short public line shown on the institution's card.">
            <input
              id="inst-tagline"
              className="input"
              value={editForm.tagline}
              onChange={(event) => setEditForm((form) => ({ ...form, tagline: event.target.value }))}
              maxLength={120}
              disabled={savingEdit}
            />
          </Field>

          <Field label="About" htmlFor="inst-about" hint="Up to 500 characters.">
            <textarea
              id="inst-about"
              className="input min-h-[92px]"
              value={editForm.about}
              onChange={(event) => setEditForm((form) => ({ ...form, about: event.target.value }))}
              maxLength={500}
              disabled={savingEdit}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Accent colour" htmlFor="inst-accent" hint="Used for the institution avatar and profile accent.">
              <div className="flex items-center gap-2.5">
                <input
                  id="inst-accent"
                  type="color"
                  value={editForm.accent}
                  onChange={(event) => setEditForm((form) => ({ ...form, accent: event.target.value.toUpperCase() }))}
                  className="h-[42px] w-12 cursor-pointer rounded-[6px] border border-line bg-transparent p-1"
                  disabled={savingEdit}
                  aria-label="Institution accent colour"
                />
                <input
                  className="input font-mono"
                  value={editForm.accent}
                  onChange={(event) => setEditForm((form) => ({ ...form, accent: event.target.value }))}
                  maxLength={7}
                  disabled={savingEdit}
                  aria-label="Accent colour hex value"
                />
              </div>
            </Field>
            <Field label="Verification" hint="Unverified institutions cannot claim first looks or submit proposals.">
              <button
                type="button"
                role="switch"
                aria-checked={editForm.verified}
                onClick={() => setEditForm((form) => ({ ...form, verified: !form.verified }))}
                disabled={savingEdit}
                className="flex h-[42px] w-full items-center justify-between rounded-[6px] border border-strong bg-[var(--input-bg)] px-3 transition hover:bg-[var(--hover)]"
              >
                <span className="text-[12.5px] font-bold text-fg">{editForm.verified ? 'Verified' : 'Awaiting verification'}</span>
                <span
                  className="relative h-[22px] w-[38px] rounded-full transition-colors"
                  style={{ background: editForm.verified ? '#C8F169' : 'var(--line-strong)' }}
                >
                  <span
                    className="absolute top-[3px] h-4 w-4 rounded-full bg-white shadow-sm transition-all"
                    style={{ left: editForm.verified ? '19px' : '3px', background: editForm.verified ? '#08120E' : '#fff' }}
                  />
                </span>
              </button>
            </Field>
          </div>

          {editError ? <InlineNote tone="coral">{editError}</InlineNote> : null}
        </div>
      </Modal>

      <InstitutionDetailModal institutionId={detailId} onClose={() => setDetailId(null)} />
    </div>
  );
}
