import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from '../lib/api';
import { SystemCapabilities, UserProfile } from '../types/memory';

interface AuthContextValue {
  user: UserProfile | null;
  isDemoSession: boolean;
  capabilities: SystemCapabilities | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, fullName: string) => Promise<void>;
  enterDemo: () => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [capabilities, setCapabilities] = useState<SystemCapabilities | null>(null);
  const [loading, setLoading] = useState(true);

  const bootstrap = useCallback(async () => {
    try {
      const healthRes = await api.health();
      setCapabilities(healthRes.capabilities);
    } catch {
      setCapabilities({
        mode: 'demo',
        supabaseConfigured: false,
        geminiConfigured: false,
        pgvectorEnabled: false,
        storageBucket: 'memories',
      });
    }

    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const res = await api.me();
      setUser(res.user);
      setIsDemoSession(res.isDemoSession);
    } catch {
      setStoredToken(null);
      setUser(null);
      setIsDemoSession(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const login = async (email: string, password: string) => {
    const res = await api.login({ email, password });
    setStoredToken(res.token);
    setUser(res.user);
    setIsDemoSession(res.isDemoSession);
  };

  const register = async (email: string, password: string, fullName: string) => {
    const res = await api.register({ email, password, fullName });
    setStoredToken(res.token);
    setUser(res.user);
    setIsDemoSession(res.isDemoSession);
  };

  const enterDemo = async () => {
    const res = await api.enterDemo();
    setStoredToken(res.token);
    setUser(res.user);
    setIsDemoSession(res.isDemoSession);
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setIsDemoSession(false);
  };

  const refreshProfile = async () => {
    const res = await api.me();
    setUser(res.user);
    setIsDemoSession(res.isDemoSession);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isDemoSession,
        capabilities,
        loading,
        login,
        register,
        enterDemo,
        logout,
        refreshProfile,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
