import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  FileText,
  HandCoins,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  ScrollText,
  Settings,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { Avatar } from './ui';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { todayLabel } from '../lib/format';

const MARKETPLACE_URL = 'https://vouch-seven-phi.vercel.app';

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
      { to: '/users', label: 'Users', icon: Users },
      { to: '/disputes', label: 'Disputes', icon: MessageSquare },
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

function sectionLabel(pathname: string): string {
  if (pathname === '/') return 'Overview';
  if (pathname.startsWith('/requests/')) return 'Requests / Detail';
  if (pathname.startsWith('/requests')) return 'Requests';
  if (pathname.startsWith('/offers')) return 'Proposals';
  if (pathname.startsWith('/lenders')) return 'Lending institutions';
  if (pathname.startsWith('/verification')) return 'Lender verification';
  if (pathname.startsWith('/identity')) return 'Borrower identity checks';
  if (pathname.startsWith('/users')) return 'Users';
  if (pathname.startsWith('/disputes')) return 'Disputes';
  if (pathname.startsWith('/growth')) return 'Growth funnel';
  if (pathname.startsWith('/privacy')) return 'Privacy requests';
  if (pathname.startsWith('/reliability')) return 'Reliability';
  if (pathname.startsWith('/audit')) return 'Audit trail';
  if (pathname.startsWith('/settings')) return 'Settings';
  return 'Operations';
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { admin, logout } = useAdminAuth();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [signingOut, setSigningOut] = useState(false);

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
    <div className="relative flex h-full min-h-0 flex-col">
      <div className="pointer-events-none absolute inset-0 sidebar-grid opacity-70" aria-hidden="true" />
      <div className="relative z-10 flex items-center justify-between px-5 pb-5 pt-6">
        <Logo to="/" tone="dark" />
      </div>

      <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-4 pb-4">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-2 px-2.5 text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-white/30">{group.label}</p>
            <nav className="space-y-1" aria-label={group.label}>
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
                    className="nav-link"
                    data-active={active ? 'true' : 'false'}
                    aria-current={active ? 'page' : undefined}
                  >
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-[6px]"
                      style={{ background: active ? 'rgba(8,18,14,0.12)' : 'rgba(255,255,255,0.045)' }}
                    >
                      <Icon size={15} strokeWidth={2.1} />
                    </span>
                    <span className="truncate">{item.label}</span>
                    {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#08120e]" aria-hidden="true" /> : null}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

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
      </div>

      <div className="relative z-10 border-t border-white/10 px-4 pb-4 pt-4">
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
      </div>
    </div>
  );
}

export function AdminShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { admin } = useAdminAuth();
  const { theme, toggleTheme } = useTheme();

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
      <aside className="sidebar-surface fixed inset-y-0 left-0 z-40 hidden w-[256px] flex-col border-r border-white/[0.07] lg:flex">
        <SidebarContent />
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
              className="sidebar-surface absolute inset-y-0 left-0 w-[276px] border-r border-white/10 shadow-2xl"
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
              <SidebarContent onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </div>
        ) : null}
      </AnimatePresence>

      <div className="relative z-10 flex min-h-screen flex-col lg:pl-[256px]">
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
