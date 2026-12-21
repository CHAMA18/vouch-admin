import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ChevronRight, RefreshCw, Search, X, type LucideIcon } from 'lucide-react';
import type { OfferStatus, RequestStatus, Role } from '../lib/types';
import { ROLE_LABEL, initialsOf } from '../lib/format';

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/* -------------------------------------------------------------------------- */
/* Buttons                                                                    */
/* -------------------------------------------------------------------------- */

type ButtonVariant = 'lime' | 'primary' | 'outline' | 'ghost' | 'danger' | 'danger-soft';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
}

export function Button({
  variant = 'outline',
  size = 'md',
  loading = false,
  icon,
  iconRight,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'btn',
        variant === 'lime' && 'btn-lime',
        variant === 'primary' && 'btn-primary',
        variant === 'outline' && 'btn-outline',
        variant === 'ghost' && 'btn-ghost',
        variant === 'danger' && 'btn-danger',
        variant === 'danger-soft' && 'btn-danger-soft',
        size === 'xs' && 'btn-xs',
        size === 'sm' && 'btn-sm',
        size === 'lg' && 'btn-lg',
        className
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <RefreshCw size={14} className="spin" aria-hidden="true" /> : icon}
      {children}
      {iconRight}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges                                                                     */
/* -------------------------------------------------------------------------- */

type Tone = 'lime' | 'amber' | 'coral' | 'sky' | 'violet' | 'mint' | 'neutral';

export function Badge({
  tone = 'neutral',
  children,
  dot = false,
  className,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  dot?: boolean;
  className?: string;
  title?: string;
}) {
  const dotColor: Record<Tone, string> = {
    lime: '#C8F169',
    amber: '#FFC857',
    coral: '#FF7A59',
    sky: '#8FC7FF',
    violet: '#B79CFF',
    mint: '#5EE6A0',
    neutral: 'currentColor',
  };
  return (
    <span className={cn('chip tone-' + tone, className)} title={title}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full" style={{ background: dotColor[tone] }} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

const REQUEST_TONES: Record<RequestStatus, Tone> = {
  open: 'sky',
  funded: 'lime',
  withdrawn: 'neutral',
  expired: 'amber',
};

const OFFER_TONES: Record<OfferStatus, Tone> = {
  active: 'sky',
  accepted: 'lime',
  declined: 'coral',
  withdrawn: 'neutral',
  expired: 'amber',
};

const REQUEST_LABELS: Record<RequestStatus, string> = {
  open: 'Open',
  funded: 'Funded',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

const OFFER_LABELS: Record<OfferStatus, string> = {
  active: 'Active',
  accepted: 'Accepted',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

export function RequestStatusBadge({ status }: { status: RequestStatus }) {
  return (
    <Badge tone={REQUEST_TONES[status] ?? 'neutral'} dot>
      {REQUEST_LABELS[status] ?? status}
    </Badge>
  );
}

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  return (
    <Badge tone={OFFER_TONES[status] ?? 'neutral'} dot>
      {OFFER_LABELS[status] ?? status}
    </Badge>
  );
}

export function RoleBadge({ role }: { role: Role }) {
  const tone: Tone = role === 'borrower' ? 'sky' : role === 'lender' ? 'lime' : 'violet';
  return <Badge tone={tone}>{ROLE_LABEL[role] ?? role}</Badge>;
}

export function VerifiedBadge({ verified, compact = false }: { verified: boolean; compact?: boolean }) {
  if (verified) {
    return (
      <Badge tone="lime" dot>
        {compact ? 'Verified' : 'Verified lender'}
      </Badge>
    );
  }
  return (
    <Badge tone="amber" dot>
      {compact ? 'Unverified' : 'Awaiting review'}
    </Badge>
  );
}

/* -------------------------------------------------------------------------- */
/* Avatars                                                                    */
/* -------------------------------------------------------------------------- */

function readableOn(hex: string | undefined): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return '#FFFFFF';
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#08120E' : '#FFFFFF';
}

export function Avatar({
  name,
  accent,
  size = 36,
  square = false,
  className,
}: {
  name: string;
  accent?: string | null;
  size?: number;
  square?: boolean;
  className?: string;
}) {
  const useAccent = Boolean(accent);
  return (
    <span
      className={cn(
        'inline-flex shrink-0 select-none items-center justify-center font-extrabold tracking-[-0.02em]',
        !useAccent && 'border border-line bg-[var(--hover)] text-fg',
        className
      )}
      style={{
        width: size,
        height: size,
        borderRadius: square ? Math.max(6, Math.round(size * 0.24)) : 999,
        background: useAccent ? accent! : undefined,
        color: useAccent ? readableOn(accent ?? undefined) : undefined,
        fontSize: Math.max(10, Math.round(size * 0.34)),
      }}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Inputs                                                                     */
/* -------------------------------------------------------------------------- */

interface SearchInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  onChange: (value: string) => void;
}

export function SearchInput({ value, onChange, placeholder = 'Search...', className, ...rest }: SearchInputProps) {
  return (
    <div className={cn('relative', className)}>
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="input h-[38px] pl-9 pr-9 [&::-webkit-search-cancel-button]:hidden"
        {...rest}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-faint transition hover:bg-[var(--hover)] hover:text-fg"
          aria-label="Clear search"
        >
          <X size={12} strokeWidth={2.4} />
        </button>
      ) : null}
    </div>
  );
}

interface FieldProps {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, htmlFor, hint, children, className }: FieldProps) {
  return (
    <div className={className}>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-[11.5px] font-medium leading-relaxed text-faint">{hint}</p> : null}
    </div>
  );
}

export function TextArea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('input', className)} {...rest} />;
}

