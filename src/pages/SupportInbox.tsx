import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowUpRight, Clock, LifeBuoy, MessageSquare, RefreshCw, Send, Star, StickyNote, User,
} from 'lucide-react';
import {
  Avatar, Badge, Button, CardSkeleton, EmptyState, ErrorPanel, PageHeader, SearchInput, TextArea, cn,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { api, buildQuery, errorMessage, useDebouncedValue, useResource } from '../lib/api';
import { dateTime, timeAgo } from '../lib/format';
import type { AdminSupportConversation, AdminSupportListResponse, AdminSupportMessage } from '../lib/types';

const STATUS_OPTIONS = ['open', 'awaiting_user', 'resolved', 'closed'];
const PRIORITY_OPTIONS = ['low', 'normal', 'high', 'urgent'];
const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  awaiting_user: 'Awaiting user',
  resolved: 'Resolved',
  closed: 'Closed',
};

const CANNED_REPLIES: { label: string; body: string }[] = [
  {
    label: 'Greeting',
    body: 'Hi there,\n\nThanks for reaching out to Vouch Support. I am looking into this now and will come back to you shortly.',
  },
  {
    label: 'Need more detail',
    body: 'Thanks for the details. To help us check this faster, please send the request reference (VCH-…), the date and time it happened, and a screenshot if you have one.',
  },
  {
    label: 'Document access',
    body: 'Lenders can open request documents only during the 15-minute first look they claim, after bidding opens, or as the winning lender after you accept their offer. If a document will not open, tell us the request reference and the file title.',
  },
  {
    label: 'Closing step',
    body: 'Please open the funded request and complete each item on the closing checklist: borrower identity check and signature first, then the winning lender signature and proof of funding. Tell us which step is blocked and what message you see.',
  },
  {
    label: 'Resolved',
    body: 'This should be sorted now. I am marking the conversation as resolved. If anything still needs attention, reply here and it will reopen automatically.',
  },
];

function statusTone(status: string): 'amber' | 'sky' | 'coral' | 'lime' | 'neutral' {
  if (status === 'open') return 'amber';
  if (status === 'awaiting_user') return 'sky';
  if (status === 'resolved') return 'lime';
  if (status === 'closed') return 'neutral';
  return 'neutral';
}

function roleLabel(role?: string) {
  if (role === 'borrower') return 'Borrower';
  if (role === 'lender') return 'Lender';
  return role || 'User';
}

interface DetailResponse {
  conversation: AdminSupportConversation;
  messages: AdminSupportMessage[];
}

