import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { AccountSummaryCard, GoogleAuthButton } from '../components/AuthCard';
import { PWAInstallBanner } from '../components/PWAInstallBanner';
import { useAuth } from '../context/AuthContext';

const HERO_IMAGE = '/src/assets/images/narail_ride_hero_1797695313894.jpg';

const HIGHLIGHTS = [
  {
    title: 'দ্রুত রাইড বুকিং',
    description:
      'বাসস্ট্যান্ড, বাজার, হাসপাতাল বা যেকোনো লোকেশন থেকে মুহূর্তেই ইজিবাইক, সিএনজি, বাইক বা অ্যাম্বুলেন্স বুক করুন।',
    Icon: Clock,
  },
  {
    title: 'স্বচ্ছ ও ন্যায্য ভাড়া',
    description:
      'রাইড নিশ্চিত করার আগেই দূরত্ব ও সময় অনুযায়ী নির্ধারিত ভাড়া, প্রোমো ছাড় এবং পেমেন্ট মাধ্যম দেখে নিন।',
    Icon: Wallet,
  },
  {
    title: 'লাইভ ট্র্যাকিং ও জরুরি SOS',
    description:
      'রাইডের প্রতিটি ধাপ রিয়েল-টাইমে দেখুন এবং যেকোনো জরুরি পরিস্থিতিতে এক ট্যাপেই SOS সাপোর্ট পাঠান।',
    Icon: ShieldCheck,
  },
];

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const [imgError, setImgError] = useState(false);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      {/* PWA Install Banner */}
      <div className="pt-5">
        <PWAInstallBanner variant="user" />
      </div>

      {/* Hero Section */}
      <section className="pt-6 pb-10 md:pt-10 md:pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-sm font-medium text-green-700">
            নড়াইল সদর · লোহাগড়া · কালিয়া
          </p>
          <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.18]">
            নড়াইলের প্রতিটি পথে, নিরাপদ রাইড এখন হাতের মুঠোয়।
          </h1>
          <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            নড়াইল রাইড যাত্রী অ্যাপে লগইন করে সহজেই কাছাকাছি ইজিবাইক/অটো, সিএনজি, মোটরবাইক বা প্রাইভেট কার বুক করুন।
          </p>

          <div className="mt-7 flex flex-col sm:flex-row sm:items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 transition-colors min-h-[48px] whitespace-nowrap"
              >
                রাইড বুকিং ড্যাশবোর্ডে যান
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <GoogleAuthButton label="Google দিয়ে শুরু করুন" />
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-500">
            <span>ইজিবাইক / অটো</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>সিএনজি</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>মোটরবাইক</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>প্রাইভেট কার</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] w-full overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-green-50 via-white to-emerald-100">
            {!imgError ? (
              <img
                src={HERO_IMAGE}
                alt="নড়াইল শহরের সবুজ সড়কে ইলেকট্রিক অটোরিকশা ও মোটরবাইক"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
                <span className="h-14 w-14 rounded-2xl bg-green-600 text-white flex items-center justify-center">
                  <MapPin className="h-7 w-7" />
                </span>
                <p className="mt-4 text-lg font-semibold text-slate-900">
                  নড়াইল রাইড — Narail Ride
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  নিরাপদ ও সহজ লোকাল রাইড-শেয়ারিং সেবা
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Account Status */}
      <section className="pb-10 md:pb-12" aria-label="অ্যাকাউন্ট অবস্থা">
        <AccountSummaryCard />
      </section>

      {/* Rider Highlights */}
      <section className="py-10 md:py-12 border-t border-slate-200">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {HIGHLIGHTS.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3"
            >
              <div className="h-11 w-11 rounded-xl bg-green-50 text-green-700 flex items-center justify-center">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