/* -------------------------------------------------------------------------- */
/* Page header                                                                */
/* -------------------------------------------------------------------------- */

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <p className="eyebrow mb-2 text-faint">{eyebrow}</p> : null}
        <h1 className="display text-[30px] text-fg sm:text-[36px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[13px] font-medium leading-relaxed text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                      */
/* -------------------------------------------------------------------------- */

const MODAL_WIDTHS = {
  sm: 'max-w-[430px]',
  md: 'max-w-[540px]',
  lg: 'max-w-[720px]',
  xl: 'max-w-[940px]',
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof MODAL_WIDTHS;
  dismissible?: boolean;
}

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  description,
  children,
  footer,
  size = 'md',
  dismissible = true,
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && dismissible) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose, dismissible]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-5">
          <motion.button
            type="button"
            aria-label="Close dialog"
            tabIndex={-1}
            className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => dismissible && onClose()}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title || 'Dialog'}
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'relative z-10 flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[14px] border border-strong bg-surface shadow-[var(--shadow-lift)] sm:rounded-[10px]',
              MODAL_WIDTHS[size]
            )}
          >
            {title || eyebrow || description ? (
              <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  {eyebrow ? <p className="eyebrow mb-1.5 text-faint">{eyebrow}</p> : null}
                  {title ? <h2 className="text-[18px] font-extrabold tracking-[-0.035em] text-fg sm:text-[20px]">{title}</h2> : null}
                  {description ? <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-muted">{description}</p> : null}
                </div>
                {dismissible ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-muted transition hover:bg-[var(--hover)] hover:text-fg"
                    aria-label="Close dialog"
                  >
                    <X size={15} strokeWidth={2.2} />
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
            {footer ? (
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-[var(--input-bg)] px-5 py-3.5 sm:px-6">
                {footer}
              </div>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

/* -------------------------------------------------------------------------- */
/* States                                                                     */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-5 text-center', compact ? 'py-9' : 'py-14')}>
      <div className="relative mb-4">
        <span className="absolute inset-0 rounded-full bg-lime/10 blur-xl" aria-hidden="true" />
        <span className="relative flex h-12 w-12 items-center justify-center rounded-[10px] border border-line bg-[var(--hover)] text-muted">
          <Icon size={20} strokeWidth={1.8} />
        </span>
      </div>
      <h3 className="text-[15px] font-extrabold tracking-[-0.02em] text-fg">{title}</h3>
      {description ? <p className="mt-1.5 max-w-sm text-[12.5px] font-medium leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div> : null}
    </div>
  );
}

export function ErrorPanel({
  message,
  onRetry,
  compact = false,
}: {
  message: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-5 text-center', compact ? 'py-8' : 'py-14')}>
      <span className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-[10px] border border-coral/30 bg-coral/10 text-[#ff9c82]">
        <AlertTriangle size={19} strokeWidth={2} />
      </span>
      <h3 className="text-[14.5px] font-extrabold tracking-[-0.02em] text-fg">We could not load this</h3>
      <p className="mt-1.5 max-w-sm text-[12.5px] font-medium leading-relaxed text-muted">{message}</p>
      {onRetry ? (
        <Button size="sm" variant="outline" className="mt-4" icon={<RefreshCw size={13} />} onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <div className="overflow-hidden rounded-[10px] border border-line bg-surface" aria-label="Loading">
      <div className="flex items-center gap-4 border-b border-line px-4 py-3.5">
        {Array.from({ length: columns }).map((_, index) => (
          <Skeleton key={index} className="h-2.5 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, row) => (
        <div key={row} className="flex items-center gap-4 border-b border-line px-4 py-4 last:border-b-0">
          {Array.from({ length: columns }).map((_, col) => (
            <div key={col} className="flex flex-1 items-center gap-2.5">
              {col === 0 ? <Skeleton className="h-8 w-8 rounded-full" /> : null}
              <Skeleton className={cn('h-3', col === 0 ? 'w-2/3' : 'flex-1')} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="card p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-11 w-11 rounded-[8px]" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-2.5 w-1/3" />
            </div>
          </div>
          <Skeleton className="mt-5 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-4/5" />
          <div className="mt-5 grid grid-cols-3 gap-2">
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
            <Skeleton className="h-11" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading">
      <Skeleton className="h-4 w-28" />
      <div className="card p-5">
        <div className="flex items-start gap-4">
          <Skeleton className="h-12 w-12 rounded-[10px]" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-4">
          <div className="card p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-4 h-24 w-full" />
            <Skeleton className="mt-3 h-24 w-full" />
          </div>
          <div className="card p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-32 w-full" />
          </div>
        </div>
        <div className="space-y-4">
          <div className="card p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-28 w-full" />
          </div>
          <div className="card p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-20 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function InlineNote({
  tone = 'neutral',
  children,
  icon,
}: {
  tone?: 'neutral' | 'coral' | 'lime' | 'amber' | 'sky' | 'violet';
  children: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className={cn('flex items-start gap-2.5 rounded-[6px] border px-3 py-2.5 text-[12px] font-semibold leading-relaxed', 'tone-' + tone)}>
      {icon ? <span className="mt-px shrink-0">{icon}</span> : null}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export function ViewAllLink({ to, children = 'View all' }: { to: string; children?: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-[12px] font-extrabold text-muted transition hover:text-fg">
      {children}
      <ChevronRight size={13} strokeWidth={2.4} />
    </Link>
  );
}
