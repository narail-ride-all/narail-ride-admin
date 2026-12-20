import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Car,
  Clock,
  Navigation,
  Phone,
  Power,
  Save,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleAuthButton } from '../components/AuthCard';
import { PWAInstallBanner } from '../components/PWAInstallBanner';
import {
  subscribeMyDriver,
  saveDriverProfile,
  toggleDriverOnline,
  subscribePendingRides,
  subscribeDriverRides,
  acceptRide,
  startRide,
  completeRide,
  cancelRide,
  readableError,
} from '../lib/narailRideService';
import {
  REGION_LABEL,
  VEHICLE_LIST,
  VEHICLE_LABEL,
  STATUS_SHORT_LABEL,
  formatTimeBn,
  type DriverProfileDoc,
  type UnifiedRideDoc,
  type VehicleType,
} from '../types/narailRide';

export const DriverPanelPage: React.FC = () => {
  const { user, profile, authReady } = useAuth();

  const [driver, setDriver] = useState<DriverProfileDoc | null>(null);
  const [pendingRides, setPendingRides] = useState<UnifiedRideDoc[]>([]);
  const [myRides, setMyRides] = useState<UnifiedRideDoc[]>([]);

  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    text: string;
    kind: 'success' | 'error';
  } | null>(null);

  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [vehicleTypeInput, setVehicleTypeInput] =
    useState<VehicleType>('easybike');
  const [vehicleNumberInput, setVehicleNumberInput] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [busyRideId, setBusyRideId] = useState<string | null>(null);
  const [showAllVehicles, setShowAllVehicles] = useState(true);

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
    if (!authReady || !user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError(null);

    const unsub = subscribeMyDriver(
      user.uid,
      (docData) => {
        setDriver(docData);
        if (docData) {
          setNameInput((prev) => prev || docData.name);
          setPhoneInput((prev) => prev || docData.phone);
          setVehicleTypeInput(docData.vehicleType);
          setVehicleNumberInput((prev) => prev || docData.vehicleNumber);
        } else {
          setNameInput((prev) => prev || profile?.name || user.displayName || '');
        }
        setLoading(false);
      },
      (msg) => {
        setDataError(msg);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [authReady, user, profile?.name]);

  const isApproved = Boolean(driver?.isApproved);

  useEffect(() => {
    if (!authReady || !user || !isApproved) {
      setPendingRides([]);
      setMyRides([]);
      return;
    }

    const onErr = (msg: string) => setDataError(msg);
    const unsubPending = subscribePendingRides(setPendingRides, onErr);
    const unsubMine = subscribeDriverRides(user.uid, setMyRides, onErr);

    return () => {
      unsubPending();
      unsubMine();
    };
  }, [authReady, user, isApproved]);

  const activeTrip = useMemo(
    () =>
      myRides.find((r) => r.status === 'accepted' || r.status === 'ongoing') ||
      null,
    [myRides]
  );

  const visiblePending = useMemo(
    () =>
      pendingRides.filter(
        (r) =>
          r.userId !== user?.uid &&
          (showAllVehicles || !driver || r.vehicleType === driver.vehicleType)
      ),
    [pendingRides, user?.uid, showAllVehicles, driver]
  );

  const completedHistory = useMemo(
    () => myRides.filter((r) => r.status === 'completed').slice(0, 20),
    [myRides]
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!nameInput.trim() || phoneInput.trim().length < 6) {
      notify('আপনার নাম ও সঠিক মোবাইল নম্বর দিন।', 'error');
      return;
    }

    setSavingProfile(true);
    try {
      await saveDriverProfile(
        user.uid,
        {
          name: nameInput,
          phone: phoneInput,
          vehicleType: vehicleTypeInput,
          vehicleNumber: vehicleNumberInput,
        },
        driver
      );
      setEditingProfile(false);
      notify(
        driver
          ? 'প্রোফাইল ও গাড়ির তথ্য আপডেট হয়েছে।'
          : 'ড্রাইভার রেজিস্ট্রেশন জমা হয়েছে! অ্যাডমিন অনুমোদন করলেই রাইড নিতে পারবেন।'
      );
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleOnline = async () => {
    if (!user || !driver || !driver.isApproved) return;
    setTogglingOnline(true);
    try {
      await toggleDriverOnline(user.uid, !driver.isOnline);
      notify(
        driver.isOnline
          ? 'আপনি এখন অফলাইন আছেন।'
          : 'আপনি এখন অনলাইন! নতুন রাইড রিকোয়েস্ট রিয়েল-টাইমে দেখাবে।'
      );
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleAccept = async (ride: UnifiedRideDoc) => {
    if (!driver) return;
    setBusyRideId(ride.id);
    try {
      await acceptRide(ride.id, driver);
      notify('রাইডটি গ্রহণ করা হয়েছে! যাত্রীর সাথে যোগাযোগ করুন।');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyRideId(null);
    }
  };

  const handleStart = async (rideId: string) => {
    setBusyRideId(rideId);
    try {
      await startRide(rideId);
      notify('রাইড শুরু হয়েছে!');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyRideId(null);
    }
  };

  const handleComplete = async (ride: UnifiedRideDoc) => {
    if (!user) return;
    setBusyRideId(ride.id);
    try {
      await completeRide(ride, user.uid);
      notify('রাইড সম্পন্ন হয়েছে এবং ভাড়া আপনার মোট আয়ে যুক্ত হয়েছে!');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyRideId(null);
    }
  };

  const handleCancel = async (rideId: string) => {
    setBusyRideId(rideId);
    try {
      await cancelRide(rideId);
      notify('রাইড বাতিল করা হয়েছে।');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyRideId(null);
    }
  };

  if (!authReady || (user && loading)) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-16 text-center text-sm text-slate-500">
        ড্রাইভার অ্যাপ লোড হচ্ছে...
      </div>
    );
  }

  // Signed-out Driver Landing / Login Page
  if (!user) {
    return (
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 md:py-12 space-y-8">
        <PWAInstallBanner variant="driver" dismissible={false} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-sm font-medium text-green-700">
              নড়াইল সদর · লোহাগড়া · কালিয়া — ড্রাইভার পার্টনার
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.2]">
              নিজের সময়ে গাড়ি চালান, সরাসরি আয় করুন নড়াইলেই।
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              ইজিবাইক/অটো, সিএনজি, মোটরবাইক বা প্রাইভেট কার নিয়ে যুক্ত হোন। অ্যাডমিন অনুমোদনের পর অনলাইন হলেই যাত্রীর রিকোয়েস্ট রিয়েল-টাইমে পাবেন।
            </p>
            <div className="pt-2">
              <GoogleAuthButton label="Google দিয়ে ড্রাইভার লগইন" />
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span className="h-10 w-10 rounded-xl bg-green-50 text-green-700 flex items-center justify-center shrink-0">
                <Car className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">সহজ প্রোফাইল ও গাড়ি সেটআপ</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  মোবাইল নম্বর, গাড়ির ধরন ও নম্বর দিয়ে দ্রুত আবেদন করুন।
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-4 border-t border-slate-100">
              <span className="h-10 w-10 rounded-xl bg-green-50 text-green-700 flex items-center justify-center shrink-0">
                <Navigation className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">লাইভ রাইড রিকোয়েস্ট</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  রিলোড ছাড়াই রিকোয়েস্ট গ্রহণ, শুরু ও সম্পন্ন করুন।
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-4 border-t border-slate-100">
              <span className="h-10 w-10 rounded-xl bg-green-50 text-green-700 flex items-center justify-center shrink-0">
                <Wallet className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">স্বচ্ছ আয়ের হিসাব</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  মোট আয় ও সম্পন্ন ট্রিপ সংখ্যা স্বয়ংক্রিয়ভাবে আপডেট হয়।
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const showProfileForm = !driver || editingProfile;

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-6 md:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs text-green-700 font-semibold">
            ড্রাইভার ড্যাশবোর্ড · {user.email}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {driver ? driver.name : 'ড্রাইভার প্রোফাইল সেটআপ'}
          </h1>
        </div>
        {driver && (
          <button
            type="button"
            onClick={() => {
              setNameInput(driver.name);
              setPhoneInput(driver.phone);
              setVehicleTypeInput(driver.vehicleType);
              setVehicleNumberInput(driver.vehicleNumber);
              setEditingProfile((prev) => !prev);
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[42px] self-start sm:self-auto"
          >
            {editingProfile ? 'ফর্ম বন্ধ করুন' : 'প্রোফাইল ও গাড়ি সম্পাদনা'}
          </button>
        )}
      </div>

      <PWAInstallBanner variant="driver" />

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

      {/* Driver Profile & Vehicle Setup Form */}
      {showProfileForm && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">
            {driver
              ? 'প্রোফাইল ও গাড়ির তথ্য আপডেট করুন'
              : 'ড্রাইভার হিসেবে নিবন্ধন করুন'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                পূর্ণ নাম *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="আপনার নাম"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                মোবাইল নম্বর *
              </label>
              <input
                type="tel"
                required
                maxLength={30}
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                যানবাহনের ধরন *
              </label>
              <select
                value={vehicleTypeInput}
                onChange={(e) =>
                  setVehicleTypeInput(e.target.value as VehicleType)
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-green-600 focus:outline-none min-h-[46px]"
              >
                {VEHICLE_LIST.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.labelBn} ({v.subtitle.split(' · ')[0]})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                গাড়ির নম্বর প্লেট / পরিচয়
              </label>
              <input
                type="text"
                maxLength={60}
                value={vehicleNumberInput}
                onChange={(e) => setVehicleNumberInput(e.target.value)}
                placeholder="যেমন: নড়াইল-থ-১১-২০২৫"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 cursor-pointer min-h-[48px]"
          >
            <Save className="h-4 w-4" />
            {savingProfile
              ? 'সংরক্ষণ হচ্ছে...'
              : driver
              ? 'পরিবর্তন সংরক্ষণ করুন'
              : 'আবেদন জমা দিন'}
          </button>
        </form>
      )}

      {/* Pending Admin Approval */}
      {driver && !driver.isApproved && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 flex items-start gap-3">
          <Clock className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900">
              অ্যাডমিন অনুমোদনের অপেক্ষায় আছে
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              আপনার প্রোফাইল ({VEHICLE_LABEL[driver.vehicleType]} ·{' '}
              {driver.phone}) সফলভাবে জমা হয়েছে। অ্যাডমিন প্যানেল থেকে অনুমোদন
              দিলেই এখানে সাথে সাথে অনলাইন বাটন ও রাইড রিকোয়েস্ট চালু হবে।
            </p>
          </div>
        </div>
      )}

      {/* Approved Driver Workspace */}
      {driver && driver.isApproved && (
        <div className="space-y-6">
          {/* Online / Offline Hero + Earnings KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p
                  className={`text-sm font-bold ${
                    driver.isOnline ? 'text-green-700' : 'text-slate-600'
                  }`}
                >
                  {driver.isOnline
                    ? 'অনলাইন (রিকোয়েস্ট চালু)'
                    : 'অফলাইন (বন্ধ)'}
                </p>
                <p className="text-xs text-slate-500">
                  {VEHICLE_LABEL[driver.vehicleType]}
                  {driver.vehicleNumber ? ` · ${driver.vehicleNumber}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={togglingOnline}
                onClick={handleToggleOnline}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-colors cursor-pointer min-h-[48px] whitespace-nowrap ${
                  driver.isOnline
                    ? 'bg-slate-900 text-white hover:bg-slate-800'
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                <Power className="h-4 w-4" />
                {togglingOnline
                  ? 'আপডেট হচ্ছে...'
                  : driver.isOnline
                  ? 'অফলাইন করুন'
                  : 'অনলাইন হন'}
              </button>
            </div>

            <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">মোট আয়</p>
              <p className="mt-1 text-2xl font-bold text-green-700 tabular-nums">
                ৳{driver.totalEarnings}
              </p>
            </div>

            <div className="md:col-span-3 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs text-slate-500">সম্পন্ন ট্রিপ</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {driver.completedRides} টি
              </p>
            </div>
          </div>

          {/* Active Trip */}
          {activeTrip && (
            <div className="rounded-2xl border-2 border-green-600 bg-green-50/40 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-green-800">
                    চলমান ট্রিপ · {STATUS_SHORT_LABEL[activeTrip.status]}
                  </p>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                    {activeTrip.userName}
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {REGION_LABEL[activeTrip.region]} ·{' '}
                    {VEHICLE_LABEL[activeTrip.vehicleType]}
                  </p>
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  ৳{activeTrip.estimatedFare}
                </p>
              </div>

              <div className="space-y-1 text-sm text-slate-700">
                <p>
                  <strong className="text-slate-900">পিকআপ:</strong>{' '}
                  {activeTrip.pickupLocation}
                </p>
                <p>
                  <strong className="text-slate-900">গন্তব্য:</strong>{' '}
                  {activeTrip.dropLocation}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {activeTrip.userPhone && (
                  <a
                    href={`tel:${activeTrip.userPhone}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 min-h-[46px]"
                  >
                    <Phone className="h-4 w-4 text-green-700" />
                    কল করুন
                  </a>
                )}

                {activeTrip.status === 'accepted' && (
                  <>
                    <button
                      type="button"
                      disabled={busyRideId === activeTrip.id}
                      onClick={() => handleStart(activeTrip.id)}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-green-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 cursor-pointer min-h-[46px]"
                    >
                      <Navigation className="h-4 w-4" />
                      রাইড শুরু করুন
                    </button>
                    <button
                      type="button"
                      disabled={busyRideId === activeTrip.id}
                      onClick={() => handleCancel(activeTrip.id)}
                      className="rounded-xl border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 cursor-pointer min-h-[46px]"
                    >
                      বাতিল
                    </button>
                  </>
                )}

                {activeTrip.status === 'ongoing' && (
                  <button
                    type="button"
                    disabled={busyRideId === activeTrip.id}
                    onClick={() => handleComplete(activeTrip)}
                    className="flex-1 sm:flex-none rounded-xl bg-green-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 cursor-pointer min-h-[46px]"
                  >
                    রাইড সম্পন্ন করুন
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Incoming Ride Requests */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">
                নতুন রাইড রিকোয়েস্ট ({visiblePending.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowAllVehicles((prev) => !prev)}
                className="text-xs font-semibold text-green-700 hover:underline cursor-pointer"
              >
                {showAllVehicles
                  ? 'শুধু আমার গাড়ির রিকোয়েস্ট দেখুন'
                  : 'সব গাড়ির রিকোয়েস্ট দেখুন'}
              </button>
            </div>

            {!driver.isOnline ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                নতুন রাইড রিকোয়েস্ট দেখতে উপরের বাটনে ক্লিক করে{' '}
                <strong className="text-slate-900">অনলাইন হন</strong>।
              </div>
            ) : activeTrip ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
                বর্তমান ট্রিপটি শেষ করার পর নতুন রিকোয়েস্ট গ্রহণ করতে পারবেন।
              </div>
            ) : visiblePending.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                এই মুহূর্তে কোনো নতুন রাইড রিকোয়েস্ট নেই। যাত্রী রাইড বুক করলেই এখানে সাথে সাথে দেখাবে।
              </div>
            ) : (
              visiblePending.map((ride) => (
                <div
                  key={ride.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm">
                      <span className="font-bold text-slate-900 tabular-nums">
                        ৳{ride.estimatedFare}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-xs text-slate-600">
                        {REGION_LABEL[ride.region]} ·{' '}
                        {VEHICLE_LABEL[ride.vehicleType]}
                      </span>
                    </div>
                    <p className="text-sm text-slate-900 font-medium">
                      {ride.pickupLocation} → {ride.dropLocation}
                    </p>
                    <p className="text-xs text-slate-500">
                      {ride.userName}
                      {ride.userPhone ? ` · ${ride.userPhone}` : ''} ·{' '}
                      {formatTimeBn(ride.createdAt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={busyRideId === ride.id}
                    onClick={() => handleAccept(ride)}
                    className="rounded-xl bg-green-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 cursor-pointer min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    {busyRideId === ride.id ? 'অপেক্ষা...' : 'রাইড গ্রহণ করুন'}
                  </button>
                </div>
              ))
            )}
          </section>

          {/* Completed Trips History */}
          <section className="pt-6 border-t border-slate-200 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              সম্পন্ন ট্রিপের তালিকা
            </h2>
            {completedHistory.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                এখনও কোনো ট্রিপ সম্পন্ন হয়নি।
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
                <table className="w-full min-w-[500px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3 px-4">রুট</th>
                      <th className="py-3 px-4">যাত্রী</th>
                      <th className="py-3 px-4">সময়</th>
                      <th className="py-3 px-4 text-right">ভাড়া</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {completedHistory.map((r) => (
                      <tr key={r.id}>
                        <td className="py-3 px-4">
                          {r.pickupLocation} → {r.dropLocation}
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {r.userName}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formatTimeBn(r.updatedAt || r.createdAt)}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-green-700 tabular-nums whitespace-nowrap">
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
      )}
    </div>
  );
};
