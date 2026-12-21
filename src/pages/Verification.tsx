import { useEffect, useState } from 'react';
import { BadgeCheck, Building2, RefreshCw, ShieldOff, UserCheck } from 'lucide-react';
import {
  Avatar, Badge, Button, CardSkeleton, EmptyState, ErrorPanel, Field, Modal, PageHeader, SearchInput, TextArea,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import { dateShort, dateTime } from '../lib/format';
import type { AdminInstitutionFull } from '../lib/types';

interface InstitutionsResponse { institutions: AdminInstitutionFull[] }
interface InstitutionDetailResponse { institution: AdminInstitutionFull }

function statusTone(status: string): 'lime' | 'amber' | 'coral' {
  if (status === 'approved') return 'lime';
  if (status === 'suspended') return 'coral';
  return 'amber';
}

function VerificationModal({ institutionId, onClose, onChanged }: { institutionId: number | null; onClose: () => void; onChanged: () => void }) {
  const { toast } = useToast();
  const { data, loading, error, refresh } = useResource<InstitutionDetailResponse>(institutionId ? `/api/admin/institutions/${institutionId}` : null);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    if (data?.institution) setNotes(data.institution.verificationNotes || '');
  }, [data?.institution.id]);

  async function act(key: string, path: string, body: Record<string, unknown>, message: string) {
    if (!institutionId) return;
    setBusy(key);
    try {
      await api(path, { method: 'POST', body });
      toast({ title: message, message: 'The institution users were notified by email.', tone: 'success' });
      refresh(); onChanged();
    } catch (err) {
      toast({ title: 'Action failed', message: errorMessage(err), tone: 'error' });
    } finally { setBusy(''); }
  }

  async function toggleContact(contactId: number, approved: boolean, name: string) {
    if (!institutionId) return;
    setBusy(`contact:${contactId}`);
    try {
      await api(`/api/admin/institutions/${institutionId}/contacts/${contactId}`, { method: 'PATCH', body: { approved } });
      toast({ title: approved ? 'Contact approved' : 'Contact approval removed', message: name, tone: 'success' });
      refresh();
    } catch (err) {
      toast({ title: 'Action failed', message: errorMessage(err), tone: 'error' });
    } finally { setBusy(''); }
  }

  const inst = data?.institution;

  return (
    <Modal
      open={institutionId !== null}
      onClose={onClose}
      eyebrow={inst ? `Verification · ${inst.approvalStatus}` : 'Verification'}
      title={inst?.name || 'Institution review'}
      description={inst ? `${inst.legalName || inst.name} · ${inst.type} · ${inst.city || inst.country || 'Zambia'}` : undefined}
      size="lg"
      footer={<Button variant="outline" size="sm" onClick={onClose}>Close</Button>}
    >
      {loading && !inst ? <CardSkeleton /> : error && !inst ? <ErrorPanel message={error.message} onRetry={refresh} /> : inst ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={statusTone(inst.approvalStatus)} dot>{inst.approvalStatus}</Badge>
            <Badge tone={inst.verified ? 'lime' : 'neutral'}>{inst.verified ? 'Verified' : 'Not verified'}</Badge>
            {inst.submittedAt ? <span className="text-[11px] font-semibold text-faint">Submitted {dateTime(inst.submittedAt)}</span> : null}
            {inst.reviewedAt ? <span className="text-[11px] font-semibold text-faint">Reviewed {dateShort(inst.reviewedAt)}</span> : null}
          </div>

          <div className="grid gap-px overflow-hidden rounded-[6px] border border-line bg-[var(--line)] sm:grid-cols-2">
            {[
              ['Legal name', inst.legalName || '—'],
              ['Registration no.', inst.registrationNo || '—'],
              ['Lending licence', inst.licenseNo || '—'],
              ['Tax ID (TPIN)', inst.taxId || '—'],
              ['Website', inst.website || '—'],
              ['Country / city', `${inst.country || '—'}${inst.city ? ` · ${inst.city}` : ''}`],
              ['Contact email', inst.contactEmail || '—'],
              ['Contact phone', inst.contactPhone || '—'],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface px-3.5 py-2.5">
                <p className="text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-faint">{label}</p>
                <p className="mt-0.5 break-words text-[12.5px] font-bold text-fg">{value}</p>
              </div>
            ))}
          </div>
          {inst.address ? <p className="text-[12px] font-medium text-muted"><strong className="text-fg">Address:</strong> {inst.address}</p> : null}
          {inst.suspendedReason ? <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-2.5 text-[12px] font-bold text-danger-fg">Suspended: {inst.suspendedReason}</p> : null}

          <div>
            <p className="label">Requirements</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {inst.requirements.map((item) => (
                <li key={item.key} className="flex items-center gap-2 rounded-[6px] border border-line px-3 py-2 text-[12px] font-bold text-fg">
                  <span className={`h-2 w-2 rounded-full ${item.met ? 'bg-lime' : 'bg-amber'}`} aria-hidden="true" /> {item.label}
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="label">Contact persons</p>
            {inst.contacts.length === 0 ? <p className="text-[12px] font-medium text-muted">No contact person listed.</p> : (
              <ul className="space-y-2">
                {inst.contacts.map((person) => (
                  <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-extrabold text-fg">{person.name} {person.roleTitle ? <span className="font-semibold text-muted">· {person.roleTitle}</span> : null}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-faint">{person.email || 'No email'}{person.phone ? ` · ${person.phone}` : ''}{person.idNumber ? ` · ID ${person.idNumber}` : ''}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone={person.approved ? 'lime' : 'amber'} dot>{person.approved ? 'Approved' : 'Pending'}</Badge>
                      <Button size="xs" variant={person.approved ? 'outline' : 'primary'} loading={busy === `contact:${person.id}`} onClick={() => void toggleContact(person.id, !person.approved, person.name)}>
                        {person.approved ? 'Remove approval' : 'Approve contact'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="label">Verification documents</p>
            {inst.documents.length === 0 ? <p className="text-[12px] font-medium text-muted">No verification documents uploaded.</p> : (
              <ul className="space-y-2">
                {inst.documents.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-extrabold text-fg">{doc.title}</p>
                      <p className="text-[10.5px] font-semibold text-faint">{doc.kind.replace('_', ' ')} · {doc.originalName} · scanned {doc.scanStatus} · {dateShort(doc.createdAt)}</p>
                    </div>
                    <a href={`/api/institution-documents/${doc.id}/file`} target="_blank" rel="noreferrer" className="btn btn-outline btn-xs">View file</a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[10px] border border-line p-4">
            <p className="label">Review decision</p>
            <Field label="Review notes" htmlFor="verification-notes" hint="Shared with the lender and kept in the audit trail.">
              <TextArea id="verification-notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="What did you check? What is missing?" maxLength={500} />
            </Field>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="lime" size="sm" icon={<BadgeCheck size={14} />} loading={busy === 'verify'} disabled={inst.verified} onClick={() => void act('verify', `/api/admin/institutions/${inst.id}/review`, { verified: true, notes }, 'Institution verified')}>Approve and verify</Button>
              <Button variant="outline" size="sm" loading={busy === 'unverify'} disabled={!inst.verified} onClick={() => void act('unverify', `/api/admin/institutions/${inst.id}/review`, { verified: false, notes }, 'Verification removed')}>Do not verify</Button>
            </div>

            <div className="mt-4 border-t border-line pt-4">
              <Field label="Suspension reason" htmlFor="verification-suspend" hint="Suspension signs out all institution users at once.">
                <TextArea id="verification-suspend" rows={2} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: suspected fraudulent licence document." maxLength={240} />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                {inst.approvalStatus === 'suspended' ? (
                  <Button variant="primary" size="sm" icon={<RefreshCw size={13} />} loading={busy === 'reactivate'} onClick={() => void act('reactivate', `/api/admin/institutions/${inst.id}/reactivate`, {}, 'Institution reactivated')}>Reactivate institution</Button>
                ) : (
                  <Button variant="danger" size="sm" icon={<ShieldOff size={14} />} loading={busy === 'suspend'} disabled={!reason.trim()} onClick={() => void act('suspend', `/api/admin/institutions/${inst.id}/suspend`, { reason: reason.trim() }, 'Institution suspended')}>Suspend institution</Button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function VerificationPage() {
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q);
  const [status, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const path = `/api/admin/institutions${buildQuery({ q: debouncedQ, status: status === 'suspended' ? 'unverified' : status })}`;
  const { data, loading, error, refresh } = useResource<InstitutionsResponse>(path);

  const institutions = (data?.institutions || []).filter((inst) => {
    if (status === 'suspended') return Boolean(inst.suspendedAt);
    if (status === 'approved') return inst.verified && !inst.suspendedAt;
    if (status === 'pending') return !inst.verified && !inst.suspendedAt;
    return true;
  });

  return (
    <div>
      <PageHeader
        eyebrow="Lender verification"
        title="Institution reviews"
        description="Check business identity, licence, and approved contact persons. Approve verified lenders, suspend fraud risk, and keep an audit trail."
        actions={<Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>Refresh</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search institution name..." className="w-full sm:w-[300px]" />
        <select aria-label="Filter verification status" className="input h-[38px] w-auto" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">All institutions</option>
          <option value="approved">Approved</option>
          <option value="pending">Pending review</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {loading && !data ? <CardSkeleton /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : institutions.length === 0 ? (
        <EmptyState icon={Building2} title="No institutions match" description="Change the search or filters to see lender applications." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {institutions.map((inst) => {
            const approval = inst.suspendedAt ? 'suspended' : inst.verified ? 'approved' : 'pending';
            return (
              <article key={inst.id} className="flex flex-col rounded-[10px] border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar name={inst.initials || inst.name} accent={inst.accent} size={40} square />
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-extrabold tracking-[-0.02em] text-fg">{inst.name}</p>
                      <p className="truncate text-[11px] font-semibold text-faint">{inst.type} · {inst.usersCount} user{inst.usersCount === 1 ? '' : 's'}</p>
                    </div>
                  </div>
                  <Badge tone={statusTone(approval)} dot>{approval}</Badge>
                </div>
                <p className="mt-3 text-[11.5px] font-medium leading-relaxed text-muted">{inst.legalName || inst.tagline || 'No legal name submitted yet.'}</p>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-[6px] bg-[var(--input-bg)] p-2.5 text-center">
                  <div><p className="text-[9px] font-extrabold uppercase tracking-[0.08em] text-faint">Contacts</p><p className="num mt-0.5 text-[14px] font-extrabold text-fg">{inst.contacts.length}</p></div>
                  <div><p className="text-[9px] font-extrabold uppercase tracking-[0.08em] text-faint">Docs</p><p className="num mt-0.5 text-[14px] font-extrabold text-fg">{inst.documents.length}</p></div>
                  <div><p className="text-[9px] font-extrabold uppercase tracking-[0.08em] text-faint">Met</p><p className="num mt-0.5 text-[14px] font-extrabold text-fg">{inst.requirements.filter((r) => r.met).length}/{inst.requirements.length}</p></div>
                </div>
                <p className="mt-2.5 text-[10.5px] font-semibold text-faint">{inst.submittedAt ? `Submitted ${dateShort(inst.submittedAt)}` : 'No submission yet'}{inst.suspendedAt ? ` · Suspended ${dateShort(inst.suspendedAt)}` : ''}</p>
                <Button className="mt-3 w-full" variant="primary" size="sm" icon={<UserCheck size={14} />} onClick={() => setSelectedId(inst.id)}>Review institution</Button>
              </article>
            );
          })}
        </div>
      )}

      <VerificationModal institutionId={selectedId} onClose={() => setSelectedId(null)} onChanged={refresh} />
    </div>
  );
}
