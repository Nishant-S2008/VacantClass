import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { UserProfile, UserRole } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  role: UserRole;
  isLoading: boolean;
  error: string | null;
  isConfigured: boolean;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signOut: () => Promise<void>;
  switchDemoRole: (role: UserRole) => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Fallback demo user profiles
const DEMO_PROFILES: Record<UserRole, UserProfile> = {
  Teacher: {
    id: 'user-teacher-sarah',
    full_name: 'Dr. Sarah Jenkins',
    email: 's.jenkins@campus.edu',
    role: 'teacher',
    department: 'Computer Science & Engineering',
    avatar_url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150',
  },
  CR: {
    id: 'user-cr-rahul',
    full_name: 'Rahul Sharma',
    email: 'rahul.sharma@campus.edu',
    role: 'cr',
    department: 'Computer Science',
    section: 'CS-A (2024-28)',
    avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
  },
  Admin: {
    id: 'user-admin-operations',
    full_name: 'Campus Administrator',
    email: 'admin@campus.edu',
    role: 'admin',
    department: 'Office of Academic Space Planning',
  },
};

const DEMO_ROLE_STORAGE_KEY = 'vacantclass_demo_role_v1';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>(() => {
    if (configured) return 'Teacher';
    try {
      const saved = localStorage.getItem(DEMO_ROLE_STORAGE_KEY) as UserRole | null;
      if (saved === 'Teacher' || saved === 'CR' || saved === 'Admin') {
        return saved;
      }
    } catch {}
    return 'Teacher';
  });
  const [profile, setProfile] = useState<UserProfile | null>(() => DEMO_PROFILES[role]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Helper to map DB profile role ('admin' | 'cr' | 'teacher') to UI UserRole
  const mapDbRoleToUserRole = (dbRole: string): UserRole => {
    if (dbRole === 'admin') return 'Admin';
    if (dbRole === 'cr') return 'CR';
    return 'Teacher';
  };

  // Fetch user profile from public.profiles
  const fetchProfile = useCallback(async (userId: string, userEmail?: string) => {
    try {
      const { data, error: profileErr } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (profileErr) {
        console.warn('Profile fetch warning (falling back to user metadata):', profileErr.message);
        // Fallback: construct from auth session
        const fallbackProfile: UserProfile = {
          id: userId,
          full_name: userEmail?.split('@')[0] || 'Authenticated User',
          email: userEmail || '',
          role: 'teacher',
        };
        setProfile(fallbackProfile);
        setRole('Teacher');
        return;
      }

      if (data) {
        setProfile(data as UserProfile);
        setRole(mapDbRoleToUserRole(data.role));
      }
    } catch (err: any) {
      console.error('Error fetching profile:', err);
    }
  }, []);

  // Initialize auth listener
  useEffect(() => {
    if (!configured) {
      // Offline / Demo mode
      setIsLoading(false);
      return;
    }

    // 1. Check current session
    supabase.auth.getSession().then(({ data: { session }, error: sessionErr }) => {
      if (sessionErr) {
        console.error('Session error:', sessionErr);
      }
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user.id, session.user.email);
      }
      setIsLoading(false);
    });

    // 2. Subscribe to auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user.id, session.user.email);
      } else {
        setUser(null);
        setProfile(null);
      }
      setIsLoading(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [configured, fetchProfile]);

  // Sign In with email & password
  const signIn = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    setIsLoading(true);
    setError(null);

    // If Supabase is not configured with real keys, simulate successful demo authentication
    if (!configured) {
      setTimeout(() => {
        const lowerEmail = email.toLowerCase();
        let targetRole: UserRole = 'Teacher';
        if (lowerEmail.includes('admin')) targetRole = 'Admin';
        else if (lowerEmail.includes('rahul') || lowerEmail.includes('cr') || lowerEmail.includes('priya')) targetRole = 'CR';

        const demoProf = DEMO_PROFILES[targetRole];
        setProfile({ ...demoProf, email });
        setRole(targetRole);
        setIsLoading(false);
      }, 500);

      return { success: true };
    }

    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authErr) {
        setError(authErr.message);
        setIsLoading(false);
        return { success: false, error: authErr.message };
      }

      if (data.user) {
        setUser(data.user);
        await fetchProfile(data.user.id, data.user.email);
      }

      setIsLoading(false);
      return { success: true };
    } catch (err: any) {
      const msg = err.message || 'Authentication error';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  };

  // Sign Out
  const signOut = async () => {
    setIsLoading(true);
    if (configured) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setIsLoading(false);
  };

  // Quick switch role in demo mode (persisted across refresh)
  const switchDemoRole = (newRole: UserRole) => {
    setRole(newRole);
    setProfile(DEMO_PROFILES[newRole]);
    try {
      localStorage.setItem(DEMO_ROLE_STORAGE_KEY, newRole);
    } catch {}
  };

  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        isLoading,
        error,
        isConfigured: configured,
        signIn,
        signOut,
        switchDemoRole,
        clearError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