function ConversationThread({
  conversationId,
  onChanged,
  onBack,
}: {
  conversationId: number;
  onChanged: () => void;
  onBack?: () => void;
}) {
  const { toast } = useToast();
  const [detail, setDetail] = useState<DetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState('');
  const [showCanned, setShowCanned] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messagesCountRef = useRef(0);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await api<DetailResponse>(`/api/admin/support-chat/conversations/${conversationId}`);
      setDetail(res);
      setError('');
    } catch (err) {
      if (!silent) setError(errorMessage(err));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => {
    setDetail(null);
    setReply('');
    setInternal(false);
    setShowCanned(false);
    messagesCountRef.current = 0;
    void load(false);
  }, [conversationId, load]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    const count = detail?.messages.length || 0;
    if (count > messagesCountRef.current && scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
    messagesCountRef.current = count;
  }, [detail?.messages.length]);

  async function sendReply(event?: FormEvent) {
    event?.preventDefault();
    const body = reply.trim();
    if (!body || busy) return;
    setBusy('reply');
    try {
      const res = await api<{ message: AdminSupportMessage; conversation: AdminSupportConversation }>(
        `/api/admin/support-chat/conversations/${conversationId}/messages`,
        { method: 'POST', body: { body, internal } }
      );
      setDetail((current) => current ? {
        conversation: res.conversation,
        messages: current.messages.some((m) => m.id === res.message.id) ? current.messages : [...current.messages, res.message],
      } : current);
      setReply('');
      setShowCanned(false);
      onChanged();
      toast({
        title: internal ? 'Internal note saved' : 'Reply sent',
        message: internal ? 'Only Vouch operations can see this note.' : 'The user gets an in-app alert and an email.',
        tone: 'success',
      });
    } catch (err) {
      toast({ title: 'Could not send', message: errorMessage(err), tone: 'error' });
    } finally {
      setBusy('');
    }
  }

  async function updateConversation(patch: { status?: string; priority?: string }, successTitle: string) {
    if (!detail) return;
    setBusy('patch');
    try {
      const res = await api<{ conversation: AdminSupportConversation }>(`/api/admin/support-chat/conversations/${conversationId}`, {
        method: 'PATCH',
        body: patch,
      });
      setDetail((current) => current ? { ...current, conversation: res.conversation } : current);
      onChanged();
      toast({ title: successTitle, message: 'The conversation was updated.', tone: 'success' });
    } catch (err) {
      toast({ title: 'Could not update', message: errorMessage(err), tone: 'error' });
    } finally {
      setBusy('');
    }
  }

  if (loading && !detail) return <CardSkeleton count={1} />;
  if (error && !detail) return <ErrorPanel message={error} onRetry={() => void load(false)} />;
  if (!detail) return null;

  const conv = detail.conversation;
  const canReply = conv.status !== 'closed';

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Conversation header */}
      <div className="shrink-0 border-b border-line px-4 py-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            {onBack ? (
              <button type="button" onClick={onBack} className="mt-0.5 text-[11.5px] font-extrabold text-muted transition hover:text-fg lg:hidden">
                ← Back
              </button>
            ) : null}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-[15px] font-extrabold tracking-[-0.025em] text-fg">{conv.subject}</h2>
                <Badge tone={statusTone(conv.status)} dot>{STATUS_LABEL[conv.status] || conv.status}</Badge>
                {conv.rating ? (
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-muted" title={conv.ratingComment || undefined}>
                    <Star size={11} className="fill-lime text-lime" /> {conv.rating}/5
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-[11px] font-bold text-faint">
                {conv.ref} · {conv.categoryLabel} · opened {dateTime(conv.createdAt)}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Conversation status"
              className="input h-8 w-auto py-1 text-[11.5px] font-bold"
              value={conv.status}
              disabled={busy === 'patch'}
              onChange={(event) => void updateConversation({ status: event.target.value }, 'Status updated')}
            >
              {STATUS_OPTIONS.map((value) => <option key={value} value={value}>{STATUS_LABEL[value]}</option>)}
            </select>
            <select
              aria-label="Conversation priority"
              className="input h-8 w-auto py-1 text-[11.5px] font-bold"
              value={conv.priority}
              disabled={busy === 'patch'}
              onChange={(event) => void updateConversation({ priority: event.target.value }, 'Priority updated')}
            >
              {PRIORITY_OPTIONS.map((value) => <option key={value} value={value}>{value} priority</option>)}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2 text-[11px] font-semibold text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Avatar name={conv.userName || 'User'} size={20} />
            <span className="font-extrabold text-fg">{conv.userName}</span>
            <span className="text-faint">· {roleLabel(conv.userRole)}{conv.institutionName ? ` · ${conv.institutionName}` : ''}</span>
          </span>
          <span className="inline-flex items-center gap-1"><User size={11} /> {conv.userEmail}</span>
          {conv.contextPage ? (
            <span className="inline-flex items-center gap-1"><ArrowUpRight size={11} /> Page: <code className="font-mono text-[10.5px]">{conv.contextPage}</code></span>
          ) : null}
        </div>
        {conv.ratingComment ? (
          <p className="mt-2 rounded-[6px] border border-line px-3 py-2 text-[11.5px] font-medium text-muted">
            <span className="font-extrabold text-fg">User rating note:</span> {conv.ratingComment}
          </p>
        ) : null}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--input-bg)] px-4 py-4" aria-live="polite">
        {detail.messages.length === 0 ? (
          <p className="py-8 text-center text-[12px] font-medium text-faint">No messages yet.</p>
        ) : detail.messages.map((message) => {
          if (message.senderRole === 'system') {
            return (
              <p key={message.id} className="mx-auto w-fit rounded-full bg-[var(--hover)] px-3 py-1 text-center text-[10.5px] font-bold text-faint">
                {message.body} · {timeAgo(message.createdAt)}
              </p>
            );
          }
          const fromAdmin = message.senderRole === 'admin';
          return (
            <div key={message.id} className={cn('flex', fromAdmin ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[82%] rounded-[10px] border px-3.5 py-2.5',
                  message.internal
                    ? 'border-warn-border bg-warn-bg text-warn-fg'
                    : fromAdmin
                      ? 'border-line bg-surface text-fg'
                      : 'border-line bg-surface text-fg'
                )}
              >
                <div className="flex items-center gap-2">
                  <p className="flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.09em] opacity-70">
                    {message.internal ? <StickyNote size={10} /> : null}
                    {message.internal ? 'Internal note · staff only' : fromAdmin ? `Vouch Support · ${message.senderName}` : `${conv.userName} · ${roleLabel(conv.userRole)}`}
                  </p>
                  <span className="inline-flex items-center gap-1 text-[9.5px] font-bold text-faint" title={dateTime(message.createdAt)}>
                    <Clock size={9} /> {timeAgo(message.createdAt)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-[12.5px] font-medium leading-relaxed">{message.body}</p>
              </div>
            </div>
          );
        })}
        {conv.status === 'resolved' ? (
          <p className="mx-auto w-fit rounded-full bg-mint-bg px-3 py-1 text-center text-[10.5px] font-extrabold text-mint-fg">
            Resolved · the user can reply to reopen
          </p>
        ) : null}
      </div>

      {/* Composer */}
      <div className="shrink-0 border-t border-line bg-surface px-4 py-3.5">
        {!canReply ? (
          <p className="rounded-[6px] border border-line bg-[var(--input-bg)] px-3 py-2.5 text-[12px] font-medium text-muted">
            This conversation is closed. Change the status to Open or Awaiting user before replying.
          </p>
        ) : (
          <form onSubmit={(event) => void sendReply(event)} className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="group" aria-label="Reply type">
                <button
                  type="button"
                  onClick={() => setInternal(false)}
                  className={cn(
                    'rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition',
                    !internal ? 'bg-fg text-surface' : 'text-muted hover:text-fg'
                  )}
                  aria-pressed={!internal}
                >
                  Reply to user
                </button>
                <button
                  type="button"
                  onClick={() => setInternal(true)}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition',
                    internal ? 'bg-warn-bg text-warn-fg' : 'text-muted hover:text-fg'
                  )}
                  aria-pressed={internal}
                >
                  <StickyNote size={11} /> Internal note
                </button>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCanned((value) => !value)}
                  className="rounded-full border border-line px-2.5 py-1 text-[10.5px] font-extrabold text-muted transition hover:border-strong hover:text-fg"
                  aria-expanded={showCanned}
                >
                  Quick replies
                </button>
                {showCanned ? (
                  <div className="absolute right-0 top-full z-30 mt-1.5 w-[260px] overflow-hidden rounded-[8px] border border-line bg-surface shadow-[var(--shadow-lift)]">
                    {CANNED_REPLIES.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => { setReply(item.body); setShowCanned(false); }}
                        className="block w-full border-b border-line px-3 py-2 text-left text-[11.5px] font-bold text-fg transition last:border-b-0 hover:bg-[var(--hover)]"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
            <TextArea
              aria-label={internal ? 'Internal note' : 'Reply to user'}
              rows={3}
              value={reply}
              onChange={(event) => setReply(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault();
                  void sendReply();
                }
              }}
              placeholder={internal ? 'Write an internal note for Vouch operations. The user cannot see this.' : 'Write a clear reply. It appears in the user’s support chat and sends an email alert.'}
              maxLength={2000}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-faint">Ctrl/⌘ + Enter sends · {reply.length}/2000</span>
              <Button
                type="submit"
                variant={internal ? 'outline' : 'primary'}
                size="sm"
                loading={busy === 'reply'}
                icon={internal ? <StickyNote size={13} /> : <Send size={13} />}
                disabled={!reply.trim()}
              >
                {internal ? 'Save internal note' : 'Send reply'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function SupportInboxPage() {
  const [q, setQ] = useState('');
  const debouncedQ = useDebouncedValue(q);
  const [status, setStatus] = useState('open');
  const [priority, setPriority] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const path = `/api/admin/support-chat/conversations${buildQuery({ q: debouncedQ, status, priority })}`;
  const { data, loading, error, refresh } = useResource<AdminSupportListResponse>(path);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, 8000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const conversations = data?.conversations || [];

  const tabs: { value: string; label: string; count?: number }[] = [
    { value: '', label: 'All', count: data?.counts.total },
    { value: 'open', label: 'Open', count: data?.counts.open },
    { value: 'awaiting_user', label: 'Awaiting user', count: data?.counts.awaiting_user },
    { value: 'resolved', label: 'Resolved', count: data?.counts.resolved },
    { value: 'closed', label: 'Closed', count: data?.counts.closed },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Customer support"
        title="Support inbox"
        description="Live chats from borrowers and lenders. Reply here to reach the user in their support bubble, by in-app alert and by email. Use internal notes for staff-only context."
        actions={
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={refresh}>
            Refresh
          </Button>
        }
      />

      {data ? (
        <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-line bg-[var(--line)] sm:grid-cols-5">
          {[
            ['All conversations', data.counts.total],
            ['Open', data.counts.open],
            ['Awaiting user', data.counts.awaiting_user],
            ['Resolved', data.counts.resolved],
            ['Unread messages', data.unreadTotal],
          ].map(([label, value]) => (
            <div key={String(label)} className="bg-surface p-3.5">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-faint">{label}</p>
              <p className="num mt-1.5 text-[23px] font-extrabold tracking-[-0.04em] text-fg">{value}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Filter conversations by status">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              onClick={() => setStatus(tab.value)}
              className={cn('filter-pill', status === tab.value && '!bg-fg !text-surface')}
            >
              {tab.label}
              {typeof tab.count === 'number' ? <span className="opacity-60">{tab.count}</span> : null}
            </button>
          ))}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="Search reference, subject, user, email..." className="w-full sm:ml-auto sm:w-[280px]" />
        <select aria-label="Filter by priority" className="input h-[38px] w-auto" value={priority} onChange={(event) => setPriority(event.target.value)}>
          <option value="">All priorities</option>
          {PRIORITY_OPTIONS.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Inbox list */}
        <section className={cn('card-flat flex min-h-[420px] flex-col overflow-hidden lg:max-h-[calc(100vh-270px)]', selectedId ? 'hidden lg:flex' : 'flex')} aria-label="Support conversations">
          {loading && !data ? <CardSkeleton count={1} /> : error && !data ? <ErrorPanel message={error.message} onRetry={refresh} /> : conversations.length === 0 ? (
            <EmptyState
              icon={LifeBuoy}
              title={data?.counts.total ? 'No conversations match these filters' : 'No support conversations yet'}
              description={data?.counts.total ? 'Change the status, priority or search text.' : 'When a borrower or lender sends a message from the support bubble, it lands here.'}
            />
          ) : (
            <ul className="min-h-0 flex-1 divide-y divide-[var(--line)] overflow-y-auto">
              {conversations.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={cn(
                      'flex w-full items-start gap-3 px-3.5 py-3 text-left transition hover:bg-[var(--hover)]',
                      item.id === selectedId ? 'bg-[var(--hover)]' : ''
                    )}
                    aria-current={item.id === selectedId ? 'true' : undefined}
                  >
                    <span className="relative mt-0.5">
                      <Avatar name={item.userName || 'User'} size={34} />
                      {item.priority === 'urgent' || item.priority === 'high' ? (
                        <span className={cn('absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-surface', item.priority === 'urgent' ? 'bg-coral' : 'bg-amber')} aria-hidden="true" />
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[12.5px] font-extrabold text-fg">{item.userName}</span>
                        <span className="shrink-0 text-[10px] font-bold text-faint">{timeAgo(item.updatedAt)}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5">
                        <span className="truncate text-[11.5px] font-bold text-muted">{item.subject}</span>
                        {item.unread > 0 ? (
                          <span className="flex h-[17px] min-w-[17px] shrink-0 items-center justify-center rounded-full bg-coral px-1 text-[9.5px] font-extrabold text-ink">{item.unread}</span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] font-medium text-faint">
                        {item.lastMessageRole === 'admin' ? 'You: ' : ''}{item.lastMessagePreview || 'No messages yet'}
                      </span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <Badge tone={statusTone(item.status)} dot>{STATUS_LABEL[item.status] || item.status}</Badge>
                        <span className="text-[9.5px] font-bold uppercase tracking-[0.07em] text-faint">{item.ref} · {roleLabel(item.userRole)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Thread */}
        <section
          className={cn(
            'card-flat flex min-h-[520px] flex-col overflow-hidden lg:max-h-[calc(100vh-270px)]',
            selectedId ? 'flex' : 'hidden lg:flex'
          )}
          aria-label="Conversation thread"
        >
          {selectedId ? (
            <ConversationThread
              conversationId={selectedId}
              onChanged={refresh}
              onBack={() => setSelectedId(null)}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center">
              <EmptyState
                icon={MessageSquare}
                title="Select a conversation"
                description="Pick a chat on the left to read the messages, check the user context and reply."
              />
            </div>
          )}
        </section>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-[6px] border border-line px-3.5 py-3 text-[11.5px] font-medium text-muted">
        <LifeBuoy size={15} className="mt-0.5 shrink-0" />
        Replies notify the user in their support bubble, as an in-app alert and by email. Internal notes are never shown to the user. All replies and status changes are written to the audit trail.
      </div>
    </div>
  );
}
