import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

type PanelVariant = 'user' | 'driver' | 'admin' | 'general';

const PANEL_COPY: Record<
  PanelVariant,
  { title: string; subtitle: string; buttonLabel: string }
> = {
  user: {
    title: 'নড়াইল রাইড যাত্রী অ্যাপ ইনস্টল করুন',
    subtitle: 'হোম স্ক্রিন থেকে এক ট্যাপেই দ্রুত রাইড বুক করুন।',
    buttonLabel: 'অ্যাপ ইনস্টল করুন (Install App)',
  },
  driver: {
    title: 'নড়াইল রাইড ড্রাইভার অ্যাপ ইনস্টল করুন',
    subtitle: 'সহজে অনলাইন থাকুন ও তাৎক্ষণিক রাইড রিকোয়েস্ট পান।',
    buttonLabel: 'অ্যাপ ইনস্টল করুন (Install App)',
  },
  admin: {
    title: 'অ্যাডমিন প্যানেল অ্যাপ ইনস্টল করুন',
    subtitle: 'মোবাইল বা ডেস্কটপে সরাসরি ফুল-স্ক্রিন অ্যাপ হিসেবে খুলুন।',
    buttonLabel: 'অ্যাপ ইনস্টল করুন (Install App)',
  },
  general: {
    title: 'নড়াইল রাইড অ্যাপ ইনস্টল করুন',
    subtitle: 'ব্রাউজারের অ্যাড্রেস বার ছাড়াই একদম আসল অ্যাপের মতো ব্যবহার করুন।',
    buttonLabel: 'অ্যাপ ইনস্টল করুন (Install App)',
  },
};

export const PWAInstallBanner: React.FC<{
  variant?: PanelVariant;
  dismissible?: boolean;
  className?: string;
}> = ({ variant = 'general', dismissible = true, className = '' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Never show once running as an installed standalone PWA
  if (isInstalled || dismissed) {
    return null;
  }

  const copy = PANEL_COPY[variant];

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <div
        className={`no-print rounded-2xl border border-green-200 bg-green-50/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-green-600 text-white flex items-center justify-center shrink-0">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-slate-900">
              {copy.title}
            </h2>
            {isIOS ? (
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                iPhone/Safari: <strong>Share</strong> আইকনে চাপ দিয়ে{' '}
                <strong>&apos;Add to Home Screen&apos;</strong> সিলেক্ট করুন।
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {copy.subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-green-700 transition-colors cursor-pointer whitespace-nowrap min-h-[44px]"
          >
            {isIOS && !isInstallable ? (
              <Share className="h-4 w-4 shrink-0" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span>{copy.buttonLabel}</span>
          </button>

          {dismissible && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="ব্যানার বন্ধ করুন"
              className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-green-200 bg-white text-slate-500 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="অ্যাপ ইনস্টল নির্দেশনা"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-start justify-between gap-4">
              <h3 className="text-lg font-bold text-slate-900">
                {isIOS ? 'iPhone / Safari-তে ইনস্টল' : 'মোবাইলে ইনস্টল করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="বন্ধ করুন"
                className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>
                  Share আইকনে চাপ দিয়ে &apos;Add to Home Screen&apos; সিলেক্ট করুন।
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600">
                  <li>
                    Safari ব্রাউজারের নিচে <strong>Share</strong> আইকনে চাপ দিন।
                  </li>
                  <li>
                    নিচে স্ক্রোল করে <strong>Add to Home Screen</strong> সিলেক্ট করুন।
                  </li>
                  <li>
                    উপরে ডানদিকে <strong>Add</strong> বাটনে ট্যাপ করুন।
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>
                  আপনার ব্রাউজারে সরাসরি ইনস্টল পপ-আপ না আসলে ম্যানুয়ালি ইনস্টল করুন:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-600">
                  <li>
                    ব্রাউজারের উপরে ডানদিকে <strong>মেনু (⋮)</strong> আইকনে চাপ দিন।
                  </li>
                  <li>
                    <strong>&quot;Install app&quot;</strong> অথবা{' '}
                    <strong>&quot;Add to Home screen&quot;</strong> সিলেক্ট করুন।
                  </li>
                  <li>
                    <strong>Install</strong> চাপলে হোম স্ক্রিনে অ্যাপ আইকন চলে আসবে।
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-6 w-full rounded-xl bg-green-600 py-2.5 text-sm font-semibold text-white hover:bg-green-700 transition-colors cursor-pointer min-h-[44px]"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
