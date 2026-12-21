import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AdminShell } from './components/AdminShell';
import { useAdminAuth } from './context/AdminAuthContext';
import AuditPage from './pages/Audit';
import LendersPage from './pages/Lenders';
import LoginPage from './pages/Login';
import NotFoundPage from './pages/NotFound';
import OffersPage from './pages/Offers';
import OverviewPage from './pages/Overview';
import RequestDetailPage from './pages/RequestDetail';
import RequestsPage from './pages/Requests';
import SettingsPage from './pages/Settings';
import UsersPage from './pages/Users';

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
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedConsole />}>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/requests" element={<RequestsPage />} />
        <Route path="/requests/:id" element={<RequestDetailPage />} />
        <Route path="/offers" element={<OffersPage />} />
        <Route path="/lenders" element={<LendersPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/audit" element={<AuditPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
