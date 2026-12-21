import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import {
  Badge, Button, CardSkeleton, EmptyState, ErrorPanel, Field, Modal, PageHeader, SearchInput, TextArea, cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import { dateShort, dateTime, timeAgo } from '../lib/format';
import type { AdminDispute, AdminDisputeMessage } from '../lib/types';

interface DisputesResponse {
  disputes: AdminDispute[];
  counts: { total: number; open: number; under_review: number; awaiting_user: number; resolved: number; closed: number; active: number };
  query: { q: string; status: string; priority: string };
}

interface DisputeDetailResponse { dispute: AdminDispute; messages: AdminDisputeMessage[] }

const STATUS_OPTIONS = ['open', 'under_review', 'awaiting_user', 'resolved', 'closed'];
const PRIORITY_OPTIONS = ['low', 'normal', 'high', 'urgent'];
const CATEGORIES = ['closing', 'funding', 'documents', 'lender_conduct', 'borrower_conduct', 'fees', 'privacy', 'account', 'other'];

function statusTone(status: string): 'sky' | 'amber' | 'coral' | 'lime' | 'neutral' {
  if (status === 'open') return 'amber';
  if (status === 'under_review') return 'sky';
  if (status === 'awaiting_user') return 'coral';
  if (status === 'resolved') return 'lime';
  return 'neutral';
}

function DisputeDetailModal({ disputeId, onClose, onChanged }: { disputeId: number | null; onClose: () => void; onChanged: () => void }) {
  const { toast } = useToast();
  const { data, loading, error, refresh, update } = useResource<DisputeDetailResponse>(disputeId ? `/api/admin/disputes/${disputeId}` : null);
  const [status, setStatus] = useState('open');
  const [priority, setPriority] = useState('normal');
  const [resolution, setResolution] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (data?.dispute) {
      setStatus(data.dispute.status);
      setPriority(data.dispute.priority);
      setResolution(data.dispute.resolution || '');
    }
  }, [data?.dispute.id, data?.dispute.status, data?.dispute.priority, data?.dispute.resolution]);

  async function save() {
    if (!disputeId) return;
    setBusy('save');
    try {
      await api(`/api/admin/disputes/${disputeId}`, { method: 'PATCH', body: { status, priority, resolution } });
      toast({ title: 'Dispute updated', message: 'The user was notified of the status change.', tone: 'success' });
      refresh(); onChanged();
    } catch (err) { toast({ title: 'Could not update', message: errorMessage(err), tone: 'error' }); } finally { setBusy(''); }
  }

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    if (!disputeId || !reply.trim()) return;
    setBusy('reply');
    try {
      const res = await api<{ message: AdminDisputeMessage; status: string }>(`/api/admin/disputes/${disputeId}/messages`, { method: 'POST', body: { body: reply.trim() } });
      update((current) => ({ dispute: { ...current.dispute, status: res.status }, messages: [...current.messages, res.message] }));
      setReply('');
      onChanged();
      toast({ title: 'Reply sent', message: 'The user will get an email and an in-app alert.', tone: 'success' });
    } catch (err) { toast({ title: 'Could not reply', message: errorMessage(err), tone: 'error' }); } finally { setBusy(''); }
  }

  return (
    <Modal
      open={disputeId !== null}
      onClose={onClose}
      eyebrow={data ? `Dispute ${data.dispute.ref}` : 'Dispute'}
      title={data?.dispute.subject || 'Dispute details'}
      description={data ? `${CATEGORIES.includes(data.dispute.category) ? data.dispute.category.replace('_', ' ') : data.dispute.category} · opened by ${data.dispute.openerName} (${data.dispute.openerEmail}) · ${dateTime(data.dispute.createdAt)}` : undefined}
      size="lg"
      footer={<Button variant="outline" size="sm" onClick={onClose}>Close</Button>}
    >
      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : data ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(data.dispute.status)} dot>{data.dispute.status.replace('_', ' ')}</Badge>
            <Badge tone={data.dispute.priority === 'high' || data.dispute.priority === 'urgent' ? 'coral' : 'neutral'}>{data.dispute.priority} priority</Badge>
            {data.dispute.requestId ? <Link to={`/requests/${data.dispute.requestId}`} className="prose-link text-[12px] font-bold">Request {data.dispute.requestRef}</Link> : null}
          </div>

          <div className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3">
            <p className="label">Original report</p>
            <p className="whitespace-pre-wrap text-[12.5px] font-medium leading-relaxed text-fg">{data.dispute.description}</p>
          </div>

          <div>
            <p className="label">Conversation</p>
            {data.messages.length === 0 ? <p className="text-[12px] text-muted">No messages yet.</p> : (
              <ul className="max-h-[260px] space-y-2 overflow-y-auto pr-1">
                {data.messages.map((message) => (
                  <li key={message.id} className={cn('rounded-[6px] border px-3.5 py-2.5', message.authorRole === 'admin' ? 'border-line bg-[var(--hover)]' : 'border-line bg-[var(--input-bg)]')}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11.5px] font-extrabold text-fg">{message.authorName} <span className="font-bold uppercase tracking-[0.06em] text-faint">{message.authorRole}</span></p>
                      <span className="text-[10.5px] font-semibold text-faint" title={dateTime(message.createdAt)}>{timeAgo(message.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-[12.5px] font-medium leading-relaxed text-muted">{message.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {data.dispute.status !== 'closed' ? (
            <form onSubmit={sendReply} className="space-y-2.5">
              <Field label="Reply to user" htmlFor="admin-dispute-reply">
                <TextArea id="admin-dispute-reply" rows={3} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a clear reply. It is sent by email and shown in the user's support case." maxLength={2000} />
              </Field>
              <Button type="submit" variant="primary" size="sm" loading={busy === 'reply'} icon={<Send size={13} />} disabled={!reply.trim()}>Send reply</Button>
            </form>
          ) : <p className="text-[12px] font-medium text-muted">This dispute is closed. Reopen it by changing the status.</p>}

          <div className="rounded-[10px] border border-line p-4">
            <p className="label">Case management</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status" htmlFor="admin-dispute-status">
                <select id="admin-dispute-status" className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
                  {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}
                </select>
              </Field>
              <Field label="Priority" htmlFor="admin-dispute-priority">
                <select id="admin-dispute-priority" className="input" value={priority} onChange={(event) => setPriority(event.target.value)}>
                  {PRIORITY_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Resolution summary" htmlFor="admin-dispute-resolution" className="mt-3" hint="Shown to the user in their alert and support case.">
              <TextArea id="admin-dispute-resolution" rows={3} value={resolution} onChange={(event) => setResolution(event.target.value)} placeholder="What was agreed or decided?" maxLength={1500} />
            </Field>
            <Button className="mt-3" variant="primary" size="sm" loading={busy === 'save'} onClick={() => void save()}>Save case update</Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function DisputesPage() {
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q);
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const path = `/api/admin/disputes${buildQuery({ q: debouncedQ, status, priority })}`;
  const { data, loading, error, refresh } = useResource<DisputesResponse>(path);

  return (
    <div>
      <PageHeader
        eyebrow="Trust and safety"
        title="Disputes"
        description="Review closing, funding, document, and conduct cases. Replies and status changes are logged and notify the user."
        actions={<Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>}
      />

      {data ? (
        <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-[var(--line)] sm:grid-cols-5">
          {[
            ['Active', data.counts.active],
            ['Open', data.counts.open],
            ['Under review', data.counts.under_review],
            ['Awaiting user', data.counts.awaiting_user],
            ['Resolved', data.counts.resolved],
          ].map(([label, value]) => (
            <div key={String(label)} className="bg-surface p-3.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">{label}</p>
              <p className="num mt-1.5 text-[23px] font-extrabold tracking-[-0.04em] text-fg">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search reference, subject, user, request..." className="w-full sm:w-[300px]" />
        <select aria-label="Filter by status" className="input h-[38px] w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All statuses</option>
          {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{value.replace('_', ' ')}</option>)}
        </select>
        <select aria-label="Filter by priority" className="input h-[38px] w-auto" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {PRIORITY_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>

      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : data && data.disputes.length === 0 ? (
        <EmptyState icon={MessageSquare} title="No disputes match these filters" description="Change the filters, or open a case from the marketplace to see it here." />
      ) : data ? (
        <div className="overflow-hidden rounded-[10px] border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left">
              <thead className="border-b border-line bg-[var(--input-bg)]">
                <tr className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">
                  <th className="px-4 py-3">Dispute</th>
                  <th className="px-4 py-3">Opened by</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3 text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--line)]">
                {data.disputes.map((dispute) => (
                  <tr key={dispute.id} className="cursor-pointer transition hover:bg-[var(--hover)]" onClick={() => setSelectedId(dispute.id)}>
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => setSelectedId(dispute.id)} className="text-left">
                        <p className="text-[12.5px] font-extrabold text-fg">{dispute.subject}</p>
                        <p className="mt-0.5 text-[10.5px] font-bold text-faint">{dispute.ref}{dispute.requestRef ? ` · ${dispute.requestRef}` : ''} · {dateShort(dispute.createdAt)}</p>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[12px] font-bold text-fg">{dispute.openerName}</p>
                      <p className="text-[10.5px] font-medium text-faint">{dispute.openerEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-[12px] font-semibold text-muted">{dispute.category.replace('_', ' ')}</td>
                    <td className="px-4 py-3"><Badge tone={statusTone(dispute.status)} dot>{dispute.status.replace('_', ' ')}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={dispute.priority === 'high' || dispute.priority === 'urgent' ? 'coral' : 'neutral'}>{dispute.priority}</Badge></td>
                    <td className="px-4 py-3 text-right text-[11px] font-semibold text-faint">{timeAgo(dispute.updatedAt || dispute.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="mt-4 flex items-start gap-2 rounded-[6px] border border-line px-3.5 py-3 text-[11.5px] font-medium text-muted">
        <ShieldAlert size={15} className="mt-0.5 shrink-0" />
        Closing and funding disputes are marked high priority when opened. Keep resolution notes factual; they are visible to the user.
      </div>

      <DisputeDetailModal disputeId={selectedId} onClose={() => setSelectedId(null)} onChanged={refresh} />
    </div>
  );
}
