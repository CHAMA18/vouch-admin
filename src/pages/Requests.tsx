import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, FileText, RefreshCw, SearchX } from 'lucide-react';
import {
  Avatar,
  Button,
  EmptyState,
  ErrorPanel,
  PageHeader,
  RequestStatusBadge,
  SearchInput,
  TableSkeleton,
  cn,
} from '../components/ui';
import { buildQuery, useDebouncedValue, useResource } from '../lib/api';
import { dateShort, money, pct, timeAgo } from '../lib/format';
import type { AdminRequest, RequestStatus } from '../lib/types';

interface RequestsResponse {
  requests: AdminRequest[];
  query: { q: string; status: string };
}

const FILTERS: { value: '' | RequestStatus; label: string }[] = [
  { value: '', label: 'All requests' },
  { value: 'open', label: 'Open' },
  { value: 'funded', label: 'Funded' },
  { value: 'withdrawn', label: 'Withdrawn' },
  { value: 'expired', label: 'Expired' },
];

export default function RequestsPage() {
  const [status, setStatus] = useState<'' | RequestStatus>('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const path = `/api/admin/requests${buildQuery({ status, q: debouncedSearch })}`;
  const { data, loading, error, refresh } = useResource<RequestsResponse>(path);

  const requests = data?.requests ?? [];
  const hasFilters = Boolean(status || search.trim());

  const clearFilters = () => {
    setStatus('');
    setSearch('');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Request register"
        title="Requests"
        description="Review every borrowing request, inspect borrower proof, and take down listings that break marketplace rules."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
            Refresh
          </Button>
        }
      />

      {error && !data ? (
        <div className="card">
          <ErrorPanel message={error.message || 'Requests could not be loaded.'} onRetry={refresh} />
        </div>
      ) : loading && !data ? (
        <TableSkeleton rows={6} columns={6} />
      ) : (
        <div className={cn('card overflow-hidden transition-opacity duration-200', loading && data ? 'opacity-70' : 'opacity-100')}>
          <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar xl:pb-0" role="group" aria-label="Filter requests by status">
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
              placeholder="Search title, reference, or borrower..."
              aria-label="Search requests"
              className="w-full xl:w-[320px]"
            />
          </div>

          {requests.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="No requests match these filters"
                description="Try a different status, clear your search, or look at every request on the register."
                action={
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={FileText}
                title="No requests yet"
                description="When a borrower publishes a request in the Vouch app, it will appear here immediately — ready for review."
              />
            )
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[920px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[var(--input-bg)]">
                      <th className="table-th">Request</th>
                      <th className="table-th">Borrower</th>
                      <th className="table-th">Amount</th>
                      <th className="table-th">DTI</th>
                      <th className="table-th">Proposals</th>
                      <th className="table-th">Status</th>
                      <th className="table-th">Published</th>
                      <th className="table-th text-right">Open</th>
                    </tr>
                  </thead>
                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.id} className="row-link border-b border-line last:border-b-0">
                        <td className="table-td max-w-[300px]">
                          <Link to={`/requests/${request.id}`} className="group block">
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
                        <td className="table-td">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={request.borrowerName} size={28} />
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-bold text-fg">{request.borrowerName}</p>
                              <p className="truncate text-[11px] font-medium text-faint">{request.borrowerEmail}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-td">
                          <p className="num text-[12.5px] font-extrabold text-fg">{money(request.amountCents)}</p>
                          <p className="text-[11px] font-medium text-faint">{request.termMonths} months</p>
                        </td>
                        <td className="table-td">
                          <p className="num text-[12.5px] font-bold text-fg">
                            {request.borrowerDtiBps == null ? '—' : pct(request.borrowerDtiBps, 1)}
                          </p>
                          <p className="text-[11px] font-medium text-faint">Debt / income</p>
                        </td>
                        <td className="table-td">
                          <p className="num text-[12.5px] font-bold text-fg">
                            {request.liveOffersCount} <span className="font-medium text-faint">live</span>
                          </p>
                          <p className="text-[11px] font-medium text-faint">{request.offersCount} total</p>
                        </td>
                        <td className="table-td">
                          <RequestStatusBadge status={request.status} />
                        </td>
                        <td className="table-td">
                          <p className="text-[12px] font-bold text-fg">{dateShort(request.publishedAt || request.createdAt)}</p>
                          <p className="text-[11px] font-medium text-faint">{timeAgo(request.publishedAt || request.createdAt)}</p>
                        </td>
                        <td className="table-td text-right">
                          <Link
                            to={`/requests/${request.id}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted transition hover:border-lime/50 hover:text-fg"
                            aria-label={`Open request ${request.ref}`}
                          >
                            <ChevronRight size={14} />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[var(--line)] md:hidden">
                {requests.map((request) => (
                  <Link key={request.id} to={`/requests/${request.id}`} className="row-link block p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="num text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-faint">{request.ref}</p>
                        <p className="mt-1 text-[14px] font-extrabold leading-snug tracking-[-0.02em] text-fg">{request.title}</p>
                      </div>
                      <RequestStatusBadge status={request.status} />
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-muted">
                      <Avatar name={request.borrowerName} size={24} />
                      <span className="truncate">{request.borrowerName}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-[6px] border border-line bg-[var(--input-bg)] p-2.5 sm:grid-cols-4">
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Amount</p>
                        <p className="num mt-1 text-[12px] font-extrabold text-fg">{money(request.amountCents)}</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Term</p>
                        <p className="num mt-1 text-[12px] font-extrabold text-fg">{request.termMonths} mo</p>
                      </div>
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">DTI</p>
                        <p className="num mt-1 text-[12px] font-extrabold text-fg">
                          {request.borrowerDtiBps == null ? '—' : pct(request.borrowerDtiBps, 1)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-faint">Proposals</p>
                        <p className="num mt-1 text-[12px] font-extrabold text-fg">
                          {request.liveOffersCount}/{request.offersCount}
                        </p>
                      </div>
                    </div>
                    <p className="mt-2.5 text-[11px] font-medium text-faint">
                      Published {timeAgo(request.publishedAt || request.createdAt)} · {request.purposeCategory}
                    </p>
                  </Link>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[11px] font-medium text-faint">
                <span>
                  Showing {requests.length} {requests.length === 1 ? 'request' : 'requests'} · newest first
                </span>
                {loading ? <span>Refreshing...</span> : <span>Up to 250 records per view</span>}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
