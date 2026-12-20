import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import {
  auth,
  db,
  isFirebaseConfigured,
  BOOTSTRAPPED_ADMIN_EMAIL,
  loginWithGoogle,
  logoutUser,
  getUserProfile,
  syncUserProfile,
  updateUserPhone,
} from '../firebase';
import { APP_MODE } from '../lib/appMode';

export type UserRole = 'user' | 'driver' | 'admin';

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  phone: string;
  photoURL?: string;
  role: UserRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  clearAuthError: () => void;
  refreshProfile: () => Promise<void>;
  savePhone: (phone: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function normalizeProfile(raw: Record<string, unknown>, fallbackUser: User): UserProfile {
  const name =
    (typeof raw.name === 'string' && raw.name.trim()) ||
    (typeof raw.displayName === 'string' && raw.displayName.trim()) ||
    fallbackUser.displayName ||
    fallbackUser.email?.split('@')[0] ||
    'ব্যবহারকারী';
  const role: UserRole =
    raw.role === 'admin' || raw.role === 'driver' || raw.role === 'user'
      ? raw.role
      : 'user';

  return {
    uid: String(raw.uid || fallbackUser.uid),
    name,
    email: String(raw.email || fallbackUser.email || ''),
    phone: typeof raw.phone === 'string' ? raw.phone : '',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
    role,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdminAllowlisted, setIsAdminAllowlisted] = useState(false);
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const defaultRoleForMode = APP_MODE === 'driver' ? 'driver' : 'user';

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (!firebaseUser) {
        setProfile(null);
        setIsAdminAllowlisted(false);
        setAuthReady(true);
        return;
      }

      try {
        const [synced, adminSnap] = await Promise.all([
          syncUserProfile(firebaseUser, defaultRoleForMode),
          db
            ? getDoc(doc(db, 'admins', firebaseUser.uid)).catch(() => null)
            : Promise.resolve(null),
        ]);
        setIsAdminAllowlisted(Boolean(adminSnap && adminSnap.exists()));
        if (synced) {
          setProfile(normalizeProfile(synced as Record<string, unknown>, firebaseUser));
        }
      } catch (err) {
        console.error('Failed to sync user profile:', err);
        setAuthError('প্রোফাইল লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [defaultRoleForMode]);

  const signIn = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setAuthError('Firebase কনফিগারেশন সেট করা হয়নি।');
      return;
    }
    setAuthError(null);
    setIsSigningIn(true);
    try {
      const { user: signedInUser, profile: userProfile } =
        await loginWithGoogle(defaultRoleForMode);
      setUser(signedInUser);
      if (userProfile) {
        setProfile(
          normalizeProfile(userProfile as Record<string, unknown>, signedInUser)
        );
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return;
      }
      console.error('Google Sign-In failed:', err);
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `এই ডোমেইনটি (${host}) Firebase Authentication-এ অনুমোদিত নয়। Firebase Console > Authentication > Settings > Authorized domains-এ এটি যুক্ত করুন।`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError('ব্রাউজার পপআপ ব্লক করেছে। পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।');
      } else {
        setAuthError('Google লগইন সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setIsSigningIn(false);
    }
  }, [defaultRoleForMode]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    try {
      await logoutUser();
      setUser(null);
      setProfile(null);
      setIsAdminAllowlisted(false);
    } catch (err) {
      console.error('Sign-Out failed:', err);
      setAuthError('লগআউট করতে সমস্যা হয়েছে।');
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth?.currentUser) return;
    try {
      const data = await getUserProfile(auth.currentUser.uid);
      if (data) {
        setProfile(normalizeProfile(data as Record<string, unknown>, auth.currentUser));
      }
    } catch (err) {
      console.error('Refresh profile failed:', err);
    }
  }, []);

  const savePhone = useCallback(
    async (phone: string) => {
      if (!auth?.currentUser) return;
      await updateUserPhone(auth.currentUser.uid, phone);
      setProfile((prev) => (prev ? { ...prev, phone: phone.trim().slice(0, 30) } : prev));
    },
    []
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const isBootstrapped = Boolean(
    user?.emailVerified &&
      user?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
  );
  const isAdmin = Boolean(
    user && (isBootstrapped || isAdminAllowlisted || profile?.role === 'admin')
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        authReady,
        isSigningIn,
        authError,
        signIn,
        signOut,
        clearAuthError,
        refreshProfile,
        savePhone,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
