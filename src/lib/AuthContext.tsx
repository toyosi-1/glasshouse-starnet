import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { fetchUserByAuthId } from './db';
import { useStore } from '../store/useStore';
import type { User } from '../types';
import { resolveActiveSiteId } from '../utils/helpers';
import { MOCK_USERS } from '../data/mockData';

const DEMO_SESSION_KEY = 'glasshouse-demo-user';

function applyDemoUser(user: User) {
  useStore.setState(state => ({
    users: state.users.some(u => u.id === user.id) ? state.users : [...state.users, user],
    currentUser: user,
    activeSiteId: resolveActiveSiteId(user, state.currentUser, state.activeSiteId, state.users),
  }));
}

interface AuthContextValue {
  supabaseUser: SupabaseUser | null;
  appUser: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  demoLogin: (user: User) => void;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const DEMO_MODE = import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [supabaseUser, setSupabaseUser] = useState<SupabaseUser | null>(null);
  const [appUser, setAppUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const initializedForRef = useRef<string | null>(null);
  const demoUserRef = useRef<User | null>(null);
  const storeLogin = useStore(state => state.login);
  const storeLogout = useStore(state => state.logout);
  const initSupabase = useStore(state => state.initSupabase);

  useEffect(() => {
    const resolveUser = async (authUser: SupabaseUser | null) => {
      setSupabaseUser(authUser);
      if (!authUser?.email) {
        if (DEMO_MODE && demoUserRef.current) {
          setLoading(false);
          return;
        }
        initializedForRef.current = null;
        setAppUser(null);
        storeLogout();
        setLoading(false);
        return;
      }
      demoUserRef.current = null;
      try {
        const profile = await fetchUserByAuthId(authUser.id);
        if (!profile) {
          initializedForRef.current = null;
          await supabase.auth.signOut();
          return;
        }
        setAppUser(profile);
        // Populate currentUser immediately — portal pages read it before the
        // users fetch inside initSupabase resolves.
        useStore.setState(state => {
          const users = state.users.some(user => user.id === profile.id) ? state.users.map(user => user.id === profile.id ? profile : user) : [...state.users, profile];
          return { users, currentUser: profile, activeSiteId: resolveActiveSiteId(profile, state.currentUser, state.activeSiteId, users) };
        });
        if (initializedForRef.current !== profile.id) {
          initializedForRef.current = profile.id;
          // Fire-and-forget: the shell renders immediately; data streams in
          // via realtime subscriptions. The /login route redirects itself.
          void initSupabase(profile.id);
        } else {
          storeLogin(profile.id);
        }
      } catch (error) {
        console.error('[auth] failed to load profile or data:', error);
        initializedForRef.current = null;
        setAppUser(null);
        await supabase.auth.signOut().catch(() => undefined);
      } finally {
        setLoading(false);
      }
    };

    if (DEMO_MODE) {
      // Demo sessions are local-only; never block the login screen on Supabase.
      const saved = MOCK_USERS.find(u => u.id === sessionStorage.getItem(DEMO_SESSION_KEY));
      if (saved) {
        demoUserRef.current = saved;
        applyDemoUser(saved);
        setAppUser(saved);
        setLoading(false);
      } else {
        void resolveUser(null);
      }
      void supabase.auth.getUser().then(({ data: d }) => { if (d.user && !demoUserRef.current) void resolveUser(d.user); });
    } else {
      void supabase.auth.getUser().then(({ data }) => resolveUser(data.user));
    }
    const { data } = supabase.auth.onAuthStateChange((_event, session) => { void resolveUser(session?.user ?? null); });
    return () => data.subscription.unsubscribe();
  }, [initSupabase, storeLogin, storeLogout]);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/set-password` });
    if (error) throw error;
  };

  const demoLogin = (user: User) => {
    if (!DEMO_MODE) return;
    demoUserRef.current = user;
    sessionStorage.setItem(DEMO_SESSION_KEY, user.id);
    applyDemoUser(user);
    setAppUser(user);
    setLoading(false);
  };

  const logout = async () => {
    demoUserRef.current = null;
    sessionStorage.removeItem(DEMO_SESSION_KEY);
    setAppUser(null);
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return <AuthContext.Provider value={{ supabaseUser, appUser, loading, login, demoLogin, resetPassword, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
