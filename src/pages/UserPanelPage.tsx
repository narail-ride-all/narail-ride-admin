import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Car,
  Check,
  MapPin,
  Phone,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleAuthButton } from '../components/AuthCard';
import { PWAInstallBanner } from '../components/PWAInstallBanner';
import {
  subscribeFareSettings,
  subscribeMyRides,
  createRide,
  cancelRide,
  readableError,
} from '../lib/narailRideService';
import {
  DEFAULT_FARES,
  REGION_LIST,
  REGION_LABEL,
  VEHICLE_LIST,
  VEHICLE_LABEL,
  STATUS_LABEL,
  STATUS_SHORT_LABEL,
  computeFare,
  formatTimeBn,
  type FareSettingsDoc,
  type RegionKey,
  type RideStatus,
  type UnifiedRideDoc,
  type VehicleType,
} from '../types/narailRide';

const STEP_FLOW: { status: RideStatus; label: string }[] = [
  { status: 'pending', label: 'অপেক্ষমাণ' },
  { status: 'accepted', label: 'গ্রহণ হয়েছে' },
  { status: 'ongoing', label: 'চলমান' },
  { status: 'completed', label: 'সম্পন্ন' },
];

export const UserPanelPage: React.FC = () => {
  const { user, profile, authReady, savePhone } = useAuth();

  const [fares, setFares] = useState<FareSettingsDoc>(DEFAULT_FARES);
  const [rides, setRides] = useState<UnifiedRideDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    text: string;
    kind: 'success' | 'error';
  } | null>(null);

  const [region, setRegion] = useState<RegionKey>('narail_sadar');
  const [vehicleType, setVehicleType] = useState<VehicleType>('easybike');
  const [pickupLocation, setPickupLocation] = useState('');
  const [dropLocation, setDropLocation] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [distanceKm, setDistanceKm] = useState('3');
  const [booking, setBooking] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const notify = useCallback(
    (text: string, kind: 'success' | 'error' = 'success') => {
      setNotice({ text, kind });
    },
    []
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (profile?.phone && !userPhone) {
      setUserPhone(profile.phone);
    }
  }, [profile?.phone, userPhone]);

  useEffect(() => {
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError(null);
    let remaining = 2;
    const markDone = () => {
      remaining = Math.max(0, remaining - 1);
      if (remaining === 0) setLoading(false);
    };
    const onErr = (msg: string) => {
      setDataError(msg);
      markDone();
    };

    const unsubFares = subscribeFareSettings((data) => {
      setFares(data);
      markDone();
    }, onErr);

    const unsubRides = subscribeMyRides(
      user.uid,
      (rows) => {
        setRides(rows);
        markDone();
      },
      onErr
    );

    return () => {
      unsubFares();
      unsubRides();
    };
  }, [authReady, user]);

  const activeRegionConfig = useMemo(
    () => REGION_LIST.find((r) => r.key === region) || REGION_LIST[0],
    [region]
  );

  const distVal = Math.max(0, Number(distanceKm) || 0);
  const estimatedFare = useMemo(
    () => computeFare(fares, vehicleType, distVal),
    [fares, vehicleType, distVal]
  );

  const activeRide = useMemo(
    () =>
      rides.find(
        (r) =>
          r.status === 'pending' ||
          r.status === 'accepted' ||
          r.status === 'ongoing'
      ) || null,
    [rides]
  );

  const rideHistory = useMemo(
    () =>
      rides
        .filter((r) => r.status === 'completed' || r.status === 'cancelled')
        .slice(0, 20),
    [rides]
  );

  const handleBookRide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!pickupLocation.trim() || !dropLocation.trim()) {
      notify('পিকআপ ও গন্তব্যের ঠিকানা লিখুন।', 'error');
      return;
    }

    setBooking(true);
    try {
      const cleanPhone = userPhone.trim();
      if (cleanPhone && cleanPhone !== (profile?.phone || '')) {
        await savePhone(cleanPhone).catch(() => {});
      }

      await createRide({
        userId: user.uid,
        userName: profile?.name || user.displayName || 'যাত্রী',
        userPhone: cleanPhone,
        region,
        pickupLocation,
        dropLocation,
        vehicleType,
        distanceKm: distVal,
        estimatedFare,
      });

      setPickupLocation('');
      setDropLocation('');
      notify(
        'আপনার রাইড রিকোয়েস্ট পাঠানো হয়েছে! ড্রাইভার গ্রহণ করলেই এখানে লাইভ দেখাবে।'
      );
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBooking(false);
    }
  };

  const handleCancelRide = async (rideId: string) => {
    setCancellingId(rideId);
    try {
      await cancelRide(rideId);
      notify('রাইডটি বাতিল করা হয়েছে।');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setCancellingId(null);
    }
  };

  if (!authReady || (user && loading)) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-16 text-center text-sm text-slate-500">
        যাত্রী অ্যাপ লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-12 space-y-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-green-700"
        >
          <ArrowLeft className="h-4 w-4" />
          মূল পেজ
        </Link>
        <PWAInstallBanner variant="user" dismissible={false} />
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-green-50 text-green-700 flex items-center justify-center">
            <MapPin className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            রাইড বুক করতে লগইন করুন
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            নড়াইল সদর, লোহাগড়া ও কালিয়ায় দ্রুত ইজিবাইক, সিএনজি, মোটরবাইক বা প্রাইভেট কার বুক করতে Google দিয়ে লগইন করুন।
          </p>
          <div className="mt-6">
            <GoogleAuthButton label="Google দিয়ে লগইন করুন" />
          </div>
        </div>
      </div>
    );
  }

  const activeStepIndex = activeRide
    ? STEP_FLOW.findIndex((s) => s.status === activeRide.status)
    : -1;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 md:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs text-green-700 font-semibold">
            যাত্রী ড্যাশবোর্ড · {profile?.name || user.email}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            রাইড বুকিং করুন
          </h1>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 min-h-[42px] whitespace-nowrap self-start sm:self-auto"
        >
          <ArrowLeft className="h-4 w-4" />
          মূল পেজ
        </Link>
      </div>

      <PWAInstallBanner variant="user" />

      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
            notice.kind === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-green-200 bg-green-50 text-green-800'
          }`}
        >
          <span>{notice.text}</span>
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

      {dataError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {dataError}
        </div>
      )}

      {/* Live Active Ride */}
      {activeRide && (
        <section className="rounded-2xl border-2 border-green-600 bg-green-50/40 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-green-800">
                লাইভ রাইড স্ট্যাটাস · {STATUS_LABEL[activeRide.status]}
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">
                {activeRide.pickupLocation} → {activeRide.dropLocation}
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                {REGION_LABEL[activeRide.region]} ·{' '}
                {VEHICLE_LABEL[activeRide.vehicleType]}
                {activeRide.distanceKm > 0
                  ? ` · ${activeRide.distanceKm} কিমি`
                  : ''}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-slate-500">নির্ধারিত ভাড়া</p>
              <p className="text-2xl font-bold text-green-700 tabular-nums">
                ৳{activeRide.estimatedFare}
              </p>
            </div>
          </div>

          {/* 4-Step Progress Tracker */}
          <div className="grid grid-cols-4 gap-2">
            {STEP_FLOW.map((step, idx) => {
              const reached = activeStepIndex >= idx;
              return (
                <div key={step.status} className="space-y-1.5">
                  <div
                    className={`h-2 rounded-full transition-colors ${
                      reached ? 'bg-green-600' : 'bg-slate-200'
                    }`}
                  />
                  <p
                    className={`text-[11px] sm:text-xs font-semibold ${
                      reached ? 'text-green-800' : 'text-slate-400'
                    }`}
                  >
                    {step.label}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Driver Details (when accepted/ongoing) */}
          <div className="rounded-xl border border-green-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {activeRide.driverId ? (
              <div className="space-y-0.5">
                <p className="text-xs text-slate-500">নির্ধারিত ড্রাইভার</p>
                <p className="text-sm font-bold text-slate-900">
                  {activeRide.driverName || 'ড্রাইভার'}
                </p>
                {activeRide.driverPhone && (
                  <p className="text-xs text-slate-600 font-mono">
                    {activeRide.driverPhone}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-600">
                কাছাকাছি অনুমোদিত ড্রাইভার খোঁজা হচ্ছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন...
              </p>
            )}

            <div className="flex items-center gap-2 shrink-0">
              {activeRide.driverPhone && (
                <a
                  href={`tel:${activeRide.driverPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-green-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-green-700 min-h-[44px]"
                >
                  <Phone className="h-4 w-4" />
                  কল করুন
                </a>
              )}
              {(activeRide.status === 'pending' ||
                activeRide.status === 'accepted') && (
                <button
                  type="button"
                  disabled={cancellingId === activeRide.id}
                  onClick={() => handleCancelRide(activeRide.id)}
                  className="rounded-xl border border-red-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer min-h-[44px]"
                >
                  {cancellingId === activeRide.id
                    ? 'বাতিল হচ্ছে...'
                    : 'রাইড বাতিল করুন'}
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Booking Form */}
      {!activeRide && (
        <form
          onSubmit={handleBookRide}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
        >
          <div className="lg:col-span-7 space-y-5">
            {/* Step 1: Region & Route */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                ১. এলাকা ও ঠিকানা নির্বাচন করুন
              </h2>

              <div className="flex flex-wrap gap-2">
                {REGION_LIST.map((r) => (
                  <button
                    key={r.key}
                    type="button"
                    onClick={() => setRegion(r.key)}
                    className={`rounded-xl border px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer min-h-[40px] ${
                      region === r.key
                        ? 'border-green-600 bg-green-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-green-600'
                    }`}
                  >
                    {r.labelBn}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-500">
                  জনপ্রিয় পিকআপ পয়েন্ট ({activeRegionConfig.labelBn}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {activeRegionConfig.popularSpots.map((spot) => (
                    <button
                      key={spot}
                      type="button"
                      onClick={() => setPickupLocation(spot)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer min-h-[36px] ${
                        pickupLocation === spot
                          ? 'border-green-600 bg-green-50 text-green-800'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-green-500'
                      }`}
                    >
                      {spot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    পিকআপ লোকেশন *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={pickupLocation}
                    onChange={(e) => setPickupLocation(e.target.value)}
                    placeholder="কোথা থেকে উঠবেন?"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-green-600 focus:outline-none min-h-[46px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    গন্তব্য (ড্রপ লোকেশন) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={dropLocation}
                    onChange={(e) => setDropLocation(e.target.value)}
                    placeholder="কোথায় যাবেন?"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-green-600 focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    আপনার মোবাইল নম্বর
                  </label>
                  <input
                    type="tel"
                    maxLength={30}
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    আনুমানিক দূরত্ব (কিমি)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    step="0.5"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Vehicle Cards */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">
                ২. যানবাহন নির্বাচন করুন
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {VEHICLE_LIST.map((v) => {
                  const fare = computeFare(fares, v.key, distVal);
                  const selected = vehicleType === v.key;
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() => setVehicleType(v.key)}
                      className={`text-left rounded-2xl border p-4 transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                        selected
                          ? 'border-green-600 bg-green-50/70'
                          : 'border-slate-200 bg-white hover:border-green-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-green-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Car className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {v.labelBn}
                          </p>
                          <p className="text-xs text-slate-500">{v.subtitle}</p>
                        </div>
                      </div>
                      <span className="text-base font-bold text-slate-900 tabular-nums shrink-0">
                        ৳{fare}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Summary Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
              <h2 className="text-base font-bold text-slate-900">
                ৩. ভাড়ার সারসংক্ষেপ
              </h2>

              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between text-slate-600">
                  <span>এলাকা</span>
                  <span className="font-medium text-slate-900">
                    {REGION_LABEL[region]}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>যানবাহন</span>
                  <span className="font-medium text-slate-900">
                    {VEHICLE_LABEL[vehicleType]}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>বেস ভাড়া (অ্যাডমিন নির্ধারিত)</span>
                  <span className="tabular-nums">
                    ৳
                    {
                      fares[
                        VEHICLE_LIST.find((v) => v.key === vehicleType)!
                          .fareField
                      ]
                    }
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>দূরত্ব চার্জ ({distVal} কিমি)</span>
                  <span className="tabular-nums">
                    ৳
                    {Math.round(
                      distVal *
                        VEHICLE_LIST.find((v) => v.key === vehicleType)!
                          .perKmRate
                    )}
                  </span>
                </div>

                <div className="pt-3 mt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-base font-bold text-slate-900">
                    মোট আনুমানিক ভাড়া
                  </span>
                  <span className="text-2xl font-bold text-green-700 tabular-nums">
                    ৳{estimatedFare}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={booking}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-3.5 text-base font-bold text-white hover:bg-green-700 disabled:opacity-60 transition-colors cursor-pointer min-h-[52px]"
              >
                <Check className="h-5 w-5" />
                {booking ? 'বুকিং পাঠানো হচ্ছে...' : 'রাইড বুক করুন'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Ride History */}
      <section className="pt-6 border-t border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">ট্রিপ হিস্টোরি</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            মোট {rideHistory.length} টি
          </span>
        </div>

        {rideHistory.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            এখনও কোনো সম্পন্ন বা বাতিল করা ট্রিপ নেই।
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full min-w-[580px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">রুট</th>
                  <th className="py-3 px-4">যানবাহন</th>
                  <th className="py-3 px-4">ড্রাইভার</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4">সময়</th>
                  <th className="py-3 px-4 text-right">ভাড়া</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rideHistory.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-900">
                        {r.pickupLocation}
                      </span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span className="text-slate-700">{r.dropLocation}</span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {VEHICLE_LABEL[r.vehicleType]}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {r.driverName || '—'}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          r.status === 'completed'
                            ? 'text-green-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {STATUS_SHORT_LABEL[r.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTimeBn(r.updatedAt || r.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      ৳{r.estimatedFare}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
