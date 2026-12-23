import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, BarChart3, CheckCircle2, Clock, Inbox, LifeBuoy, MessageSquare, RefreshCw, Star, Timer,
} from 'lucide-react';
import { Avatar, Badge, Button, CardSkeleton, ErrorPanel, PageHeader, cn } from '../components/ui';
import { buildQuery, useResource } from '../lib/api';
import { dateTime, timeAgo } from '../lib/format';
import type { SupportReportData } from '../lib/types';

const RANGE_OPTIONS = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
  { days: 365, label: 'Last 12 months' },
];

function formatDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—';
  const total = Math.max(0, Math.round(seconds));
  if (total < 60) return `${total}s`;
  if (total < 3600) {
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
  }
  if (total < 86400) {
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  return hours ? `${days}d ${hours}h` : `${days}d`;
}

function formatDay(date: string): string {
  try {
    return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  } catch {
    return date;
  }
}

function bucketDaily(daily: SupportReportData['daily'], days: number) {
  const bucketSize = days <= 30 ? 1 : days <= 90 ? 3 : 14;
  if (bucketSize === 1) return { buckets: daily, bucketSize };
  const buckets: SupportReportData['daily'] = [];
  for (let i = 0; i < daily.length; i += bucketSize) {
    const slice = daily.slice(i, i + bucketSize);
    buckets.push({
      date: slice[0].date,
      conversations: slice.reduce((sum, item) => sum + item.conversations, 0),
      messages: slice.reduce((sum, item) => sum + item.messages, 0),
    });
  }
  return { buckets, bucketSize };
}

function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={size}
          className={star <= Math.round(value) ? 'fill-lime text-lime' : 'text-faint'}
        />
      ))}
    </span>
  );
}

