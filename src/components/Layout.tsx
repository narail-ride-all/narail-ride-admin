import React from 'react';
import { X } from 'lucide-react';
import { Navbar } from './Navbar';
import { OfflineIndicator } from './OfflineIndicator';
import { useAuth } from '../context/AuthContext';
import { APP_MODE, APP_MODE_META } from '../lib/appMode';

export const Layout: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { authError, clearAuthError } = useAuth();
  const modeMeta = APP_MODE_META[APP_MODE];

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar />

      {authError && (
        <div
          role="alert"
          className="bg-red-50 border-b border-red-200 px-4 py-2.5 text-sm text-red-800"
        >
          <div className="mx-auto max-w-6xl flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="বার্তা বন্ধ করুন"
              className="p-1 text-red-700 hover:text-red-900 cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 pb-12">{children}</main>

      <footer className="border-t border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 text-center sm:text-left text-sm text-slate-600">
          <span>{modeMeta.footerLabel}</span>
        </div>
      </footer>

      <OfflineIndicator />
    </div>
  );
};
