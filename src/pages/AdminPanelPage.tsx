import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Car,
  QrCode,
  ReceiptText,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleAuthButton } from '../components/AuthCard';
import { PWAInstallBanner } from '../components/PWAInstallBanner';
import { QrCodesTab } from '../components/admin/QrCodesTab';
import {
  subscribeAllRides,
  subscribeAllDrivers,
  subscribeAllUsers,
  subscribeFareSettings,
  saveFareSettings,
  setDriverApproval,
  cancelRide,
  readableError,
} from '../lib/narailRideService';
import {
  DEFAULT_FARES,
  REGION_LABEL,
  VEHICLE_LABEL,
  STATUS_SHORT_LABEL,
  formatTimeBn,
  type AppUserDoc,
  type DriverProfileDoc,
  type FareSettingsDoc,
  type UnifiedRideDoc,
} from '../types/narailRide';

type AdminView = 'rides' | 'drivers' | 'users' | 'fares' | 'qr';

const NAV_TABS: {
  id: AdminView;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'rides', label: 'লাইভ রাইড', Icon: Car },
  { id: 'drivers', label: 'ড্রাইভার অনুমোদন', Icon: ShieldCheck },
  { id: 'users', label: 'ব্যবহারকারী', Icon: Users },
  { id: 'fares', label: 'ভাড়া সেটিংস', Icon: ReceiptText },
  { id: 'qr', label: 'QR কোড ও প্রিন্ট', Icon: QrCode },
];

