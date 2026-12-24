import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Bell,
  Check,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorPanel,
  Field,
  InlineNote,
  Modal,
  PageHeader,
  Skeleton,
  cn,
} from '../components/ui';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, errorMessage, useResource } from '../lib/api';
import { BannerManagerPanel, FeatureFlagsPanel } from '../components/SystemOps';
import { dateShort, timeAgo } from '../lib/format';
import type { Admin } from '../lib/types';

interface AdminsResponse {
  admins: Admin[];
}

type Audience = 'all' | 'borrowers' | 'lenders';
type NoticeTone = 'info' | 'error' | 'success';

const AUDIENCES: { value: Audience; label: string; short: string }[] = [
  { value: 'all', label: 'All users', short: 'every active borrower and lender' },
  { value: 'borrowers', label: 'Borrowers', short: 'active borrower accounts' },
  { value: 'lenders', label: 'Lenders', short: 'active lender accounts' },
];

export default function SettingsPage() {
  const { admin, logout } = useAdminAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const adminsResource = useResource<AdminsResponse>('/api/admin/admins');
  const admins = adminsResource.data?.admins ?? [];

  // Change password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Add operator
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [addError, setAddError] = useState('');
  const [adding, setAdding] = useState(false);

  // Announcement
  const [audience, setAudience] = useState<Audience>('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [sending, setSending] = useState(false);

  const [signingOut, setSigningOut] = useState(false);

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (savingPassword) return;
    setPasswordError('');
    setPasswordSuccess('');
    if (!currentPassword || !newPassword) {
      setPasswordError('Enter your current password and a new password.');
      return;
    }
    if (newPassword.length < 10) {
      setPasswordError('Use at least 10 characters for the new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choose a new password that is different from your current one.');
      return;
    }
    setSavingPassword(true);
    try {
      await api('/api/admin/account/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated. Your other operator sessions were signed out.');
      toast({ title: 'Password updated', message: 'Use your new password the next time you sign in.' });
    } catch (err) {
      setPasswordError(errorMessage(err) || 'Your password could not be changed.');
    } finally {
      setSavingPassword(false);
    }
  };

  const openAddOperator = () => {
    setNewName('');
    setNewEmail('');
    setNewAdminPassword('');
    setAddError('');
    setAddOpen(true);
  };

  const closeAddOperator = () => {
    if (adding) return;
    setAddOpen(false);
  };

  const addOperator = async () => {
    if (adding) return;
    setAddError('');
    if (newName.trim().length < 2) {
      setAddError('Enter the operator’s full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim())) {
      setAddError('Enter a valid email address for the operator.');
      return;
    }
    if (newAdminPassword.length < 10) {
      setAddError('Use at least 10 characters for the operator password.');
      return;
    }
    setAdding(true);
    try {
      const result = await api<{ admin: Admin }>('/api/admin/admins', {
        method: 'POST',
        body: { name: newName.trim(), email: newEmail.trim(), password: newAdminPassword },
      });
      toast({
        title: 'Operator added',
        message: `${result.admin.name} can now sign in at the admin portal with ${result.admin.email}.`,
      });
      setAddOpen(false);
      adminsResource.refresh();
    } catch (err) {
      setAddError(errorMessage(err) || 'The operator could not be added.');
    } finally {
      setAdding(false);
    }
  };

  const sendAnnouncement = async (event: FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setAnnouncementError('');
    if (!title.trim()) {
      setAnnouncementError('Add a short title for the announcement.');
      return;
    }
    if (!message.trim()) {
      setAnnouncementError('Write the message you want users to receive.');
      return;
    }
    setSending(true);
    try {
      const result = await api<{ ok: boolean; recipients: number }>('/api/admin/announcements', {
        method: 'POST',
        body: { audience, title: title.trim(), body: message.trim() },
      });
      const label = AUDIENCES.find((item) => item.value === audience)?.label.toLowerCase() || 'users';
      toast({
        title: 'Announcement sent',
        message:
          result.recipients === 0
            ? `There are no active ${label === 'all users' ? 'users' : label} to notify right now.`
            : `Delivered to ${result.recipients} active ${result.recipients === 1 ? 'account' : 'accounts'} in the Vouch notification inbox.`,
      });
      setTitle('');
      setMessage('');
    } catch (err) {
      setAnnouncementError(errorMessage(err) || 'The announcement could not be sent.');
    } finally {
      setSending(false);
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast({ title: 'Signed out', message: 'Your operator session is closed.', tone: 'info' });
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  const selectedAudience = AUDIENCES.find((item) => item.value === audience) || AUDIENCES[0];

  return (
    <div>
      <PageHeader
        eyebrow="Console administration"
        title="Settings"
        description="Manage your operator account, console access, and messages to the Vouch community."
      />

      <div className="mb-4 grid gap-4 xl:grid-cols-2">
        <FeatureFlagsPanel />
        <BannerManagerPanel />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <div className="space-y-4">
          <section className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3.5">
                <Avatar name={admin?.name || 'Admin'} size={46} />
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-extrabold tracking-[-0.025em] text-fg">{admin?.name}</p>
                  <p className="truncate text-[12px] font-medium text-muted">{admin?.email}</p>
                </div>
              </div>
              <Badge tone="violet">Operator</Badge>
            </div>
            <p className="mt-3 text-[11.5px] font-medium text-faint">
              Operator since {admin?.createdAt ? dateShort(admin.createdAt) : '—'}
              {admin?.createdAt ? ` · ${timeAgo(admin.createdAt)}` : ''}
            </p>

            <div className="my-5 divider" />

            <div>
              <div className="flex items-center gap-2">
                <KeyRound size={14} className="text-muted" />
                <h2 className="text-[14px] font-extrabold tracking-[-0.02em] text-fg">Change password</h2>
              </div>
              <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
                Use a strong password with at least 10 characters. Changing it signs out your other operator sessions.
              </p>

              <form onSubmit={changePassword} className="mt-4 space-y-3.5" noValidate>
                <Field label="Current password" htmlFor="current-password">
                  <div className="relative">
                    <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
                    <input
                      id="current-password"
                      type="password"
                      autoComplete="current-password"
                      className="input h-11 pl-9"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      disabled={savingPassword}
                    />
                  </div>
                </Field>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="New password" htmlFor="new-password">
                    <input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      className="input h-11"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="At least 10 characters"
                      disabled={savingPassword}
                    />
                  </Field>
                  <Field label="Confirm new password" htmlFor="confirm-password">
                    <input
                      id="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      className="input h-11"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Repeat new password"
                      disabled={savingPassword}
                    />
                  </Field>
                </div>

                {passwordError ? <InlineNote tone="coral">{passwordError}</InlineNote> : null}
                {passwordSuccess ? (
                  <InlineNote tone="lime" icon={<Check size={14} />}>
                    {passwordSuccess}
                  </InlineNote>
                ) : null}

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="sm" loading={savingPassword} icon={<KeyRound size={13} />}>
                    Update password
                  </Button>
                </div>
              </form>
            </div>
          </section>

          <section className="card overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <div className="flex items-center gap-2">
                  <Users size={14} className="text-muted" />
                  <h2 className="text-[14px] font-extrabold tracking-[-0.02em] text-fg">Operators</h2>
                </div>
                <p className="mt-1 text-[12px] font-medium text-muted">People who can sign in to this operations console.</p>
              </div>
              <Button variant="outline" size="sm" icon={<UserPlus size={13} />} onClick={openAddOperator}>
                Add operator
              </Button>
            </div>

            {adminsResource.loading && !adminsResource.data ? (
              <div className="space-y-3 p-4 sm:p-5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : adminsResource.error && !adminsResource.data ? (
              <ErrorPanel message={adminsResource.error.message} onRetry={adminsResource.refresh} compact />
            ) : admins.length === 0 ? (
              <EmptyState icon={ShieldCheck} compact title="No operators found" description="Operator accounts will be listed here." />
            ) : (
              <ul className="divide-y divide-[var(--line)]">
                {admins.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <Avatar name={item.name} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 truncate text-[13px] font-extrabold text-fg">
                        {item.name}
                        {item.id === admin?.id ? <Badge tone="lime">You</Badge> : null}
                      </p>
                      <p className="truncate text-[11.5px] font-medium text-faint">
                        {item.email} · joined {dateShort(item.createdAt)}
                      </p>
                    </div>
                    <ShieldCheck size={15} className="shrink-0 text-faint" aria-hidden="true" />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4 sm:p-5">
            <h2 className="text-[14px] font-extrabold tracking-[-0.02em] text-fg">Console preferences</h2>
            <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
              Appearance is saved on this browser. The operations console still starts in dark mode by default on new devices.
            </p>
            <div className="mt-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex rounded-full border border-line bg-[var(--input-bg)] p-1" role="group" aria-label="Appearance">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-extrabold transition"
                  style={theme === 'dark' ? { background: 'var(--fg)', color: 'var(--canvas)' } : { color: 'var(--muted)' }}
                  onClick={() => setTheme('dark')}
                  aria-pressed={theme === 'dark'}
                >
                  <Moon size={12} />
                  Dark
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-extrabold transition"
                  style={theme === 'light' ? { background: 'var(--fg)', color: 'var(--canvas)' } : { color: 'var(--muted)' }}
                  onClick={() => setTheme('light')}
                  aria-pressed={theme === 'light'}
                >
                  <Sun size={12} />
                  Light
                </button>
              </div>
              <a href="https://vouch-seven-phi.vercel.app" target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
                Open Vouch marketplace
                <ArrowUpRight size={13} />
              </a>
            </div>
            <div className="my-4 divider" />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11.5px] font-medium text-muted">End this operator session on this device.</p>
              <Button variant="danger-soft" size="sm" icon={<LogOut size={13} />} loading={signingOut} onClick={signOut}>
                Sign out
              </Button>
            </div>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-5">
              <div>
                <div className="flex items-center gap-2">
                  <Megaphone size={14} className="text-muted" />
                  <h2 className="text-[14px] font-extrabold tracking-[-0.02em] text-fg">Send an announcement</h2>
                </div>
                <p className="mt-1 text-[12px] font-medium leading-relaxed text-muted">
                  Delivered instantly to the Vouch notification inbox. Suspended users and operators are excluded.
                </p>
              </div>
              <Badge tone="sky">Broadcast</Badge>
            </div>

            <form onSubmit={sendAnnouncement} className="space-y-4 p-4 sm:p-5" noValidate>
              <div>
                <span className="label">Audience</span>
                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Announcement audience">
                  {AUDIENCES.map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setAudience(item.value)}
                      className={cn(
                        'rounded-[6px] border px-2.5 py-2.5 text-center text-[12px] font-extrabold transition',
                        audience === item.value
                          ? 'border-lime/50 bg-lime/10 text-fg'
                          : 'border-line bg-[var(--input-bg)] text-muted hover:border-strong hover:text-fg'
                      )}
                      aria-pressed={audience === item.value}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] font-medium text-faint">Will notify {selectedAudience.short}.</p>
              </div>

              <Field label="Title" htmlFor="announcement-title" hint={`${title.length}/90 characters`}>
                <input
                  id="announcement-title"
                  className="input h-11"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={90}
                  placeholder="For example: Scheduled maintenance on Sunday"
                  disabled={sending}
                />
              </Field>

              <Field label="Message" htmlFor="announcement-message" hint={`${message.length}/500 characters`}>
                <textarea
                  id="announcement-message"
                  className="input min-h-[128px]"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={500}
                  placeholder="Write a clear, short update for your users..."
                  disabled={sending}
                />
              </Field>

              <div className="rounded-[8px] border border-line bg-[var(--input-bg)] p-3">
                <p className="eyebrow mb-2 text-faint">Inbox preview</p>
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-muted">
                    <Bell size={13} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-extrabold leading-snug text-fg">{title.trim() || 'Announcement title'}</p>
                    <p className="mt-0.5 whitespace-pre-line break-words text-[11.5px] font-medium leading-relaxed text-muted">
                      {message.trim() || 'Your message will appear like this in the Vouch notification inbox.'}
                    </p>
                    <p className="mt-1 text-[10px] font-bold text-faint">Vouch operations · just now</p>
                  </div>
                </div>
              </div>

              {announcementError ? <InlineNote tone="coral">{announcementError}</InlineNote> : null}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-medium text-faint">This action is recorded in the audit trail.</p>
                <Button type="submit" variant="lime" size="sm" loading={sending} icon={<Send size={13} />}>
                  Send announcement
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>

      <Modal
        open={addOpen}
        onClose={closeAddOperator}
        eyebrow="Console access"
        title="Add an operator"
        description="New operators can sign in immediately with the email and password you set here."
        size="md"
        dismissible={!adding}
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={closeAddOperator} disabled={adding}>
              Cancel
            </Button>
            <Button variant="lime" size="sm" loading={adding} icon={<UserPlus size={14} />} onClick={addOperator}>
              Add operator
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Full name" htmlFor="operator-name">
            <input
              id="operator-name"
              className="input h-11"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              maxLength={80}
              placeholder="For example: Thandiwe Mwale"
              disabled={adding}
              autoFocus
            />
          </Field>
          <Field label="Work email" htmlFor="operator-email">
            <input
              id="operator-email"
              type="email"
              className="input h-11"
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              placeholder="name@vouch.zm"
              disabled={adding}
              autoComplete="off"
            />
          </Field>
          <Field label="Temporary password" htmlFor="operator-password" hint="At least 10 characters. Share it securely and ask them to change it in Settings.">
            <input
              id="operator-password"
              type="text"
              className="input h-11 font-mono"
              value={newAdminPassword}
              onChange={(event) => setNewAdminPassword(event.target.value)}
              maxLength={128}
              placeholder="At least 10 characters"
              disabled={adding}
              autoComplete="off"
            />
          </Field>
          <InlineNote tone="neutral" icon={<ShieldCheck size={14} />}>
            The new operator has full access to requests, documents, lenders, users, and the audit trail. Only add people you trust.
          </InlineNote>
          {addError ? <InlineNote tone="coral">{addError}</InlineNote> : null}
        </div>
      </Modal>
    </div>
  );
}
