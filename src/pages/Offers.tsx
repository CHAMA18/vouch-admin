import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, HandCoins, RefreshCw, SearchX } from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  ErrorPanel,
  OfferStatusBadge,
  PageHeader,
  SearchInput,
  TableSkeleton,
  cn,
} from '../components/ui';
import { buildQuery, useDebouncedValue, useResource } from '../lib/api';
import { OFFER_STATUS_LABEL, money, pct, timeAgo } from '../lib/format';
import type { AdminOffer, OfferStatus } from '../lib/types';

interface OffersResponse {
  offers: AdminOffer[];
  query: { q: string; status: string };
}

const FILTERS: { value: '' | OfferStatus; label: string }[] = [
  { value: '', label: 'All proposals' },
  { value: 'active', label: 'Active' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'declined', label: 'Declined' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'expired', label: 'Expired' },
];

export default function OffersPage() {
  const [status, setStatus] = useState<'' | OfferStatus>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const path = `/api/admin/offers${buildQuery({ status, q: debouncedSearch })}`;
  const { data, loading, error, refresh } = useResource<OffersResponse>(path);

  const offers = data?.offers ?? [];
  const hasFilters = Boolean(status || search.trim());

  const clearFilters = () => {
    setStatus('');
    setSearch('');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Proposal register"
        title="Proposals"
        description="Every written offer submitted by a lending institution, with pricing, terms, and current status."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
            Refresh
          </Button>
        }
      />

      {error && !data ? (
        <div className="card">
          <ErrorPanel message={error.message || 'Proposals could not be loaded.'} onRetry={refresh} />
        </div>
      ) : loading && !data ? (
        <TableSkeleton rows={6} columns={7} />
      ) : (
        <div className={cn('card overflow-hidden transition-opacity duration-200', loading && data ? 'opacity-70' : 'opacity-100')}>
          <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar xl:pb-0" role="group" aria-label="Filter proposals by status">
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
              placeholder="Search lender, request, or reference..."
              aria-label="Search proposals"
              className="w-full xl:w-[320px]"
            />
          </div>

          {offers.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="No proposals match these filters"
                description="Try a different status, clear your search, or view every proposal submitted on Vouch."
                action={
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={HandCoins}
                title="No proposals yet"
                description="When a verified lender submits an offer on an open request, it will appear here with its full pricing."
              />
            )
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[980px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[var(--input-bg)]">
                      <th className="table-th">Lender</th>
                      <th className="table-th">Request</th>
                      <th className="table-th">Offered</th>
                      <th className="table-th">Rate / APR</th>
                      <th className="table-th">Term</th>
                      <th className="table-th">Monthly</th>
                      <th className="table-th">Status</th>
                      <th className="table-th text-right">Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {offers.map((offer) => {
                      const lender = offer.lender;
                      const request = offer.request;
                      return (
                        <tr key={offer.id} className="row-link border-b border-line last:border-b-0">
                          <td className="table-td max-w-[210px]">
                            <div className="flex items-center gap-2.5">
                              <Avatar name={lender?.name || 'Lender'} accent={lender?.accent} size={30} square />
                              <div className="min-w-0">
                                <Link
                                  to={`/lenders?q=${encodeURIComponent(lender?.name || '')}`}
                                  className="block truncate text-[12.5px] font-extrabold text-fg hover:underline hover:decoration-lime hover:underline-offset-4"
                                >
                                  {lender?.name || 'Institution'}
                                </Link>
                                <p className="truncate text-[11px] font-medium text-faint">{lender?.type || 'Lender'}</p>
                              </div>
                            </div>
                          </td>
                          <td className="table-td max-w-[260px]">
                            <Link to={`/requests/${offer.requestId}`} className="group block min-w-0">
                              <span className="block truncate text-[12.5px] font-bold text-fg group-hover:underline group-hover:decoration-lime group-hover:underline-offset-4">
                                {request?.title || `Request #${offer.requestId}`}
                              </span>
                              <span className="num mt-0.5 block text-[11px] font-bold text-faint">{request?.ref || ''}</span>
                            </Link>
                          </td>
                          <td className="table-td">
                            <p className="num text-[12.5px] font-extrabold text-fg">{money(offer.amountCents)}</p>
                            {request?.amountCents ? (
                              <p className="num text-[11px] font-medium text-faint">of {money(request.amountCents)} asked</p>
                            ) : null}
                          </td>
                          <td className="table-td">
                            <p className="num text-[12.5px] font-bold text-fg">{pct(offer.rateBps)}</p>
                            <p className="num text-[11px] font-medium text-faint">{pct(offer.aprBps)} APR</p>
                          </td>
                          <td className="table-td">
                            <p className="num text-[12px] font-bold text-fg">{offer.termMonths} months</p>
                            <p className="num text-[11px] font-medium text-faint">{pct(offer.feeBps, 1)} fee</p>
                          </td>
                          <td className="table-td">
                            <p className="num text-[12.5px] font-extrabold text-fg">{money(offer.monthlyPaymentCents)}</p>
                            <p className="text-[11px] font-medium text-faint">per month</p>
                          </td>
                          <td className="table-td">
                            <OfferStatusBadge status={offer.status} />
                          </td>
                          <td className="table-td text-right">
                            <p className="text-[12px] font-bold text-fg">{timeAgo(offer.createdAt)}</p>
                            {offer.validUntil ? <p className="text-[11px] font-medium text-faint">Valid until {new Date(offer.validUntil).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p> : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[var(--line)] lg:hidden">
                {offers.map((offer) => {
                  const lender = offer.lender;
                  const request = offer.request;
                  return (
                    <div key={offer.id} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Avatar name={lender?.name || 'Lender'} accent={lender?.accent} size={32} square />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-extrabold text-fg">{lender?.name || 'Institution'}</p>
                            <p className="truncate text-[11px] font-medium text-faint">{lender?.type}</p>
                          </div>
                        </div>
                        <OfferStatusBadge status={offer.status} />
                      </div>

                      <Link to={`/requests/${offer.requestId}`} className="mt-3 block rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
                        <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint">Proposal for</p>
                        <p className="mt-1 truncate text-[12.5px] font-bold text-fg">{request?.title || `Request #${offer.requestId}`}</p>
                        <p className="num mt-0.5 text-[11px] font-bold text-faint">{request?.ref}</p>
                      </Link>

                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Offered</p>
                          <p className="num mt-0.5 text-[12.5px] font-extrabold text-fg">{money(offer.amountCents)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">APR</p>
                          <p className="num mt-0.5 text-[12.5px] font-extrabold text-fg">{pct(offer.aprBps)}</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Term</p>
                          <p className="num mt-0.5 text-[12.5px] font-extrabold text-fg">{offer.termMonths} mo</p>
                        </div>
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Monthly</p>
                          <p className="num mt-0.5 text-[12.5px] font-extrabold text-fg">{money(offer.monthlyPaymentCents)}</p>
                        </div>
                      </div>
                      <p className="mt-2.5 text-[11px] font-medium text-faint">
                        {OFFER_STATUS_LABEL[offer.status]} · submitted {timeAgo(offer.createdAt)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[11px] font-medium text-faint">
                <span>
                  Showing {offers.length} {offers.length === 1 ? 'proposal' : 'proposals'} · newest first
                </span>
                <span className="inline-flex items-center gap-1">
                  Up to 250 records
                  <ChevronRight size={11} />
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
