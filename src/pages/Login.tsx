import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  ScrollText,
  ShieldCheck,
  Sun,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { Button, InlineNote } from '../components/ui';
import { useAdminAuth } from '../context/AdminAuthContext';
import { useTheme } from '../context/ThemeContext';
import { errorMessage } from '../lib/api';

const MARKETPLACE_URL = 'https://vouch-seven-phi.vercel.app';

const FEATURES: { icon: LucideIcon; title: string; detail: string }[] = [
  { icon: TrendingUp, title: 'Marketplace pulse', detail: 'Volume, conversion, and live activity in one view.' },
  { icon: Users, title: 'Lender oversight', detail: 'Verify institutions and control who can bid.' },
  { icon: ShieldCheck, title: 'Account controls', detail: 'Suspend, reactivate, or end sessions instantly.' },
];

export default function LoginPage() {
  const { admin, checking, login, completeTwoFactor } = useAdminAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [challengeToken, setChallengeToken] = useState('');
  const [code, setCode] = useState('');

  if (!checking && admin) {
    return <Navigate to="/" replace />;
  }

  if (checking) {
    return (
      <div className="login-art flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-lime">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
              <path d="M5 6.2 12 18.2 19 6.2" stroke="#08120E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="18.1" r="1.6" fill="#08120E" />
            </svg>
          </span>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/45">Opening operations console</p>
        </div>
      </div>
    );
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your operator email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if ('twoFactorRequired' in result) {
        setChallengeToken(result.challengeToken);
        setCode('');
        return;
      }
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err) || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTwoFactor = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    setError('');
    if (!code.trim()) {
      setError('Enter the 6-digit code or a recovery code.');
      return;
    }
    setSubmitting(true);
    try {
      await completeTwoFactor(challengeToken, code.trim());
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err) || 'That code is not valid. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1.04fr_0.96fr]">
      <section className="login-art relative hidden min-h-screen flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div className="login-grid pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-28 top-[18%] h-[420px] w-[420px] rounded-full border border-white/[0.07] drift-slow" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-10 top-[28%] h-[240px] w-[240px] rounded-full border border-lime/20" aria-hidden="true" />
        <div className="pointer-events-none absolute bottom-[-120px] left-[-90px] h-[360px] w-[360px] rounded-full bg-[#1a6b4c]/25 blur-3xl" aria-hidden="true" />

        <div className="relative z-10">
          <Logo to="/login" tone="dark" />
        </div>

        <div className="relative z-10 my-10 max-w-[580px]">
          <p className="eyebrow inline-flex items-center gap-2 text-lime">
            <span className="h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
            Vouch operations console
          </p>
          <h1 className="display mt-5 text-[52px] text-[#f7f5ed] xl:text-[66px]">
            Command the <em className="text-lime">marketplace.</em>
          </h1>
          <p className="mt-6 max-w-[470px] text-[15px] font-medium leading-relaxed text-white/55">
            Review every request, verify lending institutions, resolve risk, and keep the marketplace fair from one calm, audited workspace.
          </p>

          <div className="mt-10 grid gap-2.5 sm:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="rounded-[10px] border border-white/10 bg-white/[0.045] p-3.5 backdrop-blur-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-lime/20 bg-lime/10 text-lime">
                    <Icon size={15} strokeWidth={2.1} />
                  </span>
                  <p className="mt-3 text-[12.5px] font-extrabold text-[#f7f5ed]">{feature.title}</p>
                  <p className="mt-1 text-[11px] font-medium leading-relaxed text-white/45">{feature.detail}</p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.04] py-1.5 pl-2 pr-4">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-lime/15 text-lime">
              <Wallet size={13} />
            </span>
            <span className="text-[11.5px] font-bold text-white/65">Zambian kwacha (ZMW) · Shared Vouch backend</span>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-4 text-[11px] font-medium text-white/35">
          <span>Vouch Operations · Lusaka, Zambia</span>
          <span className="inline-flex items-center gap-1.5">
            <ScrollText size={12} />
            Every operator action is logged
          </span>
        </div>
      </section>

      <section className="relative flex min-h-screen flex-col bg-canvas">
        <div className="flex items-center justify-between px-5 pb-2 pt-5 sm:px-8 sm:pt-6">
          <div className="lg:hidden">
            <Logo to="/login" tone="adaptive" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <a
              href={MARKETPLACE_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[11.5px] font-bold text-muted transition hover:border-strong hover:text-fg sm:inline-flex"
            >
              vouch marketplace
              <ArrowUpRight size={12} />
            </a>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition hover:bg-[var(--hover)] hover:text-fg"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-[410px] flex-1 flex-col justify-center px-5 py-10 sm:px-0">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}>
            <p className="eyebrow text-faint">Operator sign in</p>
            <h2 className="display mt-3 text-[38px] text-fg sm:text-[42px]">Welcome back.</h2>
            <p className="mt-3 text-[13.5px] font-medium leading-relaxed text-muted">
              Sign in with your Vouch operator account to open the console.
            </p>

            {challengeToken ? (
              <form onSubmit={handleTwoFactor} className="mt-8 space-y-4" noValidate>
                <div>
                  <label htmlFor="admin-2fa" className="label">
                    Security code or recovery code
                  </label>
                  <input
                    id="admin-2fa"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="123456"
                    autoComplete="one-time-code"
                    className="input h-12"
                    disabled={submitting}
                    autoFocus
                  />
                  <p className="mt-2 text-[11.5px] font-medium leading-relaxed text-muted">
                    Open your authenticator app and enter the 6-digit code. Each recovery code works once.
                  </p>
                </div>

                {error ? (
                  <div aria-live="polite">
                    <InlineNote tone="coral">{error}</InlineNote>
                  </div>
                ) : null}

                <Button type="submit" variant="lime" size="lg" loading={submitting} className="w-full">
                  {submitting ? 'Checking code...' : 'Verify and sign in'}
                </Button>
                <button
                  type="button"
                  onClick={() => { setChallengeToken(''); setCode(''); setError(''); }}
                  className="w-full text-center text-[11.5px] font-bold text-muted transition hover:text-fg"
                >
                  Use a different operator account
                </button>
              </form>
            ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
              <div>
                <label htmlFor="admin-email" className="label">
                  Operator email
                </label>
                <div className="relative">
                  <Mail size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
                  <input
                    id="admin-email"
                    type="email"
                    autoComplete="username"
                    inputMode="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="name@vouch.zm"
                    className="input h-12 pl-10"
                    disabled={submitting}
                    autoFocus
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-password" className="label">
                  Password
                </label>
                <div className="relative">
                  <Lock size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    className="input h-12 pl-10 pr-11"
                    disabled={submitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-faint transition hover:bg-[var(--hover)] hover:text-fg"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {error ? (
                <div aria-live="polite">
                  <InlineNote tone="coral">{error}</InlineNote>
                </div>
              ) : null}

              <Button type="submit" variant="lime" size="lg" loading={submitting} className="w-full rounded-none">
                {submitting ? 'Signing in...' : 'Open operations console'}
              </Button>
            </form>
            )}

            <div className="mt-6 flex items-start gap-2.5 rounded-[6px] border border-line bg-[var(--input-bg)] px-3.5 py-3">
              <ShieldCheck size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
              <p className="text-[11.5px] font-medium leading-relaxed text-muted">
                Authorised Vouch operators only. Operator sessions are separate from borrower and lender accounts and stay active for up to 30 days.
              </p>
            </div>

            <p className="mt-6 text-center text-[11.5px] font-medium text-faint">
              Not an operator?{' '}
              <a href={MARKETPLACE_URL} className="prose-link font-bold text-fg">
                Go to the Vouch marketplace
              </a>
            </p>
          </motion.div>
        </div>

        <footer className="px-5 pb-5 text-center text-[11px] font-medium text-faint sm:px-8">
          © {new Date().getFullYear()} Vouch · Internal operations tool
        </footer>
      </section>
    </div>
  );
}
