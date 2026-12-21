import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  CheckCircle2,
  Clock3,
  FileText,
  HandCoins,
  PencilLine,
  ShieldAlert,
  Sparkles,
  Undo2,
} from 'lucide-react';
import type { OfferStatus, RequestStatus, Role } from './types';

export const CURRENCY = {
  code: 'ZMW',
  symbol: 'K',
  locale: 'en-ZM',
  name: 'Zambian kwacha',
} as const;

function amountNumber(value: number, showCents: boolean): string {
  return new Intl.NumberFormat(CURRENCY.locale, {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(Math.abs(value));
}

export function money(cents: number | null | undefined, opts: { cents?: boolean } = {}): string {
  const showCents = opts.cents ?? false;
  const value = (cents || 0) / 100;
  return `${value < 0 ? '-' : ''}${CURRENCY.symbol}${amountNumber(value, showCents)}`;
}

export function compactMoney(cents: number | null | undefined): string {
  const value = (cents || 0) / 100;
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${CURRENCY.symbol}${(abs / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M`;
  if (abs >= 10_000) return `${sign}${CURRENCY.symbol}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  return money(cents);
}

export function pct(bps: number | null | undefined, digits = 2): string {
  return `${((bps || 0) / 100).toFixed(digits)}%`;
}

export function sharePct(part: number, total: number): number {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function dateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
}

export function dateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function dateLong(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(iso));
}

export function dayLabel(dayIso: string): string {
  const date = new Date(`${dayIso}T00:00:00Z`);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return 'just now';
  if (diff < 45_000) return 'just now';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return dateShort(iso);
}

export function timeUntil(iso: string | null | undefined): string {
  if (!iso) return '—';
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'ended';
  const mins = Math.ceil(diff / 60_000);
  if (mins < 60) return `in ${mins}m`;
  const hours = Math.ceil(mins / 60);
  if (hours < 48) return `in ${hours}h`;
  return `in ${Math.ceil(hours / 24)}d`;
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initialsOf(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const ROLE_LABEL: Record<Role, string> = {
  borrower: 'Borrower',
  lender: 'Lender',
  admin: 'Admin',
};

export const REQUEST_STATUS_LABEL: Record<RequestStatus, string> = {
  open: 'Open',
  funded: 'Funded',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  active: 'Active',
  accepted: 'Accepted',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
};

export const DOC_KIND_LABEL: Record<string, string> = {
  payslip: 'Payslip',
  contract: 'Employment contract',
  deal: 'Signed deal',
  bank_statement: 'Bank statement',
  other: 'Supporting document',
};

export const EVENT_LABEL: Record<string, string> = {
  published: 'Published',
  first_look: 'First look claimed',
  offer: 'Proposal submitted',
  offer_updated: 'Proposal updated',
  offer_withdrawn: 'Proposal withdrawn',
  accepted: 'Proposal accepted',
  withdrawn: 'Request withdrawn',
  expired: 'Request expired',
  admin_withdrawn: 'Removed by Vouch',
};

export const ACTION_LABEL: Record<string, string> = {
  'admin.login': 'Operator sign-in',
  'admin.created': 'Operator added',
  'admin.password_changed': 'Password changed',
  'user.suspended': 'User suspended',
  'user.reactivated': 'User reactivated',
  'user.signed_out': 'Sessions ended',
  'institution.verified': 'Institution verified',
  'institution.unverified': 'Verification paused',
  'institution.updated': 'Institution edited',
  'request.withdrawn': 'Request taken down',
  'document.viewed': 'Document viewed',
  'announcement.sent': 'Announcement sent',
};

export function actionLabel(action: string): string {
  return ACTION_LABEL[action] || action.replace(/[._]/g, ' ');
}

export interface EventMeta {
  icon: LucideIcon;
  tone: 'lime' | 'amber' | 'coral' | 'sky' | 'violet' | 'mint' | 'neutral';
}

export function eventMeta(type: string): EventMeta {
  switch (type) {
    case 'published':
      return { icon: FileText, tone: 'sky' };
    case 'first_look':
      return { icon: Sparkles, tone: 'amber' };
    case 'offer':
      return { icon: HandCoins, tone: 'violet' };
    case 'offer_updated':
      return { icon: PencilLine, tone: 'sky' };
    case 'offer_withdrawn':
      return { icon: Undo2, tone: 'neutral' };
    case 'accepted':
      return { icon: CheckCircle2, tone: 'lime' };
    case 'withdrawn':
      return { icon: Undo2, tone: 'neutral' };
    case 'expired':
      return { icon: Clock3, tone: 'amber' };
    case 'admin_withdrawn':
      return { icon: ShieldAlert, tone: 'coral' };
    default:
      return { icon: Activity, tone: 'neutral' };
  }
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function todayLabel(date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(date);
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return `${count.toLocaleString()} ${count === 1 ? singular : plural || `${singular}s`}`;
}
