import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Activity,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  FileText,
  HandCoins,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminOpsPanel } from '../components/SystemOps';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorPanel,
  InlineNote,
  RequestStatusBadge,
  Skeleton,
  ViewAllLink,
  cn,
} from '../components/ui';
import { MarketChart, Meter, MiniSparkline } from '../components/Charts';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useResource } from '../lib/api';
import {
  compactMoney,
  dateLong,
  eventMeta,
  formatBytes,
  greeting,
  money,
  pct,
  sharePct,
  timeAgo,
} from '../lib/format';
import type { AdminEvent, AdminOverview } from '../lib/types';

const REFRESH_MS = 30_000;

interface ActivationGrowth {
  funnel: {
    key: string; label: string; count: number;
    conversionFromPreviousBps: number | null; conversionFromSignupBps: number;
  }[];
}

function OverviewSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading overview">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-3">
          <Skeleton className="h-2.5 w-36" />
          <Skeleton className="h-9 w-72" />
          <Skeleton className="h-3 w-64" />
        </div>
        <Skeleton className="h-9 w-28 rounded-full" />
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="card p-5">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-8 w-8 rounded-[8px]" />
            </div>
            <Skeleton className="mt-5 h-9 w-32" />
            <Skeleton className="mt-3 h-3 w-4/5" />
            <Skeleton className="mt-5 h-8 w-full" />
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="mt-6 h-[220px] w-full" />
        </div>
        <div className="card space-y-5 p-5">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
          <Skeleton className="h-8 w-full" />
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-5 h-40 w-full" />
        </div>
        <div className="card p-5">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-5 h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  suffix,
  detail,
  icon,
  color,
  spark,
  delay = 0,
}: {
  label: string;
  value: string;
  suffix?: string;
  detail: ReactNode;
  icon: ReactNode;
  color: string;
  spark?: number[];
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className="card group relative overflow-hidden p-4 sm:p-5"
    >
      <div
        className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full opacity-[0.13] blur-2xl transition-opacity duration-500 group-hover:opacity-25"
        style={{ background: color }}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-faint">{label}</p>
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border"
          style={{ color, borderColor: `${color}33`, background: `${color}14` }}
        >
          {icon}
        </span>
      </div>
      <div className="relative mt-3.5 flex items-baseline gap-1.5">
        <p className="num display text-[32px] leading-none text-fg sm:text-[36px]">{value}</p>
        {suffix ? <span className="num text-[15px] font-bold text-faint">{suffix}</span> : null}
      </div>
      <p className="relative mt-2.5 text-[11.5px] font-medium leading-snug text-muted">{detail}</p>
      {spark ? (
        <div className="relative -mb-1 mt-3 opacity-90">
          <MiniSparkline values={spark} color={color} />
        </div>
      ) : (
        <div className="relative mt-3 flex h-10 items-center">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-faint">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden="true" />
            Live from the shared backend
          </span>
        </div>
      )}
    </motion.div>
  );
}

function MiniCell({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <div className="flex items-center gap-1.5 text-faint">
        <span className="shrink-0">{icon}</span>
        <span className="text-[9.5px] font-extrabold uppercase tracking-[0.13em]">{label}</span>
      </div>
      <p className="num mt-1.5 text-[19px] font-extrabold tracking-[-0.03em] text-fg">{value}</p>
    </div>
  );
}

