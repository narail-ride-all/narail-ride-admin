import React from 'react';
import { Link } from 'react-router-dom';
import { LogOut, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { APP_MODE, APP_MODE_META } from '../lib/appMode';

export const Navbar: React.FC = () => {
  const { user, profile, authReady, isSigningIn, signIn, signOut } = useAuth();
  const modeMeta = APP_MODE_META[APP_MODE];

  return (
    <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="mx-auto max-w-6xl h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Brand wordmark for the active deployment mode */}
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 rounded-md"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-green-600 text-white shrink-0">
            <MapPin className="h-4 w-4" strokeWidth={2.5} />
          </span>
          {modeMeta.brandLabel}
        </Link>

        {/* Primary auth action */}
        <div className="flex items-center gap-3 shrink-0">
          {!authReady ? (
            <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
              লোড হচ্ছে...
            </span>
          ) : user ? (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-800 hover:border-slate-400 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
              title={`${profile?.name || user.email} — লগআউট`}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={profile?.name || 'প্রোফাইল ছবি'}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover shrink-0"
                />
              ) : null}
              <span className="hidden sm:inline max-w-[120px] truncate">
                {(profile?.name || user.displayName || 'অ্যাকাউন্ট').split(' ')[0]}
              </span>
              <LogOut className="h-4 w-4 text-slate-600 shrink-0" />
              <span className="sm:hidden">লগআউট</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={signIn}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center rounded-xl bg-green-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              {isSigningIn ? 'লগইন হচ্ছে...' : 'Google লগইন'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