export const AdminPanelPage: React.FC = () => {
  const { user, profile, isAdmin, authReady, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminView>('rides');

  const [rides, setRides] = useState<UnifiedRideDoc[]>([]);
  const [drivers, setDrivers] = useState<DriverProfileDoc[]>([]);
  const [users, setUsers] = useState<AppUserDoc[]>([]);
  const [fares, setFares] = useState<FareSettingsDoc>(DEFAULT_FARES);

  const [easybikeInput, setEasybikeInput] = useState(String(DEFAULT_FARES.easybikeBase));
  const [cngInput, setCngInput] = useState(String(DEFAULT_FARES.cngBase));
  const [motorbikeInput, setMotorbikeInput] = useState(String(DEFAULT_FARES.motorbikeBase));
  const [carInput, setCarInput] = useState(String(DEFAULT_FARES.carBase));
  const [savingFares, setSavingFares] = useState(false);

  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    message: string;
    kind: 'success' | 'error';
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const notify = useCallback(
    (message: string, kind: 'success' | 'error' = 'success') => {
      setNotice({ message, kind });
    },
    []
  );

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setDataError(null);
    let pending = 4;
    const markLoaded = () => {
      pending = Math.max(0, pending - 1);
      if (pending === 0) setLoading(false);
    };
    const onErr = (msg: string) => {
      setDataError(msg);
      markLoaded();
    };

    const unsubs = [
      subscribeAllRides((rows) => {
        setRides(rows);
        markLoaded();
      }, onErr),
      subscribeAllDrivers((rows) => {
        setDrivers(rows);
        markLoaded();
      }, onErr),
      subscribeAllUsers((rows) => {
        setUsers(rows);
        markLoaded();
      }, onErr),
      subscribeFareSettings((docData) => {
        setFares(docData);
        setEasybikeInput(String(docData.easybikeBase));
        setCngInput(String(docData.cngBase));
        setMotorbikeInput(String(docData.motorbikeBase));
        setCarInput(String(docData.carBase));
        markLoaded();
      }, onErr),
    ];

    return () => unsubs.forEach((fn) => fn());
  }, [authReady, user, isAdmin]);

  const kpis = useMemo(() => {
    const pendingDrivers = drivers.filter((d) => !d.isApproved).length;
    const liveRides = rides.filter(
      (r) =>
        r.status === 'pending' ||
        r.status === 'accepted' ||
        r.status === 'ongoing'
    ).length;
    const completedRides = rides.filter((r) => r.status === 'completed');
    const totalRevenue = completedRides.reduce(
      (sum, r) => sum + (Number(r.estimatedFare) || 0),
      0
    );
    return {
      totalUsers: users.length,
      totalDrivers: drivers.length,
      pendingDrivers,
      liveRides,
      completedCount: completedRides.length,
      totalRevenue,
    };
  }, [rides, drivers, users]);

  const handleToggleApproval = async (driver: DriverProfileDoc) => {
    setBusyId(driver.uid);
    try {
      const next = !driver.isApproved;
      await setDriverApproval(driver.uid, next);
      notify(
        next
          ? `${driver.name}-কে অনুমোদন দেওয়া হয়েছে।`
          : `${driver.name}-কে ব্লক করা হয়েছে এবং অফলাইন করা হয়েছে।`
      );
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelRide = async (rideId: string) => {
    setBusyId(rideId);
    try {
      await cancelRide(rideId);
      notify('রাইডটি বাতিল করা হয়েছে।');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveFares = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFares(true);
    try {
      await saveFareSettings({
        easybikeBase: Number(easybikeInput),
        cngBase: Number(cngInput),
        motorbikeBase: Number(motorbikeInput),
        carBase: Number(carInput),
      });
      notify('বেস ভাড়া আপডেট হয়েছে! ইউজার অ্যাপে সাথে সাথে কার্যকর হবে।');
    } catch (err) {
      notify(readableError(err), 'error');
    } finally {
      setSavingFares(false);
    }
  };

  if (!authReady) {
    return (
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-16 text-center text-sm text-slate-500">
        অ্যাডমিন অ্যাক্সেস যাচাই করা হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-12 space-y-5">
        <PWAInstallBanner variant="admin" />
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-green-50 text-green-700 flex items-center justify-center">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            অ্যাডমিন লগইন
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            নড়াইল রাইড অ্যাডমিন প্যানেল ব্যবহার করতে আপনার অনুমোদিত Google অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <div className="mt-6">
            <GoogleAuthButton label="Admin Google লগইন" />
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto h-12 w-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">
            অ্যাক্সেস অনুমোদিত নয়
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            আপনার বর্তমান অ্যাকাউন্ট{' '}
            <strong className="text-slate-900">{user.email}</strong> (রোল:{' '}
            <code className="font-mono">{profile?.role || 'user'}</code>) অ্যাডমিন
            হিসেবে অনুমোদিত নয়। অনুগ্রহ করে{' '}
            <code className="font-mono text-slate-800">
              verifiedride355@gmail.com
            </code>{' '}
            অথবা অনুমোদিত অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন।
          </p>
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              onClick={signOut}
              className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-700 cursor-pointer min-h-[44px]"
            >
              অন্য অ্যাকাউন্টে লগইন করুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-6 md:py-8 space-y-6">
      {/* Header */}
      <div className="no-print pb-5 border-b border-slate-200">
        <p className="text-xs font-semibold text-green-700">
          অ্যাডমিন কন্ট্রোল প্যানেল · {user.email}
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          নড়াইল রাইড অ্যাডমিন ড্যাশবোর্ড
        </h1>
      </div>

      <PWAInstallBanner variant="admin" />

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

      {dataError && (
        <div
          role="alert"
          className="no-print rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {dataError}
        </div>
      )}

      {/* Live KPI Strip */}
      <div className="no-print grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'মোট ব্যবহারকারী', value: kpis.totalUsers },
          { label: 'মোট ড্রাইভার', value: kpis.totalDrivers },
          {
            label: 'অনুমোদন বাকি',
            value: kpis.pendingDrivers,
            warn: kpis.pendingDrivers > 0,
          },
          { label: 'চলমান রাইড', value: kpis.liveRides },
          { label: 'সম্পন্ন রাইড', value: kpis.completedCount },
          { label: 'মোট ভাড়া লেনদেন', value: `৳${kpis.totalRevenue}` },
        ].map((item) => (
          <div
            key={item.label}
            className={`rounded-2xl border bg-white px-4 py-3.5 ${
              item.warn ? 'border-amber-300' : 'border-slate-200'
            }`}
          >
            <p className="text-xs text-slate-500">{item.label}</p>
            <p
              className={`mt-1 text-2xl font-bold tabular-nums ${
                item.warn ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tab Bar */}
      <div className="no-print overflow-x-auto pb-1">
        <div className="flex items-center gap-2 w-max">
          {NAV_TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const badge =
              id === 'drivers'
                ? kpis.pendingDrivers
                : id === 'rides'
                ? kpis.liveRides
                : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
                  active
                    ? 'border-green-600 bg-green-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-green-600'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
                {badge > 0 && (
                  <span className="tabular-nums opacity-90">({badge})</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          রিয়েল-টাইম ডেটা লোড হচ্ছে...
        </div>
      ) : activeTab === 'rides' ? (
        <section className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          {rides.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              এখনও কোনো রাইড তৈরি হয়নি।
            </p>
          ) : (
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">রুট ও এলাকা</th>
                  <th className="py-3 px-4">যানবাহন</th>
                  <th className="py-3 px-4">যাত্রী</th>
                  <th className="py-3 px-4">ড্রাইভার</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-right">ভাড়া</th>
                  <th className="py-3 px-4">সময়</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rides.map((r) => {
                  const canCancel =
                    r.status === 'pending' ||
                    r.status === 'accepted' ||
                    r.status === 'ongoing';
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">
                          {r.pickupLocation} → {r.dropLocation}
                        </p>
                        <p className="text-xs text-slate-500">
                          {REGION_LABEL[r.region]}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700">
                        {VEHICLE_LABEL[r.vehicleType]}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-900">{r.userName}</p>
                        {r.userPhone && (
                          <p className="text-xs font-mono text-slate-500">
                            {r.userPhone}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-900">{r.driverName || '—'}</p>
                        {r.driverPhone && (
                          <p className="text-xs font-mono text-slate-500">
                            {r.driverPhone}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            r.status === 'completed'
                              ? 'text-green-700'
                              : r.status === 'cancelled'
                              ? 'text-slate-500'
                              : 'text-amber-700'
                          }`}
                        >
                          {STATUS_SHORT_LABEL[r.status]}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-bold tabular-nums whitespace-nowrap">
                        ৳{r.estimatedFare}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatTimeBn(r.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {canCancel ? (
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleCancelRide(r.id)}
                            className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                          >
                            বাতিল
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      ) : activeTab === 'drivers' ? (
        <section className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          {drivers.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              এখনও কোনো ড্রাইভার নিবন্ধন করেনি।
            </p>
          ) : (
            <table className="w-full min-w-[740px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">ড্রাইভারের নাম</th>
                  <th className="py-3 px-4">মোবাইল</th>
                  <th className="py-3 px-4">যানবাহন</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-right">সম্পন্ন ট্রিপ</th>
                  <th className="py-3 px-4 text-right">মোট আয়</th>
                  <th className="py-3 px-4 text-right">অনুমোদন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {drivers.map((d) => (
                  <tr key={d.uid} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {d.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {d.phone}
                    </td>
                    <td className="py-3 px-4">
                      <p className="text-slate-800">
                        {VEHICLE_LABEL[d.vehicleType]}
                      </p>
                      {d.vehicleNumber && (
                        <p className="text-xs text-slate-500">
                          {d.vehicleNumber}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs">
                      <span
                        className={`font-semibold ${
                          d.isApproved ? 'text-green-700' : 'text-amber-700'
                        }`}
                      >
                        {d.isApproved ? 'অনুমোদিত' : 'অপেক্ষমাণ/ব্লক'}
                      </span>
                      <span className="mx-1.5 text-slate-300">·</span>
                      <span className="text-slate-500">
                        {d.isOnline ? 'অনলাইন' : 'অফলাইন'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {d.completedRides}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      ৳{d.totalEarnings}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === d.uid}
                        onClick={() => handleToggleApproval(d)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          d.isApproved
                            ? 'border border-red-300 text-red-700 hover:bg-red-50'
                            : 'bg-green-600 text-white hover:bg-green-700'
                        }`}
                      >
                        {d.isApproved ? 'ব্লক করুন' : 'অনুমোদন দিন'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : activeTab === 'users' ? (
        <section className="rounded-2xl border border-slate-200 bg-white overflow-x-auto">
          {users.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              কোনো ব্যবহারকারী পাওয়া যায়নি।
            </p>
          ) : (
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4">নাম</th>
                  <th className="py-3 px-4">ইমেইল</th>
                  <th className="py-3 px-4">মোবাইল</th>
                  <th className="py-3 px-4">রোল</th>
                  <th className="py-3 px-4">যোগদান</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <tr key={u.uid} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {u.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">
                      {u.phone || '—'}
                    </td>
                    <td className="py-3 px-4 font-semibold text-xs text-green-700">
                      {u.role}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatTimeBn(u.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : activeTab === 'fares' ? (
        <form
          onSubmit={handleSaveFares}
          className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              গ্লোবাল বেস ভাড়া সেটিংস (settings/fares)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              এখানে সংরক্ষণ করলেই ইউজার ও ড্রাইভার অ্যাপে ভাড়া সাথে সাথে আপডেট হবে। বর্তমান মান: ইজিবাইক ৳{fares.easybikeBase}, সিএনজি ৳{fares.cngBase}, বাইক ৳{fares.motorbikeBase}, কার ৳{fares.carBase}।
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ইজিবাইক / অটো বেস ভাড়া (৳)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                required
                value={easybikeInput}
                onChange={(e) => setEasybikeInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                সিএনজি বেস ভাড়া (৳)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                required
                value={cngInput}
                onChange={(e) => setCngInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                মোটরবাইক বেস ভাড়া (৳)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                required
                value={motorbikeInput}
                onChange={(e) => setMotorbikeInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                প্রাইভেট কার বেস ভাড়া (৳)
              </label>
              <input
                type="number"
                min={0}
                max={50000}
                required
                value={carInput}
                onChange={(e) => setCarInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums focus:border-green-600 focus:outline-none min-h-[46px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={savingFares}
            className="rounded-xl bg-green-600 px-6 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60 cursor-pointer min-h-[48px]"
          >
            {savingFares ? 'সংরক্ষণ হচ্ছে...' : 'ভাড়া সংরক্ষণ করুন'}
          </button>
        </form>
      ) : (
        <QrCodesTab onNotify={notify} />
      )}
    </div>
  );
};
