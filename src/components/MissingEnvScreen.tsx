import React from 'react';
import { AlertTriangle, MapPin } from 'lucide-react';
import { APP_MODE, APP_MODE_META } from '../lib/appMode';
import { missingFirebaseEnvVars } from '../firebase';

export const MissingEnvScreen: React.FC = () => {
  const meta = APP_MODE_META[APP_MODE];

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-green-600 text-white shrink-0">
            <MapPin className="h-5 w-5" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {meta.brandLabel}
            </h1>
            <p className="text-xs text-slate-500">
              Firebase কনফিগারেশন প্রয়োজন
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1 text-sm text-amber-950">
            <p className="font-semibold">
              প্রয়োজনীয় Environment Variable পাওয়া যায়নি।
            </p>
            <p className="text-amber-900 leading-relaxed">
              অ্যাপটি চালু করার আগে আপনার লোকাল <code className="font-mono">.env</code> ফাইল অথবা Netlify ড্যাশবোর্ডের{' '}
              <strong>Site settings → Environment variables</strong>-এ নিচের ভেরিয়েবলগুলো সেট করে পুনরায় ডিপ্লয় করুন:
            </p>
          </div>
        </div>

        <ul className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 font-mono text-xs text-slate-800">
          {missingFirebaseEnvVars.map((key) => (
            <li key={key} className="flex items-center justify-between gap-2">
              <span className="break-all font-semibold">{key}</span>
              <span className="text-red-600 shrink-0 font-sans font-medium">
                অনুপস্থিত
              </span>
            </li>
          ))}
        </ul>

        <p className="text-xs text-slate-500 leading-relaxed">
          উদাহরণ দেখতে প্রজেক্টের <code className="font-mono">.env.example</code> ফাইলটি অনুসরণ করুন। সেটআপ শেষ হলে পেজটি রিলোড করুন।
        </p>
      </div>
    </div>
  );
};
