import React from 'react';
import { LogOut } from 'lucide-react';
import { useAuth, type UserRole } from '../context/AuthContext';

const ROLE_LABELS: Record<UserRole, string> = {
  user: 'যাত্রী (user)',
  driver: 'ড্রাইভার (driver)',
  admin: 'অ্যাডমিন (admin)',
};

export const GoogleAuthButton: React.FC<{
  label?: string;
  className?: string;
}> = ({ label = 'Google দিয়ে লগইন করুন', className = '' }) => {
  const { signIn, isSigningIn } = useAuth();

  return (
    <button
      type="button"
      onClick={signIn}
      disabled={isSigningIn}
      className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer whitespace-nowrap min-h-[48px] ${className}`}
    >
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="currentColor"
      >
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      <span>{isSigningIn ? 'লগইন হচ্ছে...' : label}</span>
    </button>
  );
};

export const AccountSummaryCard: React.FC = () => {
  const { user, profile, authReady, signOut } = useAuth();

  if (!authReady) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
        <p className="text-sm text-slate-500">অ্যাকাউন্ট তথ্য যাচাই করা হচ্ছে...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            লগইন করা নেই
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            আপনার Gmail দিয়ে লগইন করলে তথ্য নিরাপদে Firestore-এর{' '}
            <code className="font-mono text-xs text-slate-800">users</code>{' '}
            কালেকশনে সংরক্ষিত হবে।
          </p>
        </div>
        <GoogleAuthButton className="w-full sm:w-auto" />
      </div>
    );
  }

  const role = profile?.role ?? 'user';

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        {user.photoURL ? (
          <img
            src={user.photoURL}
            alt={profile?.name || 'প্রোফাইল ছবি'}
            referrerPolicy="no-referrer"
            className="h-12 w-12 rounded-full object-cover border border-slate-200 shrink-0"
          />
        ) : (
          <div className="h-12 w-12 rounded-full bg-green-600 text-white font-semibold flex items-center justify-center shrink-0">
            {(profile?.name || user.email || 'U').charAt(0).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900 truncate">
            {profile?.name || user.displayName || 'ব্যবহারকারী'}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
            <span className="truncate">{profile?.email || user.email}</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="font-medium text-green-700">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={signOut}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[44px]"
      >
        <LogOut className="h-4 w-4" />
        লগআউট
      </button>
    </div>
  );
};
