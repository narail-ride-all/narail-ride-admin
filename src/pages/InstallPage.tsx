import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Share2, Smartphone, X } from 'lucide-react';
import { PWAInstallBanner } from '../components/PWAInstallBanner';
import { QrCodesSection } from '../components/qr/QrCodesSection';

export const InstallPage: React.FC = () => {
  const [notice, setNotice] = useState<{
    message: string;
    kind: 'success' | 'error';
  } | null>(null);

  const handleNotify = (message: string, kind: 'success' | 'error' = 'success') => {
    setNotice({ message, kind });
    setTimeout(() => setNotice(null), 4000);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 md:py-10 space-y-8">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-mono text-green-700 font-medium">
            /install · Admin QR & PWA Center
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            অ্যাপ ইনস্টল ও QR স্টিকার
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            যাত্রী ও ড্রাইভার অ্যাপের আলাদা ডোমেইন লিংক দিয়ে QR স্টিকার ডাউনলোড বা প্রিন্ট করুন।
          </p>
        </div>

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 min-h-[42px] whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          অ্যাডমিন প্যানেলে ফিরুন
        </Link>
      </div>

      {notice && (
        <div
          role="status"
          className={`no-print rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            notice.kind === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="বন্ধ করুন"
            className="p-1 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Primary Install Banner */}
      <PWAInstallBanner variant="admin" dismissible={false} />

      {/* Platform Instructions */}
      <section className="no-print grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <Smartphone className="h-4 w-4 text-green-700" />
            <span>Android / Chrome</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            উপরের <strong>&quot;অ্যাপ ইনস্টল করুন (Install App)&quot;</strong> বাটনে চাপ দিলে সরাসরি ইনস্টল পপ-আপ আসবে। তারপর Install চাপলেই হোম স্ক্রিনে অ্যাপ যুক্ত হয়ে যাবে।
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
            <Share2 className="h-4 w-4 text-green-700" />
            <span>iPhone / Safari</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            Share আইকনে চাপ দিয়ে <strong>&apos;Add to Home Screen&apos;</strong> সিলেক্ট করুন।
          </p>
        </div>
      </section>

      {/* QR Code Download & Print Section */}
      <section className="space-y-4">
        <div className="no-print">
          <h2 className="text-xl font-bold text-slate-900">
            QR কোড স্টিকার ডাউনলোড ও প্রিন্ট
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            ইজিবাইক, সিএনজি, বাসস্ট্যান্ড বা দোকানে লাগানোর জন্য প্রস্তুত স্টিকার।
          </p>
        </div>
        <QrCodesSection onNotify={handleNotify} />
      </section>
    </div>
  );
};
