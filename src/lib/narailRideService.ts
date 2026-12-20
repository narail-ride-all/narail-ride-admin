import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  limit,
  setDoc,
  updateDoc,
  writeBatch,
  increment,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import {
  DEFAULT_FARES,
  toMillis,
  type AppUserDoc,
  type DriverProfileDoc,
  type FareSettingsDoc,
  type RegionKey,
  type UnifiedRideDoc,
  type VehicleType,
} from '../types/narailRide';

export function readableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'অনুমতির সমস্যা (permission-denied)। আপনার Firebase Console-এ আপডেট করা firestore.rules পাবলিশ করা আছে কিনা যাচাই করুন।';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Firestore-এর দৈনিক ফ্রি কোটা শেষ হয়ে গেছে।';
  }
  if (raw.includes('offline') || raw.includes('unavailable')) {
    return 'ইন্টারনেট সংযোগ বা Firebase ডাটাবেস সংযোগে সমস্যা হচ্ছে।';
  }
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed.error) return parsed.error;
  } catch {
    // plain string
  }
  return 'কাজটি সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।';
}

function normalizeRide(id: string, raw: Record<string, unknown>): UnifiedRideDoc {
  const vehicleType: VehicleType =
    raw.vehicleType === 'easybike' ||
    raw.vehicleType === 'cng' ||
    raw.vehicleType === 'motorbike' ||
    raw.vehicleType === 'car'
      ? raw.vehicleType
      : 'easybike';
  const region: RegionKey =
    raw.region === 'narail_sadar' || raw.region === 'lohagora' || raw.region === 'kalia'
      ? raw.region
      : 'narail_sadar';
  const status =
    raw.status === 'pending' ||
    raw.status === 'accepted' ||
    raw.status === 'ongoing' ||
    raw.status === 'completed' ||
    raw.status === 'cancelled'
      ? raw.status
      : 'pending';

  return {
    id,
    userId: String(raw.userId || ''),
    userName: String(raw.userName || 'যাত্রী'),
    userPhone: String(raw.userPhone || ''),
    driverId: String(raw.driverId || ''),
    driverName: String(raw.driverName || ''),
    driverPhone: String(raw.driverPhone || ''),
    region,
    pickupLocation: String(raw.pickupLocation || ''),
    dropLocation: String(raw.dropLocation || ''),
    vehicleType,
    distanceKm: Number(raw.distanceKm) || 0,
    estimatedFare: Number(raw.estimatedFare) || 0,
    status,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

function sortByCreatedDesc<T extends { createdAt?: unknown; updatedAt?: unknown }>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      (toMillis(b.createdAt) || toMillis(b.updatedAt)) -
      (toMillis(a.createdAt) || toMillis(a.updatedAt))
  );
}

/* ==================== SETTINGS (settings/fares) ==================== */

export function subscribeFareSettings(
  onData: (fares: FareSettingsDoc) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const path = 'settings/fares';
  return onSnapshot(
    doc(db, 'settings', 'fares'),
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_FARES });
        return;
      }
      const d = snap.data();
      onData({
        docId: 'fares',
        easybikeBase: Number(d.easybikeBase) >= 0 ? Number(d.easybikeBase) : DEFAULT_FARES.easybikeBase,
        cngBase: Number(d.cngBase) >= 0 ? Number(d.cngBase) : DEFAULT_FARES.cngBase,
        motorbikeBase: Number(d.motorbikeBase) >= 0 ? Number(d.motorbikeBase) : DEFAULT_FARES.motorbikeBase,
        carBase: Number(d.carBase) >= 0 ? Number(d.carBase) : DEFAULT_FARES.carBase,
        updatedAt: d.updatedAt,
      });
    },
    (error) => {
      console.error('subscribeFareSettings failed:', error);
      onData({ ...DEFAULT_FARES });
      onError?.(readableError(error));
    }
  );
}

