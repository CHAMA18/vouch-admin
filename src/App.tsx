import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminShell } from './components/AdminShell';
import { useAdminAuth } from './context/AdminAuthContext';

const AuditPage = lazy(() => import('./pages/Audit'));
const DisputesPage = lazy(() => import('./pages/Disputes'));
const GrowthPage = lazy(() => import('./pages/Growth'));
const IdentityPage = lazy(() => import('./pages/Identity'));
const LendersPage = lazy(() => import('./pages/Lenders'));
const LoginPage = lazy(() => import('./pages/Login'));
const NotFoundPage = lazy(() => import('./pages/NotFound'));
const OffersPage = lazy(() => import('./pages/Offers'));
const OverviewPage = lazy(() => import('./pages/Overview'));
const PrivacyPage = lazy(() => import('./pages/Privacy'));
const ProfileApprovalsPage = lazy(() => import('./pages/ProfileApprovals'));
const ReliabilityPage = lazy(() => import('./pages/Reliability'));
const RequestDetailPage = lazy(() => import('./pages/RequestDetail'));
const RequestsPage = lazy(() => import('./pages/Requests'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const SupportInboxPage = lazy(() => import('./pages/SupportInbox'));
const SupportReportPage = lazy(() => import('./pages/SupportReport'));
const UsersPage = lazy(() => import('./pages/Users'));
const VerificationPage = lazy(() => import('./pages/Verification'));

function ConsoleLoading() {
  return (
    <div className="login-art flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-lime">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" aria-hidden="true">
            <path d="M5 6.2 12 18.2 19 6.2" stroke="#08120E" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="18.1" r="1.6" fill="#08120E" />
          </svg>
        </span>
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-white/45">Checking operator session</p>
      </div>
    </div>
  );
}

function ProtectedConsole() {
  const { admin, checking } = useAdminAuth();
  const location = useLocation();
  if (checking) return <ConsoleLoading />;
  if (!admin) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <AdminShell />;
}

export default function App() {
  return (
    <Suspense fallback={<ConsoleLoading />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedConsole />}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/requests" element={<RequestsPage />} />
          <Route path="/requests/:id" element={<RequestDetailPage />} />
          <Route path="/offers" element={<OffersPage />} />
          <Route path="/lenders" element={<LendersPage />} />
          <Route path="/verification" element={<VerificationPage />} />
          <Route path="/identity" element={<IdentityPage />} />
          <Route path="/profile-approvals" element={<ProfileApprovalsPage />} />
          <Route path="/disputes" element={<DisputesPage />} />
          <Route path="/support" element={<SupportInboxPage />} />
          <Route path="/support/report" element={<SupportReportPage />} />
          <Route path="/growth" element={<GrowthPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/reliability" element={<ReliabilityPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/audit" element={<AuditPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
