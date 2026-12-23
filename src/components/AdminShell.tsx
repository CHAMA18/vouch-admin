import { useCallback, useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  BarChart3,
  Building2,
  ClipboardCheck,
  FileText,
  HandCoins,
  IdCard,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Settings,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { Avatar, cn } from './ui';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { todayLabel } from '../lib/format';
import { api } from '../lib/api';
import { ensureIdentity } from '../lib/e2ee';

const MARKETPLACE_URL = 'https://vouch-seven-phi.vercel.app';
const COLLAPSED_KEY = 'vouch-admin-sidebar-collapsed';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/requests', label: 'Requests', icon: FileText },
      { to: '/offers', label: 'Proposals', icon: HandCoins },
      { to: '/lenders', label: 'Lending institutions', icon: Building2 },
      { to: '/verification', label: 'Verification', icon: BadgeCheck },
      { to: '/identity', label: 'Identity checks', icon: IdCard },
      { to: '/profile-approvals', label: 'Profile approvals', icon: ClipboardCheck },
      { to: '/users', label: 'Users', icon: Users },
      { to: '/disputes', label: 'Disputes', icon: MessageSquare },
      { to: '/support', label: 'Support inbox', icon: LifeBuoy, end: true },
      { to: '/support/report', label: 'Support report', icon: BarChart3 },
      { to: '/growth', label: 'Growth funnel', icon: TrendingUp },
    ],
  },
  {
    label: 'Governance',
    items: [
      { to: '/privacy', label: 'Privacy requests', icon: Trash2 },
      { to: '/reliability', label: 'Reliability', icon: Activity },
      { to: '/audit', label: 'Audit trail', icon: ScrollText },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function sectionLabel(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/requests/')) return 'Requests / Detail';
  if (pathname.startsWith('/requests')) return 'Requests';
  if (pathname.startsWith('/offers')) return 'Proposals';
  if (pathname.startsWith('/lenders')) return 'Lending institutions';
  if (pathname.startsWith('/verification')) return 'Lender verification';
  if (pathname.startsWith('/identity')) return 'Borrower identity checks';
  if (pathname.startsWith('/profile-approvals')) return 'Profile approvals';
  if (pathname.startsWith('/users')) return 'Users';
  if (pathname.startsWith('/disputes')) return 'Disputes';
  if (pathname.startsWith('/support/report')) return 'Support report';
  if (pathname.startsWith('/support')) return 'Support inbox';
  if (pathname.startsWith('/growth')) return 'Growth funnel';
  if (pathname.startsWith('/privacy')) return 'Privacy requests';
  if (pathname.startsWith('/reliability')) return 'Reliability';
  if (pathname.startsWith('/audit')) return 'Audit trail';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Operations';
}

function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { admin, logout } = useAdminAuth();
  const { theme, setTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const [supportUnread, setSupportUnread] = useState(0);
  const [profilePending, setProfilePending] = useState(0);

  useEffect(() => {
    let active = true;
    let streamOpen = false;
    let source: EventSource | null = null;
    const setCount = (value: unknown) => {
      const count = Number(value);
      if (active && Number.isFinite(count)) setSupportUnread(Math.max(0, count));
    };
    const load = async () => {
      try {
        const res = await api<{ unreadTotal: number }>('/api/admin/support-chat/unread');
        setCount(res.unreadTotal);
      } catch { /* keep the last known badge */ }
    };
    const applyUnreadEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadTotal?: number }>).detail;
      if (detail && typeof detail.unreadTotal === 'number') setCount(detail.unreadTotal);
    };
    const connect = () => {
      if (typeof EventSource === 'undefined') return;
      source = new EventSource('/api/admin/support-chat/stream');
      source.onopen = () => {
        streamOpen = true;
        window.dispatchEvent(new CustomEvent('vouch-admin-support-state', { detail: { live: true } }));
      };
      source.onerror = () => {
        streamOpen = false;
        window.dispatchEvent(new CustomEvent('vouch-admin-support-state', { detail: { live: false } }));
      };
      source.addEventListener('ready', (event) => {
        try {
          const detail = JSON.parse((event as MessageEvent).data) as { unreadTotal?: number; openCount?: number };
          setCount(detail.unreadTotal);
          window.dispatchEvent(new CustomEvent('vouch-admin-support-ready', { detail }));
        } catch { /* ignore malformed event */ }
      });
      source.addEventListener('unread', (event) => {
        try {
          const detail = JSON.parse((event as MessageEvent).data) as { unreadTotal?: number; openCount?: number };
          setCount(detail.unreadTotal);
          window.dispatchEvent(new CustomEvent('vouch-admin-support-unread', { detail }));
        } catch { /* ignore malformed event */ }
      });
      source.addEventListener('message', (event) => {
        try {
          const detail = JSON.parse((event as MessageEvent).data);
          setCount(detail.unreadTotal);
          window.dispatchEvent(new CustomEvent('vouch-admin-support-message', { detail }));
        } catch { /* ignore malformed event */ }
      });
    };
    connect();
    void load();
    window.addEventListener('vouch-admin-support-unread', applyUnreadEvent);
    // Light safety net only when the live stream is down.
    const timer = window.setInterval(() => {
      if (!streamOpen && document.visibilityState === 'visible') void load();
    }, 45000);
    const onFocus = () => { if (!streamOpen) void load(); };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      source?.close();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('vouch-admin-support-unread', applyUnreadEvent);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const setCount = (value: unknown) => {
      const count = Number(value);
      if (active && Number.isFinite(count)) setProfilePending(Math.max(0, count));
    };
    const load = async () => {
      try {
        const res = await api<{ pending: number }>('/api/admin/profile-change-requests/count');
        setCount(res.pending);
      } catch { /* keep the last known badge */ }
    };
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ pending?: number }>).detail;
      if (detail && typeof detail.pending === 'number') setCount(detail.pending);
      else void load();
    };
    void load();
    window.addEventListener('vouch-admin-profile-approvals-changed', onChange);
    window.addEventListener('focus', load);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 45000);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener('focus', load);
      window.removeEventListener('vouch-admin-profile-approvals-changed', onChange);
    };
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      toast({ title: 'Signed out', message: 'Your operator session is closed.', tone: 'info' });
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className={cn('relative flex h-full min-h-0 w-full flex-col', collapsed && 'items-center')}>
      <div className={cn('flex w-full items-center pb-5 pt-6', collapsed ? 'justify-center px-0' : 'justify-between px-5')}>
        <Logo to="/" tone="dark" markOnly={collapsed} showAdminTag={!collapsed} />
      </div>

      <div className={cn('min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden pb-4', collapsed ? 'px-4' : 'px-4')}>
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className={collapsed ? 'mb-4' : 'mb-5'}>
            {collapsed ? (
              <div className="mx-auto mb-2.5 h-px w-5 bg-white/10" aria-hidden="true" />
            ) : (
              <p className="mb-2 px-2.5 text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-white/30">{group.label}</p>
            )}
            <nav className={collapsed ? 'space-y-1.5' : 'space-y-1'} aria-label={group.label}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.end
                  ? location.pathname === item.to
                  : location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={cn('nav-link', collapsed && 'justify-center px-0')}
                    data-active={active ? 'true' : 'false'}
                    aria-current={active ? 'page' : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                  >
                    <span
                      className={cn('flex shrink-0 items-center justify-center rounded-[6px]', collapsed ? 'h-9 w-9' : 'h-7 w-7')}
                      style={{ background: active ? 'rgba(8,18,14,0.12)' : 'rgba(255,255,255,0.045)' }}
                    >
                      <Icon size={collapsed ? 16 : 15} strokeWidth={2.1} />
                    </span>
                    {!collapsed ? (
                      <>
                        <span className="truncate">{item.label}</span>
                        {(item.to === '/support' && supportUnread > 0) || (item.to === '/profile-approvals' && profilePending > 0) ? (
                          <span
                            className={`ml-auto flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-extrabold ${active ? 'bg-[#08120e] text-lime' : 'bg-coral text-ink'}`}
                            aria-label={item.to === '/profile-approvals' ? `${profilePending} profile changes waiting for approval` : `${supportUnread} unread support ${supportUnread === 1 ? 'message' : 'messages'}`}
                          >
                            {(item.to === '/profile-approvals' ? profilePending : supportUnread) > 99 ? '99+' : (item.to === '/profile-approvals' ? profilePending : supportUnread)}
                          </span>
                        ) : active ? (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#08120e]" aria-hidden="true" />
                        ) : null}
                      </>
                    ) : (item.to === '/support' && supportUnread > 0) || (item.to === '/profile-approvals' && profilePending > 0) ? (
                      <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-coral" aria-hidden="true" />
                    ) : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        {collapsed ? (
          <div className="mt-4 flex justify-center">
            <a
              href={MARKETPLACE_URL}
              target="_blank"
              rel="noreferrer"
              title="Marketplace live — open Vouch"
              aria-label="Marketplace live — open the Vouch marketplace"
              className="relative flex h-10 w-10 items-center justify-center rounded-[10px] bg-white/[0.045] text-white/65 transition hover:bg-white/10 hover:text-lime"
            >
              <ArrowUpRight size={16} />
              <span className="pulse-dot absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <div className="mt-5 rounded-[10px] border border-white/10 bg-white/[0.045] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[11px] font-extrabold text-white/85">
                <span className="pulse-dot h-2 w-2 rounded-full bg-lime" aria-hidden="true" />
                Marketplace live
              </span>
              <a
                href={MARKETPLACE_URL}
                target="_blank"
                rel="noreferrer"
                className="flex h-6 w-6 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-lime"
                aria-label="Open the Vouch marketplace"
              >
                <ArrowUpRight size={13} />
              </a>
            </div>
            <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-white/45">
              Connected to the shared Vouch backend and Neon database.
            </p>
            <a
              href={MARKETPLACE_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-lime transition hover:text-[#e0f9a8]"
            >
              vouch-seven-phi.vercel.app
              <ArrowUpRight size={11} />
            </a>
          </div>
        )}
      </div>

      <div className={cn('w-full pb-4 pt-4', collapsed ? 'flex flex-col items-center gap-3' : 'px-4')}>
        {collapsed ? (
          <>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.045] text-white/65 transition hover:bg-white/10 hover:text-white"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <span title={admin?.name || 'Admin'}>
              <Avatar name={admin?.name || 'Admin'} size={34} />
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white/50 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={14} />
            </button>
          </>
        ) : (
          <>
            <div className="mb-3 flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.035] p-1" role="group" aria-label="Appearance">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-extrabold transition"
                style={theme === 'dark' ? { background: 'rgba(255,255,255,0.12)', color: '#f7f5ed' } : { color: 'rgba(247,245,237,0.45)' }}
                aria-pressed={theme === 'dark'}
              >
                <Moon size={12} />
                Dark
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-1.5 text-[11px] font-extrabold transition"
                style={theme === 'light' ? { background: 'rgba(255,255,255,0.12)', color: '#f7f5ed' } : { color: 'rgba(247,245,237,0.45)' }}
                aria-pressed={theme === 'light'}
              >
                <Sun size={12} />
                Light
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <Avatar name={admin?.name || 'Admin'} size={34} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-extrabold leading-tight text-[#f7f5ed]">{admin?.name}</p>
                <p className="truncate text-[10.5px] font-medium leading-tight text-white/45">{admin?.email}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 text-white/55 transition hover:border-white/25 hover:bg-white/10 hover:text-white disabled:opacity-50"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut size={14} />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function AdminShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const location = useLocation();
  const { admin } = useAdminAuth();
  // Register this admin browser's support encryption key as soon as the console loads,
  // so portal users can send encrypted support messages even before an agent opens the inbox.
  useEffect(() => {
    if (!admin?.id) return;
    void ensureIdentity(admin.id).catch(() => {});
  }, [admin?.id]);
  const { theme, toggleTheme } = useTheme();

  const toggleCollapsed = useCallback(() => setCollapsed((value) => !value), []);

  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
    } catch {
      // Storage can be unavailable in private browsing; the sidebar still toggles.
    }
  }, [collapsed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleCollapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  return (
    <div className="admin-canvas">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-lime focus:px-4 focus:py-2.5 focus:text-[13px] focus:font-extrabold focus:text-ink">Skip to main content</a>
      <aside
        className={cn(
          'sidebar-surface fixed inset-y-0 left-0 z-40 hidden flex-col transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex',
          collapsed ? 'w-[76px]' : 'w-[256px]'
        )}
      >
        <SidebarContent collapsed={collapsed} />
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl+B)`}
          className="absolute -right-3 top-[38px] z-50 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#0f1c16] text-white/65 shadow-[0_4px_12px_rgba(0,0,0,0.4)] transition-colors hover:border-lime/50 hover:text-lime"
        >
          {collapsed ? <PanelLeftOpen size={13} /> : <PanelLeftClose size={13} />}
        </button>
      </aside>

      <AnimatePresence>
        {mobileOpen ? (
          <div className="fixed inset-0 z-[70] lg:hidden">
            <motion.button
              type="button"
              aria-label="Close navigation"
              className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              className="sidebar-surface absolute inset-y-0 left-0 w-[276px] shadow-2xl"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-6 z-20 flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/60 transition hover:bg-white/10 hover:text-white"
                aria-label="Close navigation"
              >
                <X size={15} />
              </button>
              <SidebarContent collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div
        className={cn(
          'relative z-10 flex min-h-screen flex-col transition-[padding-left] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          collapsed ? 'lg:pl-[76px]' : 'lg:pl-[256px]'
        )}
      >
        <header className="glass-bar sticky top-0 z-30 flex h-[58px] items-center justify-between gap-3 border-b border-line px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-fg transition hover:bg-[var(--hover)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={17} />
            </button>
            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-faint">Operations</span>
              <span className="h-3 w-px bg-[var(--line-strong)]" aria-hidden="true" />
              <span className="truncate text-[12.5px] font-bold text-fg">{sectionLabel(location.pathname)}</span>
            </div>
            <div className="flex items-center gap-2 sm:hidden">
              <Logo to="/" tone="adaptive" showAdminTag={false} className="scale-[0.9] origin-left" />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[11px] font-bold text-muted md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#5EE6A0]" aria-hidden="true" />
              {todayLabel()}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition hover:bg-[var(--hover)] hover:text-fg lg:hidden"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <Avatar name={admin?.name || 'Admin'} size={32} className="lg:hidden" />
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="relative mx-auto w-full max-w-[1480px] flex-1 px-4 pb-16 pt-5 outline-none sm:px-6 sm:pt-7 lg:px-8">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
