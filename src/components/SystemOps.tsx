import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Activity, AlertTriangle, Building2, Megaphone, RefreshCw, RotateCcw, ToggleLeft } from 'lucide-react';
import { Badge, Button } from './ui';
import { api, errorMessage } from '../lib/api';
import { dateTime, timeAgo } from '../lib/format';

function panelClass() {
  return 'rounded-[10px] border border-line bg-surface p-5';
}

function Metric({ label, value, detail, tone = 'neutral' }: { label: string; value: string; detail?: string; tone?: 'lime' | 'coral' | 'amber' | 'neutral' | 'sky' }) {
  return (
    <div className="rounded-[8px] border border-line bg-[var(--input-bg)] p-3">
      <p className="flex items-center justify-between gap-2 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
        {label} <Badge tone={tone}>{tone === 'coral' ? 'check' : 'ok'}</Badge>
      </p>
      <p className="num mt-1.5 text-[20px] font-extrabold tracking-[-0.03em] text-fg">{value}</p>
      {detail ? <p className="mt-0.5 text-[10.5px] font-semibold text-muted">{detail}</p> : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Operations dashboard (admin overview)
// ---------------------------------------------------------------------------

interface OpsData {
  generatedAt: string;
  health: { ok: boolean; databaseLatencyMs: number; migrationsApplied: number; latestMigrationAt: string | null };
  alerts: { outbox: { pending: number; failed: number; sent: number; skipped: number; logged: number }; failed: { id: number; channel: string; toAddress: string; subject: string; kind: string; error: string; attempts: number; createdAt: string }[] };
  disputes: { open: number; high: number };
  pendingPrivacy: number;
  pendingIdentity: number;
  clientErrors24h: number;
  backup: { id: number; kind: string; status: string; detail: string; createdAt: string } | null;
}

export function AdminOpsPanel() {
  const [data, setData] = useState<OpsData | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { setData(await api<OpsData>('/api/admin/ops')); setError(''); }
    catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); const timer = window.setInterval(() => void load(), 30000); return () => window.clearInterval(timer); }, [load]);

  async function retry(id: number) {
    setBusy(`retry:${id}`); setError('');
    try { await api(`/api/admin/alerts/${id}/retry`, { method: 'POST', body: {} }); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  }

  if (!data && error) return <div className={panelClass()}><p className="text-[12px] font-bold text-coral-soft-fg">{error}</p></div>;
  if (!data) return <div className="card h-40 animate-pulse" aria-label="Loading operations dashboard" />;

  return (
    <section className={panelClass()} aria-label="Operations dashboard">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label flex items-center gap-1.5"><Activity size={13} /> Operations dashboard</p>
          <p className="mt-1 text-[11.5px] font-medium text-muted">Health, alerts, disputes, privacy queues, and backups in one place. Updated {timeAgo(data.generatedAt)}.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} icon={<RefreshCw size={13} />}>Refresh</Button>
      </div>
      {error ? <p className="mt-2 text-[11px] font-bold text-coral-soft-fg">{error}</p> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Database" value={`${data.health.databaseLatencyMs} ms`} detail={`${data.health.migrationsApplied} migrations applied`} tone={data.health.ok ? 'lime' : 'coral'} />
        <Metric label="Alert outbox" value={`${data.alerts.outbox.failed} failed`} detail={`${data.alerts.outbox.pending} pending · ${data.alerts.outbox.sent} sent · ${data.alerts.outbox.logged} logged`} tone={data.alerts.outbox.failed > 0 ? 'coral' : 'lime'} />
        <Metric label="Open disputes" value={String(data.disputes.open)} detail={`${data.disputes.high} high priority`} tone={data.disputes.high > 0 ? 'amber' : 'neutral'} />
        <Metric label="Pending reviews" value={`${data.pendingPrivacy + data.pendingIdentity}`} detail={`${data.pendingPrivacy} privacy · ${data.pendingIdentity} identity`} tone={data.pendingPrivacy + data.pendingIdentity > 0 ? 'amber' : 'neutral'} />
        <Metric label="Client errors (24h)" value={String(data.clientErrors24h)} tone={data.clientErrors24h > 0 ? 'amber' : 'lime'} />
        <Metric label="Latest backup check" value={data.backup ? data.backup.status : 'None'} detail={data.backup ? `${data.backup.detail || data.backup.kind} · ${timeAgo(data.backup.createdAt)}` : 'No backup check recorded yet'} tone={data.backup?.status === 'passed' ? 'lime' : data.backup ? 'amber' : 'neutral'} />
        <Metric label="Failed alerts to retry" value={String(data.alerts.failed.length)} detail="Use the retry button below or on Reliability." tone={data.alerts.failed.length ? 'coral' : 'lime'} />
        <Metric label="Service" value={data.health.ok ? 'Healthy' : 'Issue'} detail={dateTime(data.generatedAt)} tone={data.health.ok ? 'lime' : 'coral'} />
      </div>
      {data.alerts.failed.length > 0 ? (
        <div className="mt-4">
          <p className="label flex items-center gap-1.5"><AlertTriangle size={13} /> Failed alerts</p>
          <ul className="mt-2 divide-y divide-[var(--line)] rounded-[8px] border border-line">
            {data.alerts.failed.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[11.5px]">
                <div className="min-w-0">
                  <p className="font-extrabold text-fg">{alert.channel} to {alert.toAddress || 'unknown'} <span className="font-semibold text-faint">· {alert.kind}</span></p>
                  <p className="mt-0.5 truncate font-semibold text-muted">{alert.error || alert.subject}</p>
                </div>
                <Button variant="outline" size="sm" loading={busy === `retry:${alert.id}`} onClick={() => void retry(alert.id)} icon={<RotateCcw size={12} />}>Retry</Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Alert outbox retry panel (admin Reliability)
// ---------------------------------------------------------------------------

interface OutboxAlert { id: number; channel: string; toAddress: string; subject: string; kind: string; status: string; error: string; attempts: number; createdAt: string; sentAt: string | null }

export function AlertOutboxPanel() {
  const [alerts, setAlerts] = useState<OutboxAlert[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try {
      const res = await api<{ alerts: OutboxAlert[] }>('/api/admin/alerts');
      setAlerts(res.alerts || []); setError('');
    } catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function retry(id: number) {
    setBusy(`retry:${id}`); setError('');
    try { await api(`/api/admin/alerts/${id}/retry`, { method: 'POST', body: {} }); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  }

  return (
    <section className={panelClass()} aria-label="Alert outbox">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label">Alert outbox</p>
          <p className="mt-1 text-[11.5px] font-medium text-muted">Retry failed or skipped email and SMS alerts. Each retry is written to the audit trail.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} loading={busy === 'reload'} icon={<RefreshCw size={13} />}>Refresh</Button>
      </div>
      {error ? <p className="mt-2 text-[11px] font-bold text-coral-soft-fg">{error}</p> : null}
      {alerts.length === 0 ? <p className="mt-3 text-[12px] font-medium text-muted">No alerts in the outbox yet.</p> : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead><tr className="border-b border-line text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint"><th className="py-2 pr-3">Channel</th><th className="py-2 pr-3">Recipient</th><th className="py-2 pr-3">Subject</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">When</th><th className="py-2 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-[var(--line)]">
              {alerts.slice(0, 25).map((alert) => (
                <tr key={alert.id} className="text-[11.5px]">
                  <td className="py-2 pr-3 font-extrabold uppercase text-fg">{alert.channel}</td>
                  <td className="py-2 pr-3 font-semibold text-muted">{alert.toAddress}</td>
                  <td className="max-w-[240px] truncate py-2 pr-3 font-semibold text-muted" title={alert.error || alert.subject}>{alert.subject}{alert.error ? <span className="block text-[10px] font-bold text-coral-soft-fg">{alert.error}</span> : null}</td>
                  <td className="py-2 pr-3"><Badge tone={alert.status === 'sent' ? 'lime' : alert.status === 'failed' ? 'coral' : 'amber'}>{alert.status}</Badge></td>
                  <td className="py-2 pr-3 font-semibold text-faint">{timeAgo(alert.createdAt)}</td>
                  <td className="py-2 text-right">
                    {alert.status !== 'sent' ? (
                      <Button variant="outline" size="sm" loading={busy === `retry:${alert.id}`} onClick={() => void retry(alert.id)} icon={<RotateCcw size={12} />}>Retry</Button>
                    ) : <span className="text-[10px] font-bold text-faint">Delivered</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Lender health score (admin Lenders)
// ---------------------------------------------------------------------------

interface LenderHealth {
  institutionId: number; name: string; verified: boolean; suspended: boolean; proposals: number; won: number; lost: number;
  winRateBps: number; declineRateBps: number; avgResponseHours: number | null; avgCloseDays: number | null;
  closings: number; completedClosings: number; score: number;
}

export function LenderHealthPanel() {
  const [lenders, setLenders] = useState<LenderHealth[]>([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const load = useCallback(async () => {
    try { const res = await api<{ lenders: LenderHealth[] }>('/api/admin/lenders/health'); setLenders(res.lenders || []); setError(''); }
    catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const scoreTone = (score: number) => (score >= 80 ? 'lime' : score >= 60 ? 'sky' : score >= 40 ? 'amber' : 'coral');
  return (
    <section className={panelClass()} aria-label="Lender health score">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="label flex items-center gap-1.5"><Building2 size={13} /> Lender health score</p>
          <p className="mt-1 text-[11.5px] font-medium text-muted">A 0–100 view of speed, win rate, and closing follow-through across each institution.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { setOpen((value) => !value); void load(); }} icon={<RefreshCw size={13} />}>{open ? 'Hide' : 'Show health scores'}</Button>
      </div>
      {error ? <p className="mt-2 text-[11px] font-bold text-coral-soft-fg">{error}</p> : null}
      {open ? (
        lenders.length === 0 ? <p className="mt-3 text-[12px] font-medium text-muted">No institutions recorded yet.</p> : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left">
              <thead><tr className="border-b border-line text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint"><th className="py-2 pr-3">Institution</th><th className="py-2 pr-3">Score</th><th className="py-2 pr-3">Win rate</th><th className="py-2 pr-3">Declined</th><th className="py-2 pr-3">Avg reply</th><th className="py-2 pr-3">Avg closing</th><th className="py-2 text-right">Proposals</th></tr></thead>
              <tbody className="divide-y divide-[var(--line)]">
                {[...lenders].sort((a, b) => b.score - a.score).map((lender) => (
                  <tr key={lender.institutionId} className="text-[11.5px]">
                    <td className="py-2 pr-3 font-extrabold text-fg">{lender.name}{lender.suspended ? <span className="ml-1 text-[10px] font-bold text-coral-soft-fg">suspended</span> : null}</td>
                    <td className="py-2 pr-3"><Badge tone={scoreTone(lender.score)}>{lender.score}</Badge></td>
                    <td className="num py-2 pr-3 font-bold text-muted">{lender.proposals ? `${(lender.winRateBps / 100).toFixed(0)}%` : '—'}</td>
                    <td className="num py-2 pr-3 font-semibold text-muted">{lender.proposals ? `${(lender.declineRateBps / 100).toFixed(0)}%` : '—'}</td>
                    <td className="num py-2 pr-3 font-semibold text-muted">{lender.avgResponseHours === null ? '—' : `${lender.avgResponseHours}h`}</td>
                    <td className="num py-2 pr-3 font-semibold text-muted">{lender.avgCloseDays === null ? '—' : `${lender.avgCloseDays}d`}</td>
                    <td className="num py-2 text-right font-bold text-muted">{lender.proposals}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Feature flags and announcement banners (admin Settings)
// ---------------------------------------------------------------------------

interface Flag { key: string; name: string; description: string; enabled: boolean; audience: string; updatedAt?: string }
interface Banner { id: number; title: string; body: string; audience: string; active: boolean; createdBy: string; createdAt: string; expiresAt: string | null }

const AUDIENCES = [{ value: 'all', label: 'Everyone' }, { value: 'borrowers', label: 'Borrowers' }, { value: 'lenders', label: 'Lenders' }];

export function FeatureFlagsPanel() {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { const res = await api<{ flags: Flag[] }>('/api/admin/feature-flags'); setFlags(res.flags || []); setError(''); }
    catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function update(key: string, patch: { enabled?: boolean; audience?: string }) {
    setBusy(key); setError('');
    try {
      await api(`/api/admin/feature-flags/${encodeURIComponent(key)}`, { method: 'PUT', body: patch });
      await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  }

  return (
    <section className={panelClass()} aria-label="Feature flags">
      <p className="label flex items-center gap-1.5"><ToggleLeft size={13} /> Feature flags</p>
      <p className="mt-1 text-[11.5px] font-medium text-muted">Turn a feature on or off for everyone, or limit it to one role. Changes take effect the next time a user loads the app.</p>
      {error ? <p className="mt-2 text-[11px] font-bold text-coral-soft-fg">{error}</p> : null}
      <ul className="mt-3 divide-y divide-[var(--line)]">
        {flags.map((flag) => (
          <li key={flag.key} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[12.5px] font-extrabold text-fg">{flag.name} <span className="font-mono text-[10px] font-medium text-faint">{flag.key}</span></p>
              <p className="mt-0.5 text-[11px] font-medium text-muted">{flag.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <select value={flag.audience} disabled={busy === flag.key} onChange={(event) => void update(flag.key, { audience: event.target.value })} className="input h-9 w-[120px] text-[11px]" aria-label={`Audience for ${flag.name}`}>
                {AUDIENCES.concat(flag.audience === 'admins' ? [{ value: 'admins', label: 'Admins' }] : []).map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
              <Button variant={flag.enabled ? 'primary' : 'outline'} size="sm" loading={busy === flag.key} onClick={() => void update(flag.key, { enabled: !flag.enabled })}>{flag.enabled ? 'On' : 'Off'}</Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function BannerManagerPanel() {
  const [banners, setBanners] = useState<Banner[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('all');
  const [hours, setHours] = useState('24');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const load = useCallback(async () => {
    try { const res = await api<{ announcements: Banner[] }>('/api/admin/announcements'); setBanners(res.announcements || []); setError(''); }
    catch (err) { setError(errorMessage(err)); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function publish(event: FormEvent) {
    event.preventDefault();
    setBusy('publish'); setError('');
    try {
      await api('/api/admin/announcements/banner', { method: 'POST', body: { title: title.trim(), body: body.trim(), audience, expiresInHours: Number(hours) } });
      setTitle(''); setBody('');
      await load();
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  }
  async function remove(id: number) {
    setBusy(`remove:${id}`); setError('');
    try { await api(`/api/admin/announcements/${id}`, { method: 'DELETE' }); await load(); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(''); }
  }

  return (
    <section className={panelClass()} aria-label="Announcement banners">
      <p className="label flex items-center gap-1.5"><Megaphone size={13} /> Announcement banners</p>
      <p className="mt-1 text-[11.5px] font-medium text-muted">Show a dismissible banner at the top of the borrower and lender workspaces for maintenance notices or safety reminders.</p>
      {error ? <p className="mt-2 text-[11px] font-bold text-coral-soft-fg">{error}</p> : null}
      <form onSubmit={(event) => void publish(event)} className="mt-3 space-y-2.5">
        <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={90} placeholder="Banner title" className="input h-10 text-[12px]" aria-label="Banner title" />
        <textarea value={body} onChange={(event) => setBody(event.target.value)} required maxLength={500} rows={2} placeholder="Short message shown under the title" className="input min-h-[70px] resize-y text-[12px]" aria-label="Banner message" />
        <div className="flex flex-wrap items-center gap-2">
          <select value={audience} onChange={(event) => setAudience(event.target.value)} className="input h-10 w-[140px] text-[12px]" aria-label="Banner audience">
            {AUDIENCES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
          <label className="flex items-center gap-1.5 text-[11px] font-bold text-muted">Show for <input type="number" min={1} max={1440} value={hours} onChange={(event) => setHours(event.target.value)} className="input h-10 w-[80px] text-[12px]" aria-label="Banner duration in hours" /> hours</label>
          <Button type="submit" variant="lime" size="sm" loading={busy === 'publish'} icon={<Megaphone size={13} />}>Publish banner</Button>
        </div>
      </form>
      {banners.length > 0 ? (
        <ul className="mt-4 divide-y divide-[var(--line)] rounded-[8px] border border-line">
          {banners.slice(0, 8).map((banner) => (
            <li key={banner.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[11.5px]">
              <div className="min-w-0">
                <p className="font-extrabold text-fg">{banner.title} <Badge tone={banner.active ? 'lime' : 'neutral'} className="ml-1">{banner.active ? 'Live' : 'Inactive'}</Badge></p>
                <p className="mt-0.5 truncate font-medium text-muted">{banner.body}</p>
                <p className="mt-0.5 text-[10px] font-semibold text-faint">{banner.audience} · {banner.createdBy || 'Operator'} · {timeAgo(banner.createdAt)}{banner.expiresAt ? ` · expires ${dateTime(banner.expiresAt)}` : ''}</p>
              </div>
              {banner.active ? <Button variant="outline" size="sm" loading={busy === `remove:${banner.id}`} onClick={() => void remove(banner.id)}>Remove</Button> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