export async function saveFareSettings(fares: {
  easybikeBase: number;
  cngBase: number;
  motorbikeBase: number;
  carBase: number;
}): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = 'settings/fares';
  try {
    await setDoc(doc(db, 'settings', 'fares'), {
      docId: 'fares',
      easybikeBase: Math.max(0, Math.min(50000, Math.round(Number(fares.easybikeBase) || 0))),
      cngBase: Math.max(0, Math.min(50000, Math.round(Number(fares.cngBase) || 0))),
      motorbikeBase: Math.max(0, Math.min(50000, Math.round(Number(fares.motorbikeBase) || 0))),
      carBase: Math.max(0, Math.min(50000, Math.round(Number(fares.carBase) || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ==================== PASSENGER (USER) ==================== */

export function subscribeMyRides(
  userId: string,
  onData: (rides: UnifiedRideDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const path = 'rides';
  const q = query(
    collection(db, path),
    where('userId', '==', userId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => normalizeRide(d.id, d.data()));
      onData(sortByCreatedDesc(rows));
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeMyRides error:', error);
    }
  );
}

export async function createRide(input: {
  userId: string;
  userName: string;
  userPhone: string;
  region: RegionKey;
  pickupLocation: string;
  dropLocation: string;
  vehicleType: VehicleType;
  distanceKm: number;
  estimatedFare: number;
}): Promise<string> {
  if (!db) throw new Error('Firebase is not configured');
  const ref = doc(collection(db, 'rides'));
  const path = `rides/${ref.id}`;
  try {
    await setDoc(ref, {
      id: ref.id,
      userId: input.userId,
      userName: input.userName.trim().slice(0, 120) || 'যাত্রী',
      userPhone: input.userPhone.trim().slice(0, 30),
      driverId: '',
      driverName: '',
      driverPhone: '',
      region: input.region,
      pickupLocation: input.pickupLocation.trim().slice(0, 200),
      dropLocation: input.dropLocation.trim().slice(0, 200),
      vehicleType: input.vehicleType,
      distanceKm: Math.max(0, Math.min(500, Number(input.distanceKm) || 0)),
      estimatedFare: Math.max(0, Math.min(100000, Math.round(Number(input.estimatedFare) || 0))),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelRide(rideId: string): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ==================== DRIVER ==================== */

export function subscribeMyDriver(
  uid: string,
  onData: (driver: DriverProfileDoc | null) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  return onSnapshot(
    doc(db, 'drivers', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        uid: String(d.uid || uid),
        name: String(d.name || ''),
        phone: String(d.phone || ''),
        vehicleType:
          d.vehicleType === 'easybike' ||
          d.vehicleType === 'cng' ||
          d.vehicleType === 'motorbike' ||
          d.vehicleType === 'car'
            ? d.vehicleType
            : 'easybike',
        vehicleNumber: String(d.vehicleNumber || ''),
        isApproved: Boolean(d.isApproved),
        isOnline: Boolean(d.isOnline),
        totalEarnings: Number(d.totalEarnings) || 0,
        completedRides: Number(d.completedRides) || 0,
        updatedAt: d.updatedAt,
      });
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeMyDriver error:', error);
    }
  );
}

export async function saveDriverProfile(
  uid: string,
  input: {
    name: string;
    phone: string;
    vehicleType: VehicleType;
    vehicleNumber: string;
  },
  existing: DriverProfileDoc | null
): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const ref = doc(db, 'drivers', uid);
  const path = `drivers/${uid}`;
  try {
    if (!existing) {
      await setDoc(ref, {
        uid,
        name: input.name.trim().slice(0, 120),
        phone: input.phone.trim().slice(0, 30),
        vehicleType: input.vehicleType,
        vehicleNumber: input.vehicleNumber.trim().slice(0, 60),
        isApproved: false,
        isOnline: false,
        totalEarnings: 0,
        completedRides: 0,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(ref, {
      name: input.name.trim().slice(0, 120),
      phone: input.phone.trim().slice(0, 30),
      vehicleType: input.vehicleType,
      vehicleNumber: input.vehicleNumber.trim().slice(0, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function toggleDriverOnline(
  uid: string,
  isOnline: boolean
): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = `drivers/${uid}`;
  try {
    await updateDoc(doc(db, 'drivers', uid), {
      isOnline,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribePendingRides(
  onData: (rides: UnifiedRideDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(
    collection(db, 'rides'),
    where('status', '==', 'pending'),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => normalizeRide(d.id, d.data()));
      onData(sortByCreatedDesc(rows));
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribePendingRides error:', error);
    }
  );
}

export function subscribeDriverRides(
  driverId: string,
  onData: (rides: UnifiedRideDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(
    collection(db, 'rides'),
    where('driverId', '==', driverId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => normalizeRide(d.id, d.data()));
      onData(sortByCreatedDesc(rows));
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeDriverRides error:', error);
    }
  );
}

export async function acceptRide(
  rideId: string,
  driver: DriverProfileDoc
): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      driverId: driver.uid,
      driverName: driver.name.slice(0, 120),
      driverPhone: driver.phone.slice(0, 30),
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function startRide(rideId: string): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = `rides/${rideId}`;
  try {
    await updateDoc(doc(db, 'rides', rideId), {
      status: 'ongoing',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function completeRide(
  ride: UnifiedRideDoc,
  driverUid: string
): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const batch = writeBatch(db);
  batch.update(doc(db, 'rides', ride.id), {
    status: 'completed',
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'drivers', driverUid), {
    totalEarnings: increment(Math.max(0, Math.round(ride.estimatedFare))),
    completedRides: increment(1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rides/${ride.id}`);
  }
}

/* ==================== ADMIN ==================== */

export function subscribeAllRides(
  onData: (rides: UnifiedRideDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(collection(db, 'rides'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => normalizeRide(d.id, d.data()));
      onData(sortByCreatedDesc(rows));
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeAllRides error:', error);
    }
  );
}

export function subscribeAllDrivers(
  onData: (drivers: DriverProfileDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(collection(db, 'drivers'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const raw = d.data();
        return {
          uid: String(raw.uid || d.id),
          name: String(raw.name || ''),
          phone: String(raw.phone || ''),
          vehicleType:
            raw.vehicleType === 'easybike' ||
            raw.vehicleType === 'cng' ||
            raw.vehicleType === 'motorbike' ||
            raw.vehicleType === 'car'
              ? raw.vehicleType
              : 'easybike',
          vehicleNumber: String(raw.vehicleNumber || ''),
          isApproved: Boolean(raw.isApproved),
          isOnline: Boolean(raw.isOnline),
          totalEarnings: Number(raw.totalEarnings) || 0,
          completedRides: Number(raw.completedRides) || 0,
          updatedAt: raw.updatedAt,
        } satisfies DriverProfileDoc;
      });
      onData(rows);
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeAllDrivers error:', error);
    }
  );
}

export function subscribeAllUsers(
  onData: (users: AppUserDoc[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  if (!db) return () => {};
  const q = query(collection(db, 'users'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => {
        const raw = d.data();
        return {
          uid: String(raw.uid || d.id),
          name: String(raw.name || raw.displayName || 'ব্যবহারকারী'),
          email: String(raw.email || ''),
          phone: String(raw.phone || ''),
          photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
          role:
            raw.role === 'admin' || raw.role === 'driver' || raw.role === 'user'
              ? raw.role
              : 'user',
          createdAt: raw.createdAt,
          updatedAt: raw.updatedAt,
        } satisfies AppUserDoc;
      });
      onData(sortByCreatedDesc(rows));
    },
    (error) => {
      onError?.(readableError(error));
      console.error('subscribeAllUsers error:', error);
    }
  );
}

export async function setDriverApproval(
  driverUid: string,
  isApproved: boolean
): Promise<void> {
  if (!db) throw new Error('Firebase is not configured');
  const path = `drivers/${driverUid}`;
  try {
    await updateDoc(doc(db, 'drivers', driverUid), {
      isApproved,
      ...(isApproved ? {} : { isOnline: false }),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
