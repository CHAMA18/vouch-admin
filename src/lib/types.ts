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
