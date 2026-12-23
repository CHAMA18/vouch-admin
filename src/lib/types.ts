import type { E2eeSupportEnvelope } from './e2ee';

export type Role = 'borrower' | 'lender' | 'admin';
export type RequestStatus = 'open' | 'funded' | 'withdrawn' | 'expired';
export type OfferStatus = 'active' | 'accepted' | 'declined' | 'withdrawn' | 'expired';

export interface Admin {
  id: number;
  name: string;
  email: string;
  role: 'admin';
  createdAt: string;
  suspendedAt?: string | null;
}

export interface AdminStats {
  borrowers: number;
  lenders: number;
  admins: number;
  suspendedUsers: number;
  institutions: number;
  verifiedInstitutions: number;
  unverifiedInstitutions: number;
  totalRequests: number;
  openRequests: number;
  fundedRequests: number;
  withdrawnRequests: number;
  expiredRequests: number;
  firstLookClaimed: number;
  totalOffers: number;
  activeOffers: number;
  acceptedOffers: number;
  fundedVolumeCents: number;
  documents: number;
  documentBytes: number;
  requestsLast7d: number;
  offersLast7d: number;
  usersLast7d: number;
}

export interface TrendPoint {
  date: string;
  requests: number;
  offers: number;
  users: number;
}

export interface AdminRequest {
  id: number;
  ref: string;
  title: string;
  purposeCategory: string;
  note: string;
  amountCents: number;
  termMonths: number;
  status: RequestStatus;
  borrowerId: number;
  borrowerName: string;
  borrowerEmail: string;
  borrowerDtiBps: number | null;
  offersCount: number;
  liveOffersCount: number;
  docsCount: number;
  firstLookLenderId: number | null;
  firstLookLenderName: string | null;
  firstLookClaimedAt: string | null;
  firstLookExpiresAt: string | null;
  acceptedOfferId: number | null;
  acceptedLenderName: string | null;
  acceptedAmountCents: number | null;
  acceptedAprBps: number | null;
  publishedAt: string | null;
  expiresAt: string | null;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminEvent {
  id: number;
  actorRole: string;
  actorName: string;
  type: string;
  text: string;
  createdAt: string;
}

export interface AdminOverview {
  stats: AdminStats;
  trends: TrendPoint[];
  recentRequests: AdminRequest[];
  recentEvents: (AdminEvent & { requestId: number; requestRef: string; requestTitle: string })[];
  topLenders: {
    id: number;
    name: string;
    accent: string;
    initials: string;
    type: string;
    verified: boolean;
    offersCount: number;
    acceptedCount: number;
    fundedVolumeCents: number;
  }[];
}

export interface InstitutionRef {
  id: number;
  name: string;
  verified: boolean;
  accent: string;
  initials: string;
}

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  institutionId: number | null;
  institution: InstitutionRef | null;
  createdAt: string;
  suspendedAt: string | null;
  suspendedReason: string;
  onboarded: boolean | null;
  monthlyIncomeCents: number | null;
  requestsCount: number;
  documentsCount: number;
  offersCount: number;
}

export interface BorrowerProfile {
  location: string;
  occupation: string;
  employer: string;
  employmentType: string;
  monthlyIncomeCents: number;
  monthlyDebtsCents: number;
  creditBand: string;
  onboarded: boolean;
  dtiBps: number;
  monthlyHeadroomCents: number;
}

export interface AdminInstitutionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  suspendedAt: string | null;
}

export interface AdminInstitution {
  id: number;
  name: string;
  slug: string;
  type: string;
  tagline: string;
  about: string;
  accent: string;
  initials: string;
  verified: boolean;
  createdAt: string;
  usersCount: number;
  activeUsersCount: number;
  contact: { id: number; name: string; email: string; suspendedAt: string | null } | null;
  users: AdminInstitutionUser[];
  offersTotal: number;
  offersActive: number;
  offersAccepted: number;
  fundedVolumeCents: number;
  winRateBps: number;
  lastOfferAt: string | null;
}