export default function SupportReportPage() {
  const [days, setDays] = useState(30);
  const path = `/api/admin/support-chat/report${buildQuery({ days })}`;
  const { data, loading, error, refresh } = useResource<SupportReportData>(path);

  const chart = useMemo(() => {
    if (!data) return { buckets: [], bucketSize: 1, max: 1 };
    const { buckets, bucketSize } = bucketDaily(data.daily, data.range.days);
    const max = Math.max(1, ...buckets.map((item) => Math.max(item.conversations, item.messages)));
    return { buckets, bucketSize, max };
  }, [data]);

  const labelEvery = Math.max(1, Math.ceil(chart.buckets.length / 6));
  const maxTopic = data ? Math.max(1, ...data.topics.map((item) => item.count)) : 1;

  return (
    <div>
      <PageHeader
        eyebrow="Support analytics"
        title="Support report"
        description="How borrowers and lenders use support chat: conversation volume, response times, ratings, common topics and team performance."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="support-report-range" className="sr-only">Report period</label>
            <select
              id="support-report-range"
              className="input h-9 w-auto py-1.5 text-[12px] font-bold"
              value={days}
              onChange={(event) => setDays(Number(event.target.value))}
            >
              {RANGE_OPTIONS.map((option) => (
                <option key={option.days} value={option.days}>{option.label}</option>
              ))}
            </select>
            <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>
            <Link to="/support" className="btn btn-outline btn-sm">
              <ArrowLeft size={14} /> Support inbox
            </Link>
          </div>
        }
      />

      {loading && !data ? (
        <div className="space-y-4">
          <CardSkeleton count={3} />
          <CardSkeleton count={3} />
        </div>
      ) : error && !data ? (
        <ErrorPanel message={error.message} onRetry={refresh} />
      ) : data ? (
        <div className="space-y-4">
          {data.volume.total === 0 && data.staff.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-[10px] border border-line bg-surface px-4 py-3.5 text-[12.5px] font-medium text-muted">
              <LifeBuoy size={16} className="mt-0.5 shrink-0" />
              No support conversations in this period yet. Pick a longer period or check back after the first chats arrive.
            </div>
          ) : null}

          {/* Headline metrics */}
          <section className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-5" aria-label="Support headline metrics">
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Conversations</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--hover)] text-muted"><Inbox size={14} /></span>
              </div>
              <p className="num mt-2 text-[28px] font-extrabold leading-none tracking-[-0.04em] text-fg">{data.volume.total}</p>
              <p className="mt-2 text-[11px] font-semibold text-muted">
                {data.volume.borrowers} borrower · {data.volume.lenders} lender
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-faint">
                {data.volume.uniqueUsers} {data.volume.uniqueUsers === 1 ? 'person' : 'people'} · {data.volume.highPriority} high priority
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Messages</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--hover)] text-muted"><MessageSquare size={14} /></span>
              </div>
              <p className="num mt-2 text-[28px] font-extrabold leading-none tracking-[-0.04em] text-fg">{data.volume.publicMessages}</p>
              <p className="mt-2 text-[11px] font-semibold text-muted">
                {data.volume.internalNotes} internal {data.volume.internalNotes === 1 ? 'note' : 'notes'}
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-faint">
                {data.volume.avgMessagesPerConversation} messages per conversation
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Avg first response</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--hover)] text-muted"><Timer size={14} /></span>
              </div>
              <p className="num mt-2 text-[28px] font-extrabold leading-none tracking-[-0.04em] text-fg">
                {formatDuration(data.response.firstResponse.averageSeconds)}
              </p>
              <p className="mt-2 text-[11px] font-semibold text-muted">
                Median {formatDuration(data.response.firstResponse.medianSeconds)}
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-faint">
                {data.response.firstResponse.waiting} waiting for a first reply
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Average rating</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--hover)] text-muted"><Star size={14} /></span>
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <p className="num text-[28px] font-extrabold leading-none tracking-[-0.04em] text-fg">
                  {data.ratings.count > 0 ? data.ratings.average.toFixed(1) : '—'}
                </p>
                <span className="text-[12px] font-bold text-faint">/ 5</span>
              </div>
              <div className="mt-2">
                {data.ratings.count > 0 ? <Stars value={data.ratings.average} /> : <p className="text-[11px] font-semibold text-muted">No ratings yet</p>}
              </div>
              <p className="mt-1 text-[10.5px] font-medium text-faint">
                {data.ratings.count} {data.ratings.count === 1 ? 'rating' : 'ratings'} · {data.ratings.positivePct}% gave 4 or 5 stars
              </p>
            </div>

            <div className="card p-4">
              <div className="flex items-center justify-between">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">Resolved or closed</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-[6px] bg-[var(--hover)] text-muted"><CheckCircle2 size={14} /></span>
              </div>
              <p className="num mt-2 text-[28px] font-extrabold leading-none tracking-[-0.04em] text-fg">{data.volume.resolutionPct}%</p>
              <p className="mt-2 text-[11px] font-semibold text-muted">
                {data.volume.resolved} resolved · {data.volume.closed} closed
              </p>
              <p className="mt-0.5 text-[10.5px] font-medium text-faint">
                {data.volume.open} open · {data.volume.awaitingUser} awaiting user
              </p>
            </div>
          </section>

          {/* Volume chart + response times */}
          <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
            <div className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em] text-fg">
                    <BarChart3 size={15} className="text-lime" /> Conversation volume
                  </h2>
                  <p className="mt-0.5 text-[11.5px] font-medium text-muted">
                    {chart.bucketSize === 1 ? 'Chats and messages per day.' : `Chats and messages per ${chart.bucketSize} days.`}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[10.5px] font-bold text-muted">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[2px] bg-lime" /> Chats</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-[2px] bg-fg/20" /> Messages</span>
                </div>
              </div>
              <div className="mt-5 flex h-[180px] items-end gap-[3px] sm:gap-1.5" role="img" aria-label="Support conversation volume chart">
                {chart.buckets.map((item) => (
                  <div
                    key={item.date}
                    className="group flex h-full min-w-0 flex-1 items-end justify-center gap-[2px]"
                    title={`${formatDay(item.date)}: ${item.conversations} ${item.conversations === 1 ? 'chat' : 'chats'}, ${item.messages} ${item.messages === 1 ? 'message' : 'messages'}`}
                  >
                    <div
                      className="w-full max-w-[10px] rounded-t-[3px] bg-fg/20 transition group-hover:bg-fg/35"
                      style={{ height: `${item.messages > 0 ? Math.max(3, (item.messages / chart.max) * 100) : 1}%` }}
                    />
                    <div
                      className="w-full max-w-[10px] rounded-t-[3px] bg-lime transition group-hover:brightness-110"
                      style={{ height: `${item.conversations > 0 ? Math.max(3, (item.conversations / chart.max) * 100) : 1}%` }}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[9.5px] font-bold uppercase tracking-[0.06em] text-faint">
                {chart.buckets.map((item, index) => (
                  <span key={item.date} className={cn('min-w-0 flex-1 truncate text-center', index % labelEvery !== 0 && index !== chart.buckets.length - 1 ? 'opacity-0' : '')}>
                    {index % labelEvery === 0 || index === chart.buckets.length - 1 ? formatDay(item.date) : ''}
                  </span>
                ))}
              </div>
            </div>

            <div className="card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em] text-fg">
                <Clock size={15} className="text-lime" /> Response times
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium text-muted">
                Measured on conversations opened in this period.
              </p>

              <div className="mt-4 rounded-[10px] border border-line bg-[var(--input-bg)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-faint">First reply to a new chat</p>
                  <Badge tone={data.response.firstResponse.waiting > 0 ? 'amber' : 'mint'}>{data.response.firstResponse.answered} answered</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">Average</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.firstResponse.averageSeconds)}</p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">Median</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.firstResponse.medianSeconds)}</p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">90th pct</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.firstResponse.p90Seconds)}</p>
                  </div>
                </div>
                {data.response.firstResponse.waiting > 0 ? (
                  <p className="mt-2.5 text-[11px] font-bold text-warn-fg">
                    {data.response.firstResponse.waiting} {data.response.firstResponse.waiting === 1 ? 'chat is' : 'chats are'} still waiting for a first reply.
                  </p>
                ) : null}
              </div>

              <div className="mt-3 rounded-[10px] border border-line bg-[var(--input-bg)] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-faint">Follow-up replies</p>
                  <Badge tone="neutral">{data.response.replies.totalReplies} replies</Badge>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">Average</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.replies.averageSeconds)}</p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">Median</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.replies.medianSeconds)}</p>
                  </div>
                  <div>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint">90th pct</p>
                    <p className="num mt-0.5 text-[16px] font-extrabold text-fg">{formatDuration(data.response.replies.p90Seconds)}</p>
                  </div>
                </div>
                <p className="mt-2.5 text-[10.5px] font-medium text-faint">
                  Time from a user message to the next staff reply ({data.response.replies.measured} measured).
                </p>
              </div>
            </div>
          </section>

          {/* Topics + ratings */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card p-4 sm:p-5">
              <h2 className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em] text-fg">
                <LifeBuoy size={15} className="text-lime" /> Common topics
              </h2>
              <p className="mt-0.5 text-[11.5px] font-medium text-muted">What people ask about most in this period.</p>
              {data.topics.length === 0 ? (
                <p className="mt-5 rounded-[10px] border border-line bg-[var(--input-bg)] px-3.5 py-4 text-[12px] font-medium text-muted">
                  No topics yet. Topics come from the card a user picks before sending a message.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {data.topics.map((topic) => (
                    <li key={topic.category}>
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-extrabold text-fg">{topic.label}</span>
                        <span className="num font-bold text-muted">{topic.count} · {topic.sharePct}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--hover)]">
                        <div
                          className="h-full rounded-full bg-lime"
                          style={{ width: `${Math.max(3, (topic.count / maxTopic) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em] text-fg">
                    <Star size={15} className="text-lime" /> Ratings and feedback
                  </h2>
                  <p className="mt-0.5 text-[11.5px] font-medium text-muted">Star ratings that users leave after a chat is resolved or closed.</p>
                </div>
                {data.ratings.count > 0 ? (
                  <div className="text-right">
                    <p className="num text-[24px] font-extrabold leading-none tracking-[-0.04em] text-fg">{data.ratings.average.toFixed(1)}<span className="text-[11px] font-bold text-faint"> / 5</span></p>
                    <div className="mt-1"><Stars value={data.ratings.average} size={12} /></div>
                  </div>
                ) : null}
              </div>

              {data.ratings.count === 0 ? (
                <p className="mt-5 rounded-[10px] border border-line bg-[var(--input-bg)] px-3.5 py-4 text-[12px] font-medium text-muted">
                  No ratings in this period yet. Users can rate a conversation once it is resolved or closed.
                </p>
              ) : (
                <>
                  <ul className="mt-4 space-y-2">
                    {data.ratings.distribution.map((row) => {
                      const pct = data.ratings.count > 0 ? (row.count / data.ratings.count) * 100 : 0;
                      return (
                        <li key={row.stars} className="flex items-center gap-2.5 text-[11.5px]">
                          <span className="flex w-[52px] shrink-0 items-center gap-1 font-extrabold text-muted">{row.stars} <Star size={10} className="fill-lime text-lime" /></span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--hover)]">
                            <div className="h-full rounded-full bg-fg/50" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="num w-[62px] shrink-0 text-right font-bold text-muted">{row.count} · {Math.round(pct)}%</span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-[11px] font-semibold text-muted">
                    {data.ratings.positivePct}% of ratings gave 4 or 5 stars, from {data.ratings.count} {data.ratings.count === 1 ? 'rating' : 'ratings'}.
                  </p>

                  {data.ratings.recentComments.length > 0 ? (
                    <div className="mt-4 border-t border-line pt-3.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-faint">Recent comments</p>
                      <ul className="mt-2.5 space-y-2">
                        {data.ratings.recentComments.map((item) => (
                          <li key={`${item.ref}-${item.updatedAt}`} className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-fg">
                                <Stars value={item.rating} size={10} />
                                <span className="text-faint">{item.ref}</span>
                              </span>
                              <span className="text-[10px] font-bold text-faint" title={dateTime(item.updatedAt)}>{timeAgo(item.updatedAt)}</span>
                            </div>
                            <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">“{item.comment}”</p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </section>

          {/* Staff performance */}
          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <h2 className="flex items-center gap-2 text-[14px] font-extrabold tracking-[-0.02em] text-fg">
                  <BarChart3 size={15} className="text-lime" /> Staff performance
                </h2>
                <p className="mt-0.5 text-[11.5px] font-medium text-muted">
                  Replies, handled chats, reply speed and ratings for each operator who replied in this period.
                </p>
              </div>
            </div>
            {data.staff.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-[13px] font-extrabold text-fg">No staff replies in this period</p>
                <p className="mt-1 text-[12px] font-medium text-muted">Staff performance appears after an operator replies to a conversation.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-left">
                  <thead className="border-b border-line bg-[var(--input-bg)]">
                    <tr className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                      <th className="px-4 py-3 sm:px-5">Staff member</th>
                      <th className="px-4 py-3 text-right">Replies</th>
                      <th className="px-4 py-3 text-right">Chats handled</th>
                      <th className="px-4 py-3 text-right">Resolved</th>
                      <th className="px-4 py-3 text-right">Avg reply</th>
                      <th className="px-4 py-3 text-right">Median reply</th>
                      <th className="px-4 py-3 text-right">Avg rating</th>
                      <th className="px-4 py-3 text-right">Internal notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {data.staff.map((member) => (
                      <tr key={member.adminId} className="transition hover:bg-[var(--hover)]">
                        <td className="px-4 py-3 sm:px-5">
                          <div className="flex items-center gap-2.5">
                            <Avatar name={member.name || 'Admin'} size={30} />
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-extrabold text-fg">{member.name}</p>
                              <p className="truncate text-[10.5px] font-medium text-faint">{member.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-extrabold text-fg">{member.replies}</td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-bold text-muted">{member.conversationsHandled}</td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-bold text-muted">{member.resolvedConversations}</td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-bold text-muted">{formatDuration(member.averageReplySeconds)}</td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-bold text-muted">{formatDuration(member.medianReplySeconds)}</td>
                        <td className="px-4 py-3 text-right">
                          {member.averageRating !== null ? (
                            <span className="inline-flex items-center justify-end gap-1.5 text-[12px] font-extrabold text-fg">
                              <Star size={11} className="fill-lime text-lime" />
                              {member.averageRating.toFixed(1)}
                              <span className="text-[10px] font-bold text-faint">({member.ratedConversations})</span>
                            </span>
                          ) : (
                            <span className="text-[11.5px] font-bold text-faint">No ratings</span>
                          )}
                        </td>
                        <td className="num px-4 py-3 text-right text-[12.5px] font-bold text-muted">{member.internalNotes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="border-t border-line px-4 py-3 text-[10.5px] font-medium text-faint sm:px-5">
              Reply speed compares each public staff reply with the user message just before it. A conversation’s star rating counts for every operator who replied in that conversation.
            </p>
          </section>
        </div>
      ) : null}
    </div>
  );
}
