import { Activity, AlertTriangle, Database, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge, Button, CardSkeleton, ErrorPanel, PageHeader } from '../components/ui';
import { useResource } from '../lib/api';
import { dateTime, timeAgo } from '../lib/format';
import type { AdminHealth } from '../lib/types';
import { AlertOutboxPanel } from '../components/SystemOps';

function statusTone(status: string): 'lime' | 'coral' | 'amber' | 'neutral' {
  if (status === 'sent' || status === 'passed') return 'lime';
  if (status === 'failed') return 'coral';
  if (status === 'pending') return 'amber';
  return 'neutral';
}

export default function ReliabilityPage() {
  const { data, loading, error, refresh } = useResource<AdminHealth>('/api/admin/health');

  return (
    <div>
      <PageHeader
        eyebrow="Reliability"
        title="Health and monitoring"
        description="Database latency, migrations, alert delivery, vault key status, client errors, and backup restore checks."
        actions={<Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>}
      />

      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : data ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-faint">
            <Badge tone={data.ok ? 'lime' : 'coral'} dot>{data.ok ? 'Service healthy' : 'Service issue'}</Badge>
            <span>Checked {dateTime(data.time)}</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint"><Database size={13} /> Database</p>
              <p className="mt-2 text-[15px] font-extrabold text-fg">{data.database.ok ? 'Connected' : 'Unavailable'}</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-muted">Query latency {data.database.latencyMs} ms</p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint"><ShieldCheck size={13} /> Document vault</p>
              <p className="mt-2 text-[15px] font-extrabold text-fg">{data.vault.keyFromEnv ? 'Key configured' : 'Fallback key'}</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{data.vault.algorithm}</p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint"><Activity size={13} /> Errors (24h)</p>
              <p className="mt-2 text-[15px] font-extrabold text-fg">{data.errors.last24h} recorded</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{data.disputes.active} active disputes · {data.deletionRequests.pending} deletion requests</p>
            </div>
            <div className="rounded-[10px] border border-line bg-surface p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint"><AlertTriangle size={13} /> Alert outbox</p>
              <p className="mt-2 text-[15px] font-extrabold text-fg">{data.alerts.outbox.pending} pending · {data.alerts.outbox.failed} failed</p>
              <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{data.alerts.outbox.sent} sent · {data.alerts.outbox.skipped} skipped · {data.alerts.outbox.logged} logged</p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Alert providers</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.entries(data.alerts.providers).map(([name, value]) => (
                  <Badge key={name} tone={value?.configured ? 'mint' : 'neutral'} dot>{name}: {value?.configured ? `configured${value.mode ? ` (${value.mode})` : ''}` : 'not configured'}</Badge>
                ))}
              </div>
              <p className="mt-3 text-[11.5px] font-medium leading-relaxed text-muted">Without a provider, alerts are stored in the outbox and shown in-app. Set RESEND_API_KEY for email and SENT_API_KEY plus SENT_PROJECT_ID for SMS.</p>
            </section>

            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Applied migrations</p>
              <ul className="mt-2 divide-y divide-[var(--line)]">
                {data.migrations.map((migration) => (
                  <li key={migration.version} className="flex items-center justify-between gap-3 py-2 text-[12px]">
                    <span className="font-extrabold text-fg">{migration.version} <span className="font-semibold text-muted">{migration.name}</span></span>
                    <span className="shrink-0 text-[10.5px] font-semibold text-faint">{dateTime(migration.applied_at)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="rounded-[10px] border border-line bg-surface p-5">
            <p className="label">Recent alert deliveries</p>
            {data.deliveries.length === 0 ? <p className="mt-2 text-[12px] font-medium text-muted">No alert deliveries recorded yet.</p> : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[680px] text-left">
                  <thead><tr className="border-b border-line text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint"><th className="py-2 pr-3">Channel</th><th className="py-2 pr-3">Recipient</th><th className="py-2 pr-3">Subject</th><th className="py-2 pr-3">Status</th><th className="py-2 text-right">Time</th></tr></thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {data.deliveries.map((delivery) => (
                      <tr key={delivery.id} className="text-[11.5px]">
                        <td className="py-2 pr-3 font-extrabold uppercase text-fg">{delivery.channel}</td>
                        <td className="py-2 pr-3 font-semibold text-muted">{delivery.to_address}</td>
                        <td className="max-w-[260px] truncate py-2 pr-3 font-semibold text-muted" title={delivery.error || delivery.subject}>{delivery.subject}{delivery.error ? <span className="block text-[10px] font-bold text-danger-fg">{delivery.error}</span> : null}</td>
                        <td className="py-2 pr-3"><Badge tone={statusTone(delivery.status)}>{delivery.status}</Badge></td>
                        <td className="py-2 text-right font-semibold text-faint">{timeAgo(delivery.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Backup and restore checks</p>
              {data.backups.length === 0 ? <p className="mt-2 text-[12px] font-medium text-muted">No backup checks recorded yet. The backup workflow posts results to /api/ops/backups with the OPS_BACKUP_TOKEN secret.</p> : (
                <ul className="mt-2 divide-y divide-[var(--line)]">
                  {data.backups.map((backup) => (
                    <li key={backup.id} className="flex items-start justify-between gap-3 py-2.5 text-[12px]">
                      <div><p className="font-extrabold text-fg">{backup.kind} <Badge tone={statusTone(backup.status)} className="ml-1">{backup.status}</Badge></p><p className="mt-0.5 font-medium text-muted">{backup.detail || 'No detail'}</p></div>
                      <span className="shrink-0 text-[10.5px] font-semibold text-faint">{dateTime(backup.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="rounded-[10px] border border-line bg-surface p-5">
              <p className="label">Recent error events</p>
              {data.errors.recent.length === 0 ? <p className="mt-2 text-[12px] font-medium text-muted">No errors recorded. Good.</p> : (
                <ul className="mt-2 max-h-[260px] divide-y divide-[var(--line)] overflow-y-auto">
                  {data.errors.recent.map((event) => (
                    <li key={event.id} className="py-2.5 text-[11.5px]">
                      <p className="font-extrabold text-fg">{event.message}</p>
                      <p className="mt-0.5 font-semibold text-faint">{event.source} · {event.method} {event.path || '/'} · {timeAgo(event.created_at)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <AlertOutboxPanel />
        </div>
      ) : null}
    </div>
  );
}