export interface AdminDocument {
  id: number;
  userId: number;
  kind: string;
  title: string;
  originalName?: string;
  storedName?: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AdminOffer {
  id: number;
  requestId: number;
  request?: {
    id: number;
    ref: string;
    title: string;
    status: RequestStatus;
    amountCents: number;
  };
  lender?: {
    id: number;
    name: string;
    type: string;
    accent: string;
    initials: string;
    verified: boolean;
  };
  institution?: InstitutionRef & { type?: string };
  amountCents: number;
  rateBps: number;
  termMonths: number;
  feeBps: number;
  monthlyPaymentCents: number;
  aprBps: number;
  totalInterestCents: number;
  totalCostCents: number;
  note: string;
  status: OfferStatus;
  validUntil: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUserDetail {
  user: AdminUser;
  profile: BorrowerProfile | null;
  institution: {
    id: number;
    name: string;
    type: string;
    verified: boolean;
    accent: string;
    initials: string;
    usersCount: number;
    offersTotal: number;
    offersAccepted: number;
    fundedVolumeCents: number;
  } | null;
  requests: AdminRequest[];
  offers: AdminOffer[];
  documents: AdminDocument[];
  activeSessions: number;
  lastSessionAt: string | null;
}

export interface AdminRequestDetail {
  request: AdminRequest;
  borrower: {
    id: number;
    name: string;
    email: string;
    profile: BorrowerProfile | null;
  };
  firstLookLender: {
    id: number;
    name: string;
    slug: string;
    type: string;
    tagline: string;
    about: string;
    accent: string;
    initials: string;
  } | null;
  documents: AdminDocument[];
  offers: AdminOffer[];
  events: AdminEvent[];
  acceptedOfferId: number | null;
}

export interface AuditEntry {
  id: number;
  adminUserId: number | null;
  adminName: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export type AdminLoginResult = { admin: Admin } | { twoFactorRequired: true; challengeToken: string };

export interface AdminDispute {
  id: number; ref: string; requestId: number | null; offerId: number | null;
  requestRef: string | null; requestTitle: string | null;
  category: string; subject: string; description: string; status: string; priority: string;
  resolution: string; openedBy: number; openerName: string; openerEmail: string; openerRole: string;
  resolvedAt: string | null; createdAt: string; updatedAt: string; messagesCount?: number;
}

export interface AdminDisputeMessage {
  id: number; authorRole: string; authorName: string; body: string; createdAt: string; mine?: boolean;
}

export interface AdminSupportConversation {
  id: number; ref: string; subject: string; category: string; categoryLabel: string;
  status: string; priority: string; contextPage: string;
  rating: number | null; ratingComment: string;
  lastMessageAt: string | null; lastMessagePreview: string; lastMessageEncrypted?: boolean; lastMessageRole: string | null;
  closedAt: string | null; createdAt: string; updatedAt: string; unread: number;
  userName?: string; userEmail?: string; userRole?: string; userId?: number; institutionName?: string;
}

export interface AdminSupportAttachment {
  id: number; name: string; mimeType: string; sizeBytes: number; isImage: boolean; url: string;
}

export interface AdminSupportMessage {
  id: number; conversationId: number; senderRole: 'user' | 'admin' | 'system';
  senderName: string; body: string; encrypted?: boolean; envelope?: E2eeSupportEnvelope | null;
  mine: boolean; internal: boolean; createdAt: string;
  attachments?: AdminSupportAttachment[];
}

export interface AdminSupportListResponse {
  conversations: AdminSupportConversation[];
  counts: { total: number; open: number; awaiting_user: number; resolved: number; closed: number };
  unreadTotal: number;
  query: { q: string; status: string; priority: string };
}

export interface SupportReportData {
  range: { days: number; from: string; to: string };
  generatedAt: string;
  volume: {
    total: number; open: number; awaitingUser: number; resolved: number; closed: number;
    borrowers: number; lenders: number; highPriority: number; uniqueUsers: number;
    publicMessages: number; internalNotes: number; avgMessagesPerConversation: number; resolutionPct: number;
  };
  daily: { date: string; conversations: number; messages: number }[];
  response: {
    firstResponse: { answered: number; waiting: number; averageSeconds: number | null; medianSeconds: number | null; p90Seconds: number | null };
    replies: { totalReplies: number; measured: number; averageSeconds: number | null; medianSeconds: number | null; p90Seconds: number | null };
  };
  ratings: {
    count: number; average: number; positivePct: number;
    distribution: { stars: number; count: number }[];
    recentComments: { ref: string; subject: string; rating: number; comment: string; updatedAt: string }[];
  };
  topics: { category: string; label: string; count: number; sharePct: number }[];
  staff: {
    adminId: number; name: string; email: string; replies: number; measured: number;
    conversationsHandled: number; resolvedConversations: number; internalNotes: number;
    averageReplySeconds: number | null; medianReplySeconds: number | null;
    averageRating: number | null; ratedConversations: number;
  }[];
}

export interface GrowthStep {
  key: string; label: string; count: number; conversionFromPreviousBps: number | null; conversionFromSignupBps: number;
}

export interface GrowthData {
  funnel: GrowthStep[];
  milestones: {
    borrowers: number; onboarded: number; published: number; firstLook: number; firstOffer: number;
    accepted: number; closingCompleted: number; openWithoutOffer24h: number; onboardedWithoutRequest: number;
    verifiedLenders: number; lenders: number; verifiedBorrowers: number;
  };
  rates: Record<string, number>;
  timings: { firstLookSeconds: number | null; firstOfferSeconds: number | null; acceptSeconds: number | null };
  gaps: { openWithoutOffer24h: number; onboardedWithoutRequest: number; expiredRequests: number; expiredOffers: number };
  generatedAt: string;
}

export interface PrivacyRequest {
  id: number; ref: string; userId: number | null; contactEmail: string; accountName: string; accountRole: string;
  reason: string; status: string; notes: string; processedBy: string | null; processedAt: string | null; createdAt: string; updatedAt: string;
}

export interface AdminHealth {
  ok: boolean; time: string; database: { ok: boolean; latencyMs: number };
  migrations: { version: string; name: string; applied_at: string }[];
  vault: { keyFromEnv: boolean; algorithm: string };
  alerts: { providers: Record<string, { configured?: boolean; mode?: string }>; outbox: { pending: number; sent: number; failed: number; skipped: number; logged: number } };
  errors: { last24h: number; recent: { id: number; source: string; level: string; message: string; path: string; method: string; created_at: string }[] };
  deliveries: { id: number; channel: string; to_address: string; subject: string; kind: string; status: string; provider: string; error: string; attempts: number; created_at: string; sent_at: string | null }[];
  backups: { id: number; kind: string; status: string; detail: string; created_by: string; created_at: string }[];
  disputes: { active: number; total: number };
  deletionRequests: { pending: number };
}

export interface AdminInstitutionFull extends AdminInstitution {
  legalName: string; registrationNo: string; taxId: string; licenseNo: string; website: string;
  country: string; city: string; address: string; contactEmail: string; contactPhone: string;
  currencyCode: string; suspendedAt: string | null; suspendedReason: string;
  reviewedAt: string | null; verificationNotes: string; submittedAt: string | null;
  approvalStatus: 'approved' | 'pending' | 'suspended';
  requirements: { key: string; label: string; met: boolean }[];
  contacts: { id: number; userId: number | null; name: string; roleTitle: string; email: string; phone: string; idNumber: string; approved: boolean; approvedAt: string | null; createdAt: string }[];
  documents: { id: number; kind: string; title: string; originalName: string; mimeType: string; sizeBytes: number; scanStatus: string; createdAt: string }[];
}
