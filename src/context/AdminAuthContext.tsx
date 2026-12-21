import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, isAbortError } from '../lib/api';
import type { Admin, AdminLoginResult } from '../lib/types';

interface AdminAuthContextValue {
  admin: Admin | null;
  checking: boolean;
  login: (email: string, password: string) => Promise<AdminLoginResult>;
  completeTwoFactor: (challengeToken: string, code: string) => Promise<Admin>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [checking, setChecking] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ admin: Admin }>('/api/admin/me', { skipAuthEvent: true });
      setAdmin(data.admin);
    } catch (error) {
      if (!isAbortError(error)) setAdmin(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onUnauthorized = () => setAdmin(null);
    window.addEventListener('vouch-admin-unauthorized', onUnauthorized);
    return () => window.removeEventListener('vouch-admin-unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AdminLoginResult> => {
    const data = await api<AdminLoginResult>('/api/admin/auth/login', {
      method: 'POST',
      body: { email, password },
      skipAuthEvent: true,
    });
    if (!('twoFactorRequired' in data)) {
      setAdmin(data.admin);
      setChecking(false);
    }
    return data;
  }, []);

  const completeTwoFactor = useCallback(async (challengeToken: string, code: string): Promise<Admin> => {
    const data = await api<{ admin: Admin }>('/api/auth/login/2fa', {
      method: 'POST',
      body: { challengeToken, code },
      skipAuthEvent: true,
    });
    setAdmin(data.admin);
    setChecking(false);
    return data.admin;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST', skipAuthEvent: true });
    } catch {
      // Clear the local session state even if the network call fails.
    }
    setAdmin(null);
  }, []);

  const value = useMemo(
    () => ({ admin, checking, login, completeTwoFactor, logout, refresh }),
    [admin, checking, login, completeTwoFactor, logout, refresh]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const context = useContext(AdminAuthContext);
  if (!context) throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  return context;
}
