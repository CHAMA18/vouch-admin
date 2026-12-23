import { useState } from 'react';
import { IdCard, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorPanel, InlineNote } from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, errorMessage, useResource } from '../lib/api';
import { dateShort } from '../lib/format';

interface IdentityCheck {
  id: number;
  userId: number;
  accountName: string;
  accountEmail: string;
  accountPhone?: string;
  status: string;
  verified: boolean;
  legalName: string;
  dateOfBirth: string;
  idType: string;
  idNumber?: string;
  idNumberLast4: string;
  phone: string;
  note: string;
  submittedAt: string | null;
  reviewedAt: string | null;
}

interface IdentityQueue {
  counts: { pending: number; verified: number; rejected: number };
  checks: IdentityCheck[];
}

const ID_TYPE_LABEL: Record<string, string> = {
  nrc: 'NRC',
  passport: 'Passport',
  drivers_licence: 'Driver’s licence',
};

const STATUS_TONE: Record<string, 'neutral' | 'lime' | 'coral'> = {
  pending: 'neutral',
  verified: 'lime',
  rejected: 'coral',
};

export default function IdentityPage() {
  const { toast } = useToast();
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const path = filter === 'pending' ? '/api/admin/identity-checks?status=pending' : '/api/admin/identity-checks';
  const { data, loading, error, refresh } = useResource<IdentityQueue>(path);
  const [busy, setBusy] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});

  async function review(check: IdentityCheck, status: 'verified' | 'rejected') {
    const note = (notes[check.id] || '').trim();
    if (status === 'rejected' && note.length < 4) {
      toast({ title: 'Add a short reason', message: 'The borrower needs to know what to fix before resubmitting.', tone: 'error' });
      return;
    }
    setBusy(check.id);
    try {
      await api(`/api/admin/identity-checks/${check.id}/review`, { method: 'POST', body: { status, note } });
      toast({ title: status === 'verified' ? 'Identity verified' : 'Identity check rejected', message: `${check.accountName} has been notified by email.`, tone: 'success' });
      refresh();
    } catch (err) {
      toast({ title: 'Review failed', message: errorMessage(err), tone: 'error' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-2 text-faint">Borrower identity checks</p>
          <h1 className="display text-[30px] text-fg sm:text-[36px]">Identity checks</h1>
          <p className="mt-2 max-w-2xl text-[13px] font-medium leading-relaxed text-muted">
            Borrowers must pass an identity check before they can sign a closing record. Compare the details with the borrower’s documents, then verify or reject with a short reason.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={refresh} loading={loading} icon={<RefreshCw size={13} />}>Refresh</Button>
        </div>
      </div>

      {data ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card p-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Pending review</p><p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.pending}</p></div>
          <div className="card p-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Verified</p><p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.verified}</p></div>
          <div className="card p-4"><p className="text-[10px] font-extrabold uppercase tracking-[0.13em] text-faint">Rejected</p><p className="num mt-2 text-[26px] font-extrabold text-fg">{data.counts.rejected}</p></div>
        </div>
      ) : null}

      <div className="flex items-center gap-2">
        <button type="button" onClick={() => setFilter('pending')} className={`rounded-full border px-3 py-1.5 text-[11.5px] font-extrabold ${filter === 'pending' ? 'border-fg bg-fg text-surface' : 'border-line text-muted hover:text-fg'}`}>Pending only</button>
        <button type="button" onClick={() => setFilter('all')} className={`rounded-full border px-3 py-1.5 text-[11.5px] font-extrabold ${filter === 'all' ? 'border-fg bg-fg text-surface' : 'border-line text-muted hover:text-fg'}`}>All checks</button>
      </div>

      {error && !data ? <div className="card"><ErrorPanel message={error.message || 'Identity checks could not be loaded.'} onRetry={refresh} /></div> : null}

      {data && data.checks.length === 0 ? (
        <div className="card">
          <EmptyState icon={IdCard} title={filter === 'pending' ? 'No identity checks are waiting' : 'No identity checks yet'} description="Borrowers submit their ID details from the closing checklist after an offer is accepted." />
        </div>
      ) : null}

      <div className="space-y-3">
        {data?.checks.map((check) => (
          <section key={check.id} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13.5px] font-extrabold text-fg">{check.accountName} <span className="font-medium text-faint">· {check.accountEmail}</span></p>
                <p className="mt-1 text-[11.5px] font-medium text-faint">Submitted {check.submittedAt ? dateShort(check.submittedAt) : '—'}{check.reviewedAt ? ` · Reviewed ${dateShort(check.reviewedAt)}` : ''}</p>
              </div>
              <Badge tone={STATUS_TONE[check.status] || 'neutral'}>{check.status === 'pending' ? 'Pending review' : check.status === 'verified' ? 'Verified' : 'Rejected'}</Badge>
            </div>

            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              <div><dt className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Full legal name</dt><dd className="mt-1 text-[12.5px] font-bold text-fg">{check.legalName}</dd></div>
              <div><dt className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Date of birth</dt><dd className="mt-1 text-[12.5px] font-bold text-fg">{check.dateOfBirth}</dd></div>
              <div><dt className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">ID type</dt><dd className="mt-1 text-[12.5px] font-bold text-fg">{ID_TYPE_LABEL[check.idType] || check.idType}</dd></div>
              <div><dt className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">ID number</dt><dd className="mt-1 text-[12.5px] font-bold text-fg">{check.idNumber || `•••• ${check.idNumberLast4}`}</dd></div>
              <div><dt className="text-[9.5px] font-extrabold uppercase tracking-[0.13em] text-faint">Phone on check</dt><dd className="mt-1 text-[12.5px] font-bold text-fg">{check.phone || check.accountPhone || '—'}</dd></div>
            </dl>

            {check.status === 'pending' ? (
              <div className="mt-4 space-y-3">
                <label htmlFor={`id-note-${check.id}`} className="block text-[10px] font-extrabold uppercase tracking-[0.12em] text-faint">Review note (required when you reject)</label>
                <textarea
                  id={`id-note-${check.id}`}
                  value={notes[check.id] || ''}
                  onChange={(event) => setNotes({ ...notes, [check.id]: event.target.value })}
                  maxLength={300}
                  rows={2}
                  placeholder="For example: NRC number does not match the payslip name."
                  className="input w-full text-[12.5px]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" loading={busy === check.id} icon={<ShieldCheck size={14} />} onClick={() => void review(check, 'verified')}>Verify identity</Button>
                  <Button variant="outline" size="sm" loading={busy === check.id} icon={<ShieldX size={14} />} onClick={() => void review(check, 'rejected')}>Reject</Button>
                </div>
              </div>
            ) : check.note ? (
              <InlineNote tone={check.status === 'rejected' ? 'coral' : 'lime'}>Review note: {check.note}</InlineNote>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}
