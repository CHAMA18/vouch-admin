import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ScrollText, SearchX, ShieldCheck } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorPanel,
  PageHeader,
  SearchInput,
  TableSkeleton,
  cn,
} from '../components/ui';
import { buildQuery, useDebouncedValue, useResource } from '../lib/api';
import { actionLabel, dateTime, timeAgo } from '../lib/format';
import type { AuditEntry } from '../lib/types';

interface AuditResponse {
  entries: AuditEntry[];
  total: number;
}

type Tone = 'lime' | 'amber' | 'coral' | 'sky' | 'violet' | 'mint' | 'neutral';

function actionTone(action: string): Tone {
  if (action === 'user.suspended' || action === 'request.withdrawn') return 'coral';
  if (action === 'institution.unverified' || action === 'user.signed_out') return 'amber';
  if (action === 'institution.verified' || action === 'user.reactivated' || action === 'admin.created') return 'lime';
  if (action === 'admin.login' || action === 'announcement.sent' || action === 'institution.updated') return 'sky';
  if (action === 'admin.password_changed' || action === 'document.viewed') return 'violet';
  return 'neutral';
}

function TargetChip({ entry }: { entry: AuditEntry }) {
  const { targetType, targetId } = entry;
  if (targetType === 'request' && targetId) {
    return (
      <Link to={`/requests/${targetId}`} className="num chip tone-sky transition hover:brightness-110">
        request #{targetId}
      </Link>
    );
  }
  const label = targetType ? `${targetType}${targetId && targetId !== '0' ? ` #${targetId}` : ''}` : '—';
  return <span className="num chip tone-neutral">{label}</span>;
}

export default function AuditPage() {
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const debouncedSearch = useDebouncedValue(search);
  const path = `/api/admin/audit${buildQuery({ q: debouncedSearch, action, from, to })}`;
  const { data, loading, error, refresh } = useResource<AuditResponse>(path);

  const entries = data?.entries ?? [];
  const total = data?.total ?? 0;
  const hasSearch = Boolean(search.trim() || action.trim() || from || to);

  return (
    <div>
      <PageHeader
        eyebrow="Governance"
        title="Audit trail"
        description="A permanent record of every operator action: sign-ins, account controls, verification decisions, takedowns, and document views."
        actions={
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>
            Refresh
          </Button>
        }
      />

      <div className="mb-4 flex items-start gap-2.5 rounded-[10px] border border-line bg-[var(--input-bg)] px-3.5 py-3">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#8ceeb9]" aria-hidden="true" />
        <p className="text-[12px] font-medium leading-relaxed text-muted">
          Entries are written by the shared Vouch backend and cannot be edited or deleted from this console. Document views record the operator, document owner, and time.
        </p>
      </div>

      {error && !data ? (
        <div className="card">
          <ErrorPanel message={error.message || 'The audit trail could not be loaded.'} onRetry={refresh} />
        </div>
      ) : loading && !data ? (
        <TableSkeleton rows={7} columns={5} />
      ) : (
        <div className={cn('card overflow-hidden transition-opacity duration-200', loading && data ? 'opacity-70' : 'opacity-100')}>
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="eyebrow text-faint">Operator activity</span>
              <Badge tone="neutral">{total.toLocaleString()} total</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search operator, action, summary, target..."
                aria-label="Search audit trail"
                className="w-full sm:w-[280px]"
              />
              <input value={action} onChange={(event) => setAction(event.target.value)} placeholder="Action, e.g. admin.login" aria-label="Filter by action" className="input h-10 w-[180px] text-[11.5px]" />
              <label className="flex items-center gap-1.5 text-[10.5px] font-bold text-muted">
                From <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Filter from date" className="input h-10 text-[11.5px]" />
              </label>
              <label className="flex items-center gap-1.5 text-[10.5px] font-bold text-muted">
                To <input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Filter to date" className="input h-10 text-[11.5px]" />
              </label>
            </div>
          </div>

          {entries.length === 0 ? (
            hasSearch ? (
              <EmptyState
                icon={SearchX}
                title="No activity matches that search"
                description="Try a different operator name, action, or target reference."
                action={
                  <Button variant="outline" size="sm" onClick={() => { setSearch(''); setAction(''); setFrom(''); setTo(''); }}>
                    Clear filters
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ScrollText}
                title="No operator activity yet"
                description="Sign-ins, verification decisions, account actions, and document views will be recorded here automatically."
              />
            )
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[960px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[var(--input-bg)]">
                      <th className="table-th">When</th>
                      <th className="table-th">Operator</th>
                      <th className="table-th">Action</th>
                      <th className="table-th">Summary</th>
                      <th className="table-th">Target</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.id} className="border-b border-line align-top last:border-b-0">
                        <td className="table-td whitespace-nowrap">
                          <p className="text-[12px] font-bold text-fg">{dateTime(entry.createdAt)}</p>
                          <p className="text-[11px] font-medium text-faint">{timeAgo(entry.createdAt)}</p>
                        </td>
                        <td className="table-td">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={entry.adminName || 'Vouch'} size={28} />
                            <div className="min-w-0">
                              <p className="whitespace-nowrap text-[12px] font-bold text-fg">{entry.adminName || 'Vouch'}</p>
                              <p className="max-w-[180px] truncate text-[11px] font-medium text-faint">{entry.adminEmail}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-td">
                          <Badge tone={actionTone(entry.action)} title={entry.action}>
                            {actionLabel(entry.action)}
                          </Badge>
                        </td>
                        <td className="table-td max-w-[420px]">
                          <p className="text-[12.5px] font-medium leading-relaxed text-fg">{entry.summary}</p>
                        </td>
                        <td className="table-td">
                          <TargetChip entry={entry} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[var(--line)] lg:hidden">
                {entries.map((entry) => (
                  <div key={entry.id} className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={actionTone(entry.action)}>{actionLabel(entry.action)}</Badge>
                      <span className="text-[10.5px] font-bold text-faint">{timeAgo(entry.createdAt)}</span>
                    </div>
                    <p className="mt-2.5 text-[12.5px] font-medium leading-relaxed text-fg">{entry.summary}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar name={entry.adminName || 'Vouch'} size={24} />
                        <span className="text-[11px] font-bold text-muted">{entry.adminName}</span>
                        <span className="text-[10.5px] font-medium text-faint">· {dateTime(entry.createdAt)}</span>
                      </div>
                      <TargetChip entry={entry} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3 text-[11px] font-medium text-faint">
                <span>
                  Showing {entries.length} of {total.toLocaleString()} recorded {total === 1 ? 'action' : 'actions'}
                </span>
                {hasSearch ? <span>Filtered by “{search.trim()}”</span> : <span>Newest first · up to 200 entries</span>}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
