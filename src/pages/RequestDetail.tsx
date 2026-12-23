import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  FileText,
  HandCoins,
  Image as ImageIcon,
  Info,
  MessageSquareText,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Star,
  User,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  DetailSkeleton,
  EmptyState,
  ErrorPanel,
  Field,
  InlineNote,
  Modal,
  OfferStatusBadge,
  RequestStatusBadge,
  TextArea,
  cn,
} from '../components/ui';
import { AdminChatView } from '../components/AdminChatView';
import { useToast } from '../context/ToastContext';
import { api, errorMessage, useResource } from '../lib/api';
import {
  DOC_KIND_LABEL,
  EVENT_LABEL,
  dateShort,
  dateTime,
  eventMeta,
  formatBytes,
  money,
  pct,
  timeAgo,
  timeUntil,
} from '../lib/format';
import type { AdminRequestDetail } from '../lib/types';

function Fact({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="bg-surface px-3.5 py-3">
      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">{label}</p>
      <p className="num mt-1 text-[15px] font-extrabold tracking-[-0.02em] text-fg">{value}</p>
      {detail ? <p className="mt-0.5 truncate text-[11px] font-medium text-faint">{detail}</p> : null}
    </div>
  );
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">{label}</p>
      <p className="mt-1 text-[12.5px] font-bold leading-snug text-fg">{value}</p>
    </div>
  );
}

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { toast } = useToast();
  const { data, loading, error, refresh } = useResource<AdminRequestDetail>(id ? `/api/admin/requests/${id}` : null);
  const [takedownOpen, setTakedownOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [acting, setActing] = useState(false);

  if (loading && !data) return <DetailSkeleton />;

  if (error && !data) {
    return (
      <div>
        <Link to="/requests" className="mb-4 inline-flex items-center gap-1.5 text-[12px] font-bold text-muted transition hover:text-fg">
          <ArrowLeft size={14} />
          All requests
        </Link>
        <div className="card">
          <ErrorPanel message={error.message || 'This request could not be loaded.'} onRetry={refresh} />
        </div>
      </div>
    );
  }
  if (!data) return null;

  const { request, borrower, firstLookLender, documents, offers, events, acceptedOfferId } = data;
  const acceptedOffer = offers.find((offer) => offer.id === acceptedOfferId) || null;
  const adminWithdrawEvent = events.find((event) => event.type === 'admin_withdrawn');
  const liveOffers = offers.filter((offer) => offer.status === 'active').length;
  const profile = borrower.profile;

  const openTakedown = () => {
    setReason('');
    setActionError('');
    setTakedownOpen(true);
  };

  const closeTakedown = () => {
    if (acting) return;
    setTakedownOpen(false);
  };

  const submitTakedown = async () => {
    const cleaned = reason.trim();
    if (cleaned.length < 3) {
      setActionError('Give a short reason (at least 3 characters) for taking down this request.');
      return;
    }
    setActing(true);
    setActionError('');
    try {
      await api(`/api/admin/requests/${request.id}/withdraw`, { method: 'POST', body: { reason: cleaned } });
      toast({
        title: 'Request taken down',
        message: `${request.ref} is now withdrawn. Active proposals were withdrawn and the borrower was notified.`,
      });
      setTakedownOpen(false);
      refresh();
    } catch (err) {
      setActionError(errorMessage(err) || 'The request could not be taken down.');
    } finally {
      setActing(false);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link to="/requests" className="inline-flex items-center gap-1.5 text-[12px] font-bold text-muted transition hover:text-fg">
          <ArrowLeft size={14} />
          All requests
        </Link>
        <Button variant="ghost" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
          Refresh
        </Button>
      </div>

      {error ? (
        <div className="mb-4">
          <InlineNote tone="coral">Refresh failed: {error.message}. Showing the last loaded record.</InlineNote>
        </div>
      ) : null}

      <div className="card relative overflow-hidden p-4 sm:p-5">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-lime/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="num chip tone-neutral">{request.ref}</span>
              <RequestStatusBadge status={request.status} />
              <Badge tone="neutral">{request.purposeCategory}</Badge>
            </div>
            <h1 className="display mt-3 max-w-3xl text-[28px] text-fg sm:text-[34px]">{request.title}</h1>
            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12px] font-medium text-muted">
              <span className="inline-flex items-center gap-2">
                <Avatar name={request.borrowerName} size={22} />
                <span>
                  <span className="font-bold text-fg">{request.borrowerName}</span> · {request.borrowerEmail}
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={13} className="text-faint" />
                Published {dateTime(request.publishedAt || request.createdAt)}
              </span>
              {request.status === 'open' && request.expiresAt ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-sky" aria-hidden="true" />
                  Closes {dateTime(request.expiresAt)} ({timeUntil(request.expiresAt)})
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-2 lg:justify-end">
            <Link to={`/users?q=${encodeURIComponent(request.borrowerEmail)}`} className="btn btn-outline btn-sm">
              <User size={13} />
              Borrower record
            </Link>
            {request.status === 'open' ? (
              <Button variant="danger-soft" size="sm" icon={<ShieldAlert size={14} />} onClick={openTakedown}>
                Take down request
              </Button>
            ) : null}
          </div>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] border border-line bg-[var(--line)] lg:grid-cols-4">
          <Fact label="Requested" value={money(request.amountCents)} detail={`${request.termMonths} months`} />
          <Fact label="Proposals" value={`${offers.length} received`} detail={`${liveOffers} live · ${offers.length - liveOffers} closed`} />
          <Fact label="Documents" value={`${documents.length} attached`} detail="Borrower's proof of income" />
          <Fact
            label="First look"
            value={firstLookLender ? firstLookLender.name : 'Open to all'}
            detail={
              firstLookLender && request.firstLookExpiresAt
                ? request.status !== 'open'
                  ? 'Window ended'
                  : new Date(request.firstLookExpiresAt).getTime() > Date.now()
                    ? `Window ends ${timeUntil(request.firstLookExpiresAt)}`
                    : 'Window ended'
                : 'No lender claimed the first look'
            }
          />
        </div>

        {request.note ? (
          <div className="relative mt-4 flex items-start gap-2.5 rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3">
            <MessageSquareText size={14} className="mt-0.5 shrink-0 text-faint" aria-hidden="true" />
            <div>
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Borrower&apos;s note</p>
              <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-fg">{request.note}</p>
            </div>
          </div>
        ) : null}

        {acceptedOffer ? (
          <div className="relative mt-4 flex flex-col gap-2.5 rounded-[8px] border border-lime/30 bg-lime/[0.07] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lime/30 bg-lime/10 text-[#d2f47f]">
                <CheckCircle2 size={14} />
              </span>
              <div>
                <p className="text-[12.5px] font-extrabold text-fg">
                  Accepted proposal from {acceptedOffer.lender?.name || request.acceptedLenderName || 'a lender'}
                </p>
                <p className="mt-0.5 text-[11.5px] font-medium text-muted">
                  {money(acceptedOffer.amountCents)} at {pct(acceptedOffer.aprBps)} APR · {money(acceptedOffer.monthlyPaymentCents)}/month for {acceptedOffer.termMonths} months
                </p>
              </div>
            </div>
            {request.acceptedAt ? <span className="shrink-0 text-[11px] font-bold text-faint">Accepted {dateTime(request.acceptedAt)}</span> : null}
          </div>
        ) : null}

        {request.status === 'withdrawn' ? (
          <div className="relative mt-4">
            <InlineNote tone="neutral" icon={<Info size={14} />}>
              {adminWithdrawEvent
                ? `This request was removed by Vouch operations. ${adminWithdrawEvent.text}`
                : 'This request was withdrawn before a proposal was accepted.'}
            </InlineNote>
          </div>
        ) : null}

        {request.status === 'expired' ? (
          <div className="relative mt-4">
            <InlineNote tone="amber" icon={<Info size={14} />}>
              This request expired without an accepted proposal. Lenders can no longer submit offers.
            </InlineNote>
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Proposals</h2>
                <p className="mt-1 text-[12px] font-medium text-muted">Every offer submitted on this request, with full pricing.</p>
              </div>
              <Badge tone={offers.length ? 'sky' : 'neutral'}>{offers.length} total</Badge>
            </div>
            {offers.length === 0 ? (
              <EmptyState
                icon={HandCoins}
                compact
                title="No proposals yet"
                description="Verified lenders can submit proposals while this request is open. Offers will show here with pricing and terms."
              />
            ) : (
              <div className="space-y-3 p-4 sm:p-5">
                {offers.map((offer) => {
                  const isAccepted = offer.id === acceptedOfferId;
                  const lender = offer.lender;
                  return (
                    <article
                      key={offer.id}
                      className={cn(
                        'rounded-[8px] border p-3.5 sm:p-4',
                        isAccepted ? 'border-lime/40 bg-lime/[0.045]' : 'border-line bg-[var(--input-bg)]'
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={lender?.name || 'Lender'} accent={lender?.accent} size={34} square />
                          <div className="min-w-0">
                            <Link
                              to={`/lenders?q=${encodeURIComponent(lender?.name || '')}`}
                              className="flex items-center gap-1.5 truncate text-[13px] font-extrabold text-fg hover:underline hover:decoration-lime hover:underline-offset-4"
                            >
                              {lender?.name || 'Lending institution'}
                              {isAccepted ? <Star size={12} className="text-lime" fill="currentColor" aria-label="Accepted proposal" /> : null}
                            </Link>
                            <p className="truncate text-[11px] font-medium text-faint">{lender?.type || 'Registered lender'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {isAccepted ? <Badge tone="lime" dot>Accepted</Badge> : null}
                          <OfferStatusBadge status={offer.status} />
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Offered</p>
                          <p className="num mt-0.5 text-[14px] font-extrabold text-fg">{money(offer.amountCents)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Interest rate</p>
                          <p className="num mt-0.5 text-[14px] font-extrabold text-fg">{pct(offer.rateBps)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">APR</p>
                          <p className="num mt-0.5 text-[14px] font-extrabold text-fg">{pct(offer.aprBps)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Monthly</p>
                          <p className="num mt-0.5 text-[14px] font-extrabold text-fg">{money(offer.monthlyPaymentCents)}</p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[11px] font-medium text-faint">
                        <span>
                          Term <span className="num font-bold text-muted">{offer.termMonths} months</span>
                        </span>
                        <span>
                          Fee <span className="num font-bold text-muted">{pct(offer.feeBps, 1)}</span>
                        </span>
                        <span>
                          Total interest <span className="num font-bold text-muted">{money(offer.totalInterestCents)}</span>
                        </span>
                        <span>
                          Total repayable <span className="num font-bold text-muted">{money(offer.totalCostCents)}</span>
                        </span>
                      </div>

                      {offer.note ? (
                        <p className="mt-3 rounded-[6px] border border-line bg-surface/60 px-3 py-2 text-[12px] font-medium italic leading-relaxed text-muted">
                          “{offer.note}”
                        </p>
                      ) : null}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-faint">
                        <span>Submitted {dateTime(offer.createdAt)}</span>
                        {offer.validUntil ? <span>Valid until {dateTime(offer.validUntil)}</span> : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-line px-4 py-4 sm:px-5">
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Request timeline</h2>
              <p className="mt-1 text-[12px] font-medium text-muted">Every recorded event from publication to now.</p>
            </div>
            {events.length === 0 ? (
              <EmptyState icon={CalendarDays} compact title="No timeline events" description="Events will appear as the request moves through the marketplace." />
            ) : (
              <ol className="p-4 sm:p-5">
                {events.map((event, index) => {
                  const meta = eventMeta(event.type);
                  return (
                    <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">
                      {index < events.length - 1 ? (
                        <span className="absolute left-[13px] top-7 bottom-0 w-px bg-[var(--line)]" aria-hidden="true" />
                      ) : null}
                      <span className={cn('relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border', 'tone-' + meta.tone)}>
                        <meta.icon size={13} strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[12.5px] font-extrabold text-fg">{EVENT_LABEL[event.type] || event.type.replace(/_/g, ' ')}</p>
                          <span className="text-[10.5px] font-bold text-faint">{event.actorName}</span>
                        </div>
                        <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">{event.text}</p>
                        <p className="mt-1 text-[10.5px] font-bold text-faint">
                          {dateTime(event.createdAt)} · {timeAgo(event.createdAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-4">
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Borrower</h2>
              <Badge tone="sky">Borrower</Badge>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3">
                <Avatar name={borrower.name} size={42} />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-extrabold tracking-[-0.02em] text-fg">{borrower.name}</p>
                  <p className="truncate text-[12px] font-medium text-muted">{borrower.email}</p>
                </div>
              </div>

              {profile && profile.onboarded ? (
                <>
                  <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3.5 rounded-[6px] border border-line bg-[var(--input-bg)] p-3.5">
                    <ProfileField label="Location" value={profile.location || '—'} />
                    <ProfileField label="Occupation" value={profile.occupation || '—'} />
                    <ProfileField label="Employment" value={profile.employmentType || '—'} />
                    <div className="col-span-2">
                      <ProfileField label="Employer" value={profile.employer || '—'} />
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="tile p-3">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Monthly income</p>
                      <p className="num mt-1 text-[13px] font-extrabold text-fg">{money(profile.monthlyIncomeCents)}</p>
                    </div>
                    <div className="tile p-3">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Monthly debts</p>
                      <p className="num mt-1 text-[13px] font-extrabold text-fg">{money(profile.monthlyDebtsCents)}</p>
                    </div>
                    <div className="tile p-3">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Debt-to-income</p>
                      <p className="num mt-1 text-[13px] font-extrabold text-fg">{pct(profile.dtiBps, 1)}</p>
                    </div>
                    <div className="tile p-3">
                      <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Monthly headroom</p>
                      <p className="num mt-1 text-[13px] font-extrabold text-fg">{money(profile.monthlyHeadroomCents)}</p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-4">
                  <InlineNote tone="amber" icon={<Info size={14} />}>
                    This borrower has not completed their financial profile yet.
                  </InlineNote>
                </div>
              )}

              <Link to={`/users?q=${encodeURIComponent(borrower.email)}`} className="btn btn-outline btn-sm mt-4 w-full">
                Open borrower record
                <ArrowUpRight size={13} />
              </Link>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-4">
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Supporting documents</h2>
              <Badge tone={documents.length ? 'violet' : 'neutral'}>{documents.length}</Badge>
            </div>
            {documents.length === 0 ? (
              <EmptyState icon={FileCheck2} compact title="No documents attached" description="Documents linked to this request will be listed here." />
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {documents.map((doc) => {
                  const isImage = doc.mimeType.startsWith('image/');
                  return (
                    <li key={doc.id} className="flex items-center gap-3 px-4 py-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border border-line bg-[var(--input-bg)] text-muted">
                        {isImage ? <ImageIcon size={15} /> : <FileText size={15} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-extrabold text-fg">{doc.title}</p>
                        <p className="mt-0.5 truncate text-[10.5px] font-medium text-faint">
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
            <div className="border-t border-line px-4 py-2.5">
              <p className="text-[10.5px] font-medium leading-relaxed text-faint">
                Opening a document is recorded in the audit trail with your operator name.
              </p>
            </div>
          </section>

          <AdminChatView requestId={request.id} />

          {firstLookLender ? (
            <section className="card p-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-amber/25 bg-amber/10 text-[#ffd57e]">
                  <Sparkles size={14} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12.5px] font-extrabold text-fg">First look · {firstLookLender.name}</p>
                  <p className="text-[11px] font-medium text-faint">
                    Claimed {request.firstLookClaimedAt ? dateTime(request.firstLookClaimedAt) : '—'}
                    {request.firstLookExpiresAt
                      ? request.status === 'open' && new Date(request.firstLookExpiresAt).getTime() > Date.now()
                        ? ` · window ${timeUntil(request.firstLookExpiresAt)}`
                        : ' · window ended'
                      : ''}
                  </p>
                </div>
              </div>
            </section>
          ) : null}
        </div>
      </div>

      <Modal
        open={takedownOpen}
        onClose={closeTakedown}
        eyebrow="Moderation action"
        title="Take down this request?"
        description={`${request.ref} · ${request.title}`}
        size="md"
        dismissible={!acting}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeTakedown} disabled={acting}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" loading={acting} icon={<ShieldAlert size={14} />} onClick={submitTakedown}>
              Take down request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-[13px] font-medium leading-relaxed text-muted">
            This immediately marks the request as withdrawn. Every active proposal on it is withdrawn too, so lenders can no longer revise or accept terms.
          </p>
          <InlineNote tone="coral" icon={<AlertTriangle size={14} />}>
            The borrower and each lender with an active proposal will receive a notification. Your reason is written to the request timeline and the audit trail.
          </InlineNote>
          <Field label="Reason for takedown" htmlFor="takedown-reason" hint="Shown to the borrower and recorded permanently.">
            <TextArea
              id="takedown-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={240}
              placeholder="For example: duplicate listing or suspected fraudulent documents"
              disabled={acting}
            />
          </Field>
          <div className="flex justify-end text-[10.5px] font-bold text-faint">{reason.length}/240</div>
          {actionError ? <InlineNote tone="coral">{actionError}</InlineNote> : null}
        </div>
      </Modal>
    </div>
  );
}

