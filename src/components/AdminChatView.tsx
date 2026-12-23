import { useCallback, useEffect, useState } from 'react';
import { Lock, MessageSquare } from 'lucide-react';
import { api, errorMessage } from '../lib/api';
import { dateTime } from '../lib/format';

interface AdminChatThread {
  lenderId: number;
  lender: { id: number; name: string; initials?: string };
  unread: number;
  lastMessageAt: string | null;
}

interface AdminChatMessage {
  id: number;
  senderRole: 'borrower' | 'lender';
  body: string;
  encrypted?: boolean;
  createdAt: string;
  document?: { id: number; title: string; kind: string } | null;
}

interface AdminChatResponse {
  role: string;
  threads: AdminChatThread[];
  activeLenderId: number | null;
  messages: AdminChatMessage[];
  readOnlyReason: string | null;
}

// Read-only deal chat for Vouch operations. Used for safety reports and disputes.
export function AdminChatView({ requestId }: { requestId: number }) {
  const [lenderId, setLenderId] = useState<number | null>(null);
  const [data, setData] = useState<AdminChatResponse | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const query = lenderId ? `?lenderId=${lenderId}` : '';
      const res = await api<AdminChatResponse>(`/api/requests/${requestId}/chat${query}`);
      setData(res);
      setError('');
      if (!lenderId && res.activeLenderId) setLenderId(res.activeLenderId);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [requestId, lenderId]);

  useEffect(() => { void load(); }, [load]);

  if (error && !data) return null;
  if (!data || data.threads.length === 0) return null;

  return (
    <section className="card overflow-hidden" aria-label="Deal chat (read-only)">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5">
        <div className="flex items-center gap-2">
          <MessageSquare size={14} className="text-lime" />
          <h2 className="text-[13.5px] font-extrabold text-fg">Deal chat</h2>
          <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-faint"><Lock size={9} /> Read-only</span>
        </div>
        <button type="button" onClick={() => void load()} className="text-[11px] font-extrabold text-muted transition hover:text-fg">Refresh</button>
      </div>
      <div className="flex flex-wrap gap-1.5 border-b border-line px-4 py-2.5">
        {data.threads.map((thread) => (
          <button
            key={thread.lenderId}
            type="button"
            onClick={() => { setLenderId(thread.lenderId); }}
            className={`rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold transition ${thread.lenderId === data.activeLenderId ? 'border-fg bg-fg text-surface' : 'border-line text-muted hover:text-fg'}`}
          >
            {thread.lender.name}
          </button>
        ))}
      </div>
      <div className="max-h-[300px] space-y-2.5 overflow-y-auto bg-[var(--input-bg)] px-4 py-3.5">
        {data.messages.length === 0 ? (
          <p className="py-4 text-center text-[11.5px] font-medium text-faint">No messages in this thread yet.</p>
        ) : data.messages.map((message) => (
          <div key={message.id} className="rounded-[6px] border border-line bg-surface px-3 py-2">
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-faint">
              {message.senderRole === 'borrower' ? 'Borrower' : 'Lender'} · {dateTime(message.createdAt)}
            </p>
            {message.document ? <p className="mt-1 text-[11.5px] font-bold text-muted">Document: {message.document.title}</p> : null}
            {message.encrypted ? (
              <p className="mt-1 flex items-center gap-1.5 text-[11.5px] font-bold text-muted"><Lock size={11} /> End-to-end encrypted message · only the borrower and lender can read it</p>
            ) : message.body ? (
              <p className="mt-1 whitespace-pre-wrap break-words text-[12px] font-medium leading-relaxed text-fg">{message.body}</p>
            ) : null}
          </div>
        ))}
      </div>
      <p className="border-t border-line px-4 py-2.5 text-[10.5px] font-medium text-faint">
        Operators can read plain messages but cannot send messages. Encrypted messages are locked and visible only to the borrower and lender. Opening this panel is recorded in the audit trail.
      </p>
    </section>
  );
}
