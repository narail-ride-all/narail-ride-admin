export type VehicleType = 'easybike' | 'cng' | 'motorbike' | 'car';
export type RegionKey = 'narail_sadar' | 'lohagora' | 'kalia';
export type RideStatus =
  | 'pending'
  | 'accepted'
  | 'ongoing'
  | 'completed'
  | 'cancelled';

export interface AppUserDoc {
  uid: string;
  name: string;
  email: string;
  phone: string;
  photoURL?: string;
  role: 'user' | 'driver' | 'admin';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DriverProfileDoc {
  uid: string;
  name: string;
  phone: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  isApproved: boolean;
  isOnline: boolean;
  totalEarnings: number;
  completedRides: number;
  updatedAt?: unknown;
}

export interface UnifiedRideDoc {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  driverId: string;
  driverName: string;
  driverPhone: string;
  region: RegionKey;
  pickupLocation: string;
  dropLocation: string;
  vehicleType: VehicleType;
  distanceKm: number;
  estimatedFare: number;
  status: RideStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FareSettingsDoc {
  docId: 'fares';
  easybikeBase: number;
  cngBase: number;
  motorbikeBase: number;
  carBase: number;
  updatedAt?: unknown;
}

export const DEFAULT_FARES: FareSettingsDoc = {
  docId: 'fares',
  easybikeBase: 30,
  cngBase: 50,
  motorbikeBase: 40,
  carBase: 250,
};

export const VEHICLE_LIST: {
  key: VehicleType;
  labelBn: string;
  subtitle: string;
  perKmRate: number;
  fareField: 'easybikeBase' | 'cngBase' | 'motorbikeBase' | 'carBase';
}[] = [
  {
    key: 'easybike',
    labelBn: 'ইজিবাইক / অটো',
    subtitle: 'Easybike / Auto · ৪–৬ জন',
    perKmRate: 10,
    fareField: 'easybikeBase',
  },
  {
    key: 'cng',
    labelBn: 'সিএনজি',
    subtitle: 'CNG · ৩ জন',
    perKmRate: 15,
    fareField: 'cngBase',
  },
  {
    key: 'motorbike',
    labelBn: 'মোটরবাইক',
    subtitle: 'Motorbike · ১ জন',
    perKmRate: 12,
    fareField: 'motorbikeBase',
  },
  {
    key: 'car',
    labelBn: 'প্রাইভেট কার',
    subtitle: 'Private Car · ৪ জন',
    perKmRate: 35,
    fareField: 'carBase',
  },
];

export const VEHICLE_LABEL: Record<VehicleType, string> = {
  easybike: 'ইজিবাইক / অটো',
  cng: 'সিএনজি',
  motorbike: 'মোটরবাইক',
  car: 'প্রাইভেট কার',
};

export const REGION_LIST: {
  key: RegionKey;
  labelBn: string;
  popularSpots: string[];
}[] = [
  {
    key: 'narail_sadar',
    labelBn: 'নড়াইল সদর',
    popularSpots: ['রূপগঞ্জ বাজার', 'নড়াইল বাসস্ট্যান্ড', 'নড়াইল সদর হাসপাতাল', 'চিত্রা ব্রিজ', 'কলেজ রোড'],
  },
  {
    key: 'lohagora',
    labelBn: 'লোহাগড়া',
    popularSpots: ['লোহাগড়া বাজার', 'লক্ষীপাশা', 'লোহাগড়া বাসস্ট্যান্ড', 'নলদী', 'মধুমতি ঘাট'],
  },
  {
    key: 'kalia',
    labelBn: 'কালিয়া',
    popularSpots: ['কালিয়া বাজার', 'কালিয়া উপজেলা', 'নড়াগাতী', 'বড়দিয়া', 'পেরুলী'],
  },
];

export const REGION_LABEL: Record<RegionKey, string> = {
  narail_sadar: 'নড়াইল সদর',
  lohagora: 'লোহাগড়া',
  kalia: 'কালিয়া',
};

export const STATUS_LABEL: Record<RideStatus, string> = {
  pending: 'অপেক্ষমাণ (Pending)',
  accepted: 'গ্রহণ হয়েছে (Accepted)',
  ongoing: 'চলমান (Ongoing)',
  completed: 'সম্পন্ন (Completed)',
  cancelled: 'বাতিল (Cancelled)',
};

export const STATUS_SHORT_LABEL: Record<RideStatus, string> = {
  pending: 'অপেক্ষমাণ',
  accepted: 'গ্রহণ হয়েছে',
  ongoing: 'চলমান',
  completed: 'সম্পন্ন',
  cancelled: 'বাতিল',
};

export function computeFare(
  fares: FareSettingsDoc,
  vehicleType: VehicleType,
  distanceKm: number
): number {
  const cfg =
    VEHICLE_LIST.find((v) => v.key === vehicleType) || VEHICLE_LIST[0];
  const base = Number(fares[cfg.fareField]) || 0;
  const dist = Math.max(0, Number(distanceKm) || 0);
  return Math.max(0, Math.round(base + dist * cfg.perKmRate));
}

export function formatTimeBn(value: unknown): string {
  if (!value) return '—';
  let date: Date | null = null;
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    date = (value as { toDate: () => Date }).toDate();
  } else if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = Number((value as { seconds: number }).seconds);
    if (Number.isFinite(secs)) date = new Date(secs * 1000);
  } else if (value instanceof Date) {
    date = value;
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('bn-BD', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function toMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'object' && value !== null && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    return Number((value as { seconds: number }).seconds) * 1000;
  }
  return 0;
}
