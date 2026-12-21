import { useState } from 'react';
import { Check, RefreshCw, ShieldAlert, Trash2, X } from 'lucide-react';
import { Badge, Button, CardSkeleton, EmptyState, ErrorPanel, Field, Modal, PageHeader, TextArea } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, errorMessage, useResource } from '../lib/api';
import { dateTime } from '../lib/format';
import type { PrivacyRequest } from '../lib/types';

interface PrivacyResponse { requests: PrivacyRequest[]; pending: number }

function statusTone(status: string): 'amber' | 'lime' | 'coral' | 'neutral' {
  if (status === 'pending') return 'amber';
  if (status === 'completed') return 'lime';
  if (status === 'rejected') return 'coral';
  return 'neutral';
}

export default function PrivacyPage() {
  const { toast } = useToast();
  const { data, loading, error, refresh } = useResource<PrivacyResponse>('/api/admin/privacy-requests');
  const [target, setTarget] = useState<{ request: PrivacyRequest; action: 'approve' | 'reject' } | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  async function processRequest() {
    if (!target) return;
    setBusy(true);
    try {
      await api(`/api/admin/privacy-requests/${target.request.id}`, { method: 'PATCH', body: { action: target.action, notes: notes.trim() } });
      toast({
        title: target.action === 'approve' ? 'Deletion completed' : 'Deletion request rejected',
        message: target.action === 'approve'
          ? 'Account details, vault files, sessions, two-factor data, and payout methods were removed. Closing and dispute records stay where the law requires them.'
          : 'The request was rejected and the user can contact support for details.',
        tone: 'success',
      });
      setTarget(null); setNotes('');
      refresh();
    } catch (err) {
      toast({ title: 'Action failed', message: errorMessage(err), tone: 'error' });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Privacy"
        title="Data deletion requests"
        description="Review verified deletion requests within 30 days. Approval removes account details, vault files, sessions, two-factor data, and payout methods."
        actions={<Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>}
      />

      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : data && data.requests.length === 0 ? (
        <EmptyState icon={Trash2} title="No deletion requests" description="Users can request data deletion from Security and privacy in their workspace." />
      ) : data ? (
        <>
          {data.pending > 0 ? (
            <div className="mb-4 flex items-start gap-2.5 rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3 text-[12px] font-semibold text-fg">
              <ShieldAlert size={15} className="mt-0.5 shrink-0" /> {data.pending} request{data.pending === 1 ? '' : 's'} pending review.
            </div>
          ) : null}
          <div className="space-y-2.5">
            {data.requests.map((request) => (
              <article key={request.id} className="rounded-[10px] border border-line bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-faint">{request.ref} · {dateTime(request.createdAt)}</p>
                    <p className="mt-1 text-[13.5px] font-extrabold text-fg">{request.accountName || 'Deleted or unknown account'} <span className="font-semibold text-muted">· {request.contactEmail}</span></p>
                    <p className="mt-1 text-[12px] font-medium text-muted">Reason: {request.reason || 'Not given'}</p>
                    {request.notes ? <p className="mt-1.5 rounded-[6px] bg-[var(--input-bg)] px-3 py-2 text-[11.5px] font-medium text-muted">Ops note: {request.notes}</p> : null}
                    {request.processedAt ? <p className="mt-1.5 text-[10.5px] font-semibold text-faint">Processed {dateTime(request.processedAt)}{request.processedBy ? ` by ${request.processedBy}` : ''}</p> : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Badge tone={statusTone(request.status)} dot>{request.status}</Badge>
                    {request.status === 'pending' ? (
                      <>
                        <Button variant="danger-soft" size="sm" icon={<X size={13} />} onClick={() => { setTarget({ request, action: 'reject' }); setNotes(''); }}>Reject</Button>
                        <Button variant="danger" size="sm" icon={<Check size={13} />} onClick={() => { setTarget({ request, action: 'approve' }); setNotes(''); }}>Approve deletion</Button>
                      </>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}

      <Modal
        open={target !== null}
        onClose={() => { if (!busy) setTarget(null); }}
        eyebrow="Privacy request"
        title={target?.action === 'approve' ? 'Approve and complete deletion?' : 'Reject deletion request?'}
        size="md"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setTarget(null)} disabled={busy}>Cancel</Button>
            <Button variant={target?.action === 'approve' ? 'danger' : 'primary'} size="sm" loading={busy} onClick={() => void processRequest()}>
              {target?.action === 'approve' ? 'Approve and anonymise' : 'Reject request'}
            </Button>
          </>
        }
      >
        {target ? (
          <div className="space-y-3">
            <p className="text-[12.5px] font-medium leading-relaxed text-muted">
              {target.action === 'approve'
                ? `This removes vault files, sessions, two-factor data, payout methods, and personal profile details for ${target.request.contactEmail}. The account is anonymised and cannot sign in again. A minimal closing and dispute record may stay where Zambian law requires it. This cannot be undone.`
                : `The user keeps their account. Add a short reason so support can explain the decision if asked.`}
            </p>
            <Field label="Operator note" htmlFor="privacy-note">
              <TextArea id="privacy-note" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={target.action === 'approve' ? 'For example: verified by email and closed all open cases.' : 'For example: active loan closing record must be kept until settled.'} maxLength={800} />
            </Field>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