function EventRow({ event }: { event: AdminEvent & { requestId: number; requestRef: string } }) {
  const meta = eventMeta(event.type);
  return (
    <li className="relative flex gap-3 pb-4 pl-1 last:pb-0">
      <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border', 'tone-' + meta.tone)}>
        <meta.icon size={13} strokeWidth={2.2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold leading-snug text-fg">{event.text}</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-bold text-faint">
          <Link to={`/requests/${event.requestId}`} className="prose-link">
            {event.requestRef}
          </Link>
          <span aria-hidden="true">·</span>
          <span>{timeAgo(event.createdAt)}</span>
        </div>
      </div>
    </li>
  );
}

export default function OverviewPage() {
  const { admin } = useAdminAuth();
  const { data, loading, error, refresh } = useResource<AdminOverview>('/api/admin/overview');
  const { data: growth } = useResource<ActivationGrowth>('/api/admin/growth');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  useEffect(() => {
    if (data) setUpdatedAt(new Date());
  }, [data]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refresh]);

  if (loading && !data) return <OverviewSkeleton />;
  if (error && !data) {
    return (
      <div className="card">
        <ErrorPanel message={error.message || 'The overview could not be loaded.'} onRetry={refresh} />
      </div>
    );
  }
  if (!data) return null;

  const { stats, trends, recentRequests, recentEvents, topLenders } = data;
  const firstName = (admin?.name || 'Operator').split(' ')[0];
  const requestSpark = trends.map((point) => point.requests);
  const offerSpark = trends.map((point) => point.offers);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="eyebrow mb-2 text-faint">
            Overview · {dateLong(new Date().toISOString())}
          </p>
          <h1 className="display text-[32px] text-fg sm:text-[40px]">
            {greeting()}, {firstName}.
          </h1>
          <p className="mt-2 max-w-xl text-[13px] font-medium leading-relaxed text-muted">
            Here is what is moving across the Vouch marketplace right now.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-[34px] items-center gap-2 rounded-full border border-line px-3 text-[11px] font-bold text-muted">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
            Live data
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={refresh}
            loading={loading}
            icon={<RefreshCw size={13} />}
            title={updatedAt ? `Last updated ${updatedAt.toLocaleTimeString()}` : undefined}
          >
            Refresh
          </Button>
        </div>
      </div>

      {error ? (
        <InlineNote tone="coral">
          The latest refresh failed: {error.message}. Showing the most recent data we have.
        </InlineNote>
      ) : null}

      <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4" aria-label="Key marketplace metrics">
        <StatCard
          label="Funded volume"
          value={compactMoney(stats.fundedVolumeCents)}
          detail={`${stats.fundedRequests} funded ${stats.fundedRequests === 1 ? 'request' : 'requests'} · ${stats.acceptedOffers} accepted ${stats.acceptedOffers === 1 ? 'proposal' : 'proposals'}`}
          icon={<Wallet size={15} strokeWidth={2.1} />}
          color="#C8F169"
          spark={offerSpark}
          delay={0}
        />
        <StatCard
          label="Open requests"
          value={stats.openRequests.toLocaleString()}
          detail={`${stats.totalRequests.toLocaleString()} total · ${stats.requestsLast7d} new in the last 7 days`}
          icon={<FileText size={15} strokeWidth={2.1} />}
          color="#8FC7FF"
          spark={requestSpark}
          delay={0.05}
        />
        <StatCard
          label="Active proposals"
          value={stats.activeOffers.toLocaleString()}
          detail={`${stats.totalOffers.toLocaleString()} submitted · ${stats.offersLast7d} in the last 7 days`}
          icon={<HandCoins size={15} strokeWidth={2.1} />}
          color="#B79CFF"
          spark={offerSpark}
          delay={0.1}
        />
        <StatCard
          label="Verified lenders"
          value={stats.verifiedInstitutions.toLocaleString()}
          suffix={`/ ${stats.institutions.toLocaleString()}`}
          detail={
            stats.unverifiedInstitutions > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber" aria-hidden="true" />
                {stats.unverifiedInstitutions} {stats.unverifiedInstitutions === 1 ? 'institution is' : 'institutions are'} awaiting review
              </span>
            ) : stats.institutions > 0 ? (
              'Every lending institution is verified'
            ) : (
              'No lending institutions registered yet'
            )
          }
          icon={<ShieldCheck size={15} strokeWidth={2.1} />}
          color="#FFC857"
          delay={0.15}
        />
      </section>

      <div className="mt-4">
        <AdminOpsPanel />
      </div>

      <section className="card-flat grid grid-cols-2 gap-px overflow-hidden bg-[var(--line)] sm:grid-cols-3 xl:grid-cols-6" aria-label="Marketplace at a glance">
        <MiniCell label="Borrowers" value={stats.borrowers.toLocaleString()} icon={<Users size={12} />} />
        <MiniCell label="Lenders" value={stats.lenders.toLocaleString()} icon={<Building2 size={12} />} />
        <MiniCell label="Operator seats" value={stats.admins.toLocaleString()} icon={<ShieldCheck size={12} />} />
        <MiniCell label="Suspended users" value={stats.suspendedUsers.toLocaleString()} icon={<CheckCircle2 size={12} />} />
        <MiniCell label="First looks claimed" value={stats.firstLookClaimed.toLocaleString()} icon={<Sparkles size={12} />} />
        <MiniCell label="Documents in vault" value={`${stats.documents.toLocaleString()} · ${formatBytes(stats.documentBytes)}`} icon={<FileCheck2 size={12} />} />
      </section>

      <section className="card p-4 sm:p-5" aria-label="Activation funnel">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Activation funnel</h2>
            <p className="mt-1 text-[12px] font-medium text-muted">Where borrowers move forward, from sign-up to a closed deal, and where they drop off.</p>
          </div>
          <ViewAllLink to="/growth">Growth funnel</ViewAllLink>
        </div>
        {!growth ? (
          <div className="mt-4 grid gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, index) => <Skeleton key={index} className="h-[74px] w-full" />)}
          </div>
        ) : (
          <ol className="mt-4 grid gap-2.5 sm:grid-cols-4 xl:grid-cols-7">
            {growth.funnel.map((step, index) => (
              <li key={step.key} className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">{step.label}</p>
                <p className="num mt-1 text-[21px] font-extrabold tracking-[-0.03em] text-fg">{step.count.toLocaleString()}</p>
                <p className="mt-0.5 text-[10.5px] font-bold text-muted">
                  {index === 0
                    ? 'Starting point'
                    : `${step.conversionFromPreviousBps == null ? '—' : pct(step.conversionFromPreviousBps, 0)} of previous step`}
                </p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Marketplace activity</h2>
              <p className="mt-1 text-[12px] font-medium text-muted">Requests, proposals, and new users across the last 14 days.</p>
            </div>
            <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[10.5px] font-bold text-faint sm:inline-flex">
              <Clock3 size={11} />
              Updated {updatedAt ? timeAgo(updatedAt.toISOString()) : 'just now'}
            </span>
          </div>
          <div className="mt-5">
            <MarketChart trends={trends} />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4">
            <div className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Requests · 7d</p>
              <p className="num mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-fg">{stats.requestsLast7d}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Proposals · 7d</p>
              <p className="num mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-fg">{stats.offersLast7d}</p>
            </div>
            <div className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">New users · 7d</p>
              <p className="num mt-1 text-[20px] font-extrabold tracking-[-0.03em] text-fg">{stats.usersLast7d}</p>
            </div>
          </div>
        </div>

        <div className="card flex flex-col p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Marketplace health</h2>
              <p className="mt-1 text-[12px] font-medium text-muted">Conversion and trust signals at a glance.</p>
            </div>
            <Badge tone="neutral">Live</Badge>
          </div>
          <div className="mt-5 flex-1 space-y-[18px]">
            <Meter
              label="Proposal acceptance"
              value={sharePct(stats.acceptedOffers, stats.totalOffers)}
              detail={`${stats.acceptedOffers} accepted of ${stats.totalOffers} proposals`}
              color="#C8F169"
            />
            <Meter
              label="Request funding rate"
              value={sharePct(stats.fundedRequests, stats.totalRequests)}
              detail={`${stats.fundedRequests} funded of ${stats.totalRequests} requests`}
              color="#8FC7FF"
            />
            <Meter
              label="First-look claim rate"
              value={sharePct(stats.firstLookClaimed, stats.totalRequests)}
              detail={`${stats.firstLookClaimed} of ${stats.totalRequests} requests opened with a first look`}
              color="#FFC857"
            />
            <Meter
              label="Institution verification"
              value={sharePct(stats.verifiedInstitutions, stats.institutions)}
              detail={`${stats.verifiedInstitutions} of ${stats.institutions} institutions verified`}
              color="#B79CFF"
            />
          </div>
          <div className="mt-5 flex items-start gap-2.5 rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
            <Sparkles size={13} className="mt-0.5 shrink-0 text-lime" aria-hidden="true" />
            <p className="text-[11px] font-medium leading-relaxed text-muted">
              {stats.totalRequests === 0
                ? 'Metrics will populate as soon as the first request is published in the Vouch app.'
                : `Funded requests carry ${compactMoney(stats.fundedVolumeCents)} in accepted principal. All amounts in ZMW.`}
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-start justify-between gap-3 px-4 pb-4 pt-4 sm:px-5 sm:pt-5">
            <div>
              <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Recent requests</h2>
              <p className="mt-1 text-[12px] font-medium text-muted">The newest borrowing requests across the marketplace.</p>
            </div>
            <ViewAllLink to="/requests">All requests</ViewAllLink>
          </div>
          {recentRequests.length === 0 ? (
            <EmptyState
              icon={FileText}
              compact
              title="No requests yet"
              description="When borrowers publish a request in the Vouch app, it will appear here immediately."
            />
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[640px] border-collapse text-left">
                  <thead>
                    <tr className="border-y border-line bg-[var(--input-bg)]">
                      <th className="table-th">Request</th>
                      <th className="table-th">Borrower</th>
                      <th className="table-th">Amount</th>
                      <th className="table-th">DTI</th>
                      <th className="table-th">Proposals</th>
                      <th className="table-th">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentRequests.map((request) => (
                      <tr key={request.id} className="row-link border-b border-line last:border-b-0">
                        <td className="table-td max-w-[250px]">
                          <Link to={`/requests/${request.id}`} className="group block min-w-0">
                            <span className="block truncate text-[13px] font-extrabold tracking-[-0.01em] text-fg group-hover:underline group-hover:decoration-lime group-hover:underline-offset-4">
                              {request.title}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-[11px] font-bold text-faint">
                              <span className="num">{request.ref}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{request.purposeCategory}</span>
                            </span>
                          </Link>
                        </td>
                        <td className="table-td max-w-[170px]">
                          <p className="truncate text-[12.5px] font-bold text-fg">{request.borrowerName}</p>
                          <p className="truncate text-[11px] font-medium text-faint">{request.borrowerEmail}</p>
                        </td>
                        <td className="table-td whitespace-nowrap">
                          <p className="num text-[12.5px] font-extrabold text-fg">{money(request.amountCents)}</p>
                          <p className="text-[11px] font-medium text-faint">
                            {request.termMonths} months · {timeAgo(request.updatedAt)}
                          </p>
                        </td>
                        <td className="table-td whitespace-nowrap">
                          <p className="num text-[12.5px] font-bold text-fg">
                            {request.borrowerDtiBps == null ? '—' : pct(request.borrowerDtiBps, 1)}
                          </p>
                          <p className="text-[11px] font-medium text-faint">Debt / income</p>
                        </td>
                        <td className="table-td whitespace-nowrap">
                          <span className="num text-[12.5px] font-bold text-fg">{request.liveOffersCount}</span>
                          <span className="text-[11.5px] font-medium text-faint"> live / {request.offersCount}</span>
                        </td>
                        <td className="table-td">
                          <RequestStatusBadge status={request.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[var(--line)] border-t border-line md:hidden">
                {recentRequests.map((request) => (
                  <Link key={request.id} to={`/requests/${request.id}`} className="row-link block px-4 py-3.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-extrabold tracking-[-0.01em] text-fg">{request.title}</p>
                        <p className="num mt-0.5 truncate text-[10.5px] font-bold text-faint">
                          {request.ref} · {request.purposeCategory}
                        </p>
                      </div>
                      <RequestStatusBadge status={request.status} />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 text-[11.5px] font-medium text-muted">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <Avatar name={request.borrowerName} size={20} />
                        <span className="truncate">{request.borrowerName}</span>
                      </span>
                      <span className="num shrink-0 font-extrabold text-fg">{money(request.amountCents)}</span>
                    </div>
                    <p className="mt-1.5 text-[10.5px] font-medium text-faint">
                      {request.liveOffersCount} live / {request.offersCount} proposals · {request.termMonths} months · DTI {request.borrowerDtiBps == null ? '—' : pct(request.borrowerDtiBps, 1)} · updated {timeAgo(request.updatedAt)}
                    </p>
                  </Link>
                ))}
              </div>
            </>
          )}
          {recentRequests.length > 0 ? (
            <div className="flex items-center justify-between border-t border-line px-4 py-3 sm:px-5">
              <p className="text-[11px] font-medium text-faint">Showing the 6 most recent requests</p>
              <Link to="/requests" className="inline-flex items-center gap-1 text-[11.5px] font-extrabold text-muted transition hover:text-fg">
                Open request register
                <ChevronRight size={12} />
              </Link>
            </div>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <div>
                <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Top lenders</h2>
                <p className="mt-1 text-[12px] font-medium text-muted">Ranked by accepted principal.</p>
              </div>
              <ViewAllLink to="/lenders">All lenders</ViewAllLink>
            </div>
            {topLenders.length === 0 ? (
              <EmptyState
                icon={Landmark}
                compact
                title="No lender activity yet"
                description="Institutions will rank here once proposals are accepted."
              />
            ) : (
              <ul className="px-2 pb-2">
                {topLenders.map((lender, index) => (
                  <li key={lender.id}>
                    <Link
                      to={`/lenders?q=${encodeURIComponent(lender.name)}`}
                      className="row-link flex items-center gap-3 rounded-[6px] px-2.5 py-2.5"
                    >
                      <span className="num w-4 shrink-0 text-center text-[10px] font-extrabold text-faint">{index + 1}</span>
                      <Avatar name={lender.initials || lender.name} accent={lender.accent} size={32} square />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[12.5px] font-extrabold text-fg">
                          {lender.name}
                          {lender.verified ? <ShieldCheck size={12} className="shrink-0 text-lime" aria-label="Verified" /> : null}
                        </p>
                        <p className="truncate text-[11px] font-medium text-faint">
                          {lender.type} · {lender.acceptedCount}/{lender.offersCount} accepted
                        </p>
                      </div>
                      <span className="num shrink-0 text-right text-[12px] font-extrabold text-fg">{compactMoney(lender.fundedVolumeCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-5">
              <div>
                <h2 className="text-[15px] font-extrabold tracking-[-0.03em] text-fg">Recent activity</h2>
                <p className="mt-1 text-[12px] font-medium text-muted">The latest events from the marketplace.</p>
              </div>
              <ViewAllLink to="/audit">Audit trail</ViewAllLink>
            </div>
            {recentEvents.length === 0 ? (
              <EmptyState
                icon={Activity}
                compact
                title="Quiet for now"
                description="Request events will show up here as borrowers and lenders take action."
              />
            ) : (
              <ul className="px-4 pb-4 pt-2 sm:px-5">
                {recentEvents.slice(0, 7).map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-dashed border-line px-4 py-3 text-[11.5px] font-medium text-muted">
        <span className="inline-flex items-center gap-2">
          <UserPlus size={13} className="text-faint" />
          {stats.usersLast7d} new {stats.usersLast7d === 1 ? 'user' : 'users'} joined in the last 7 days · {stats.admins} operator {stats.admins === 1 ? 'seat' : 'seats'} active
        </span>
        <span className="inline-flex items-center gap-1.5 text-faint">
          <Clock3 size={12} />
          Auto-refreshes every 30 seconds
        </span>
      </div>
    </div>
  );
}

