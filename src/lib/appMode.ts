export type AppMode = 'user' | 'driver' | 'admin';

function resolveAppMode(): AppMode {
  const raw = String(import.meta.env.VITE_APP_MODE ?? '')
    .trim()
    .toLowerCase();

  if (raw === 'driver' || raw === 'admin' || raw === 'user') {
    return raw;
  }

  // Default fallback when VITE_APP_MODE is not set
  return 'user';
}

export const APP_MODE: AppMode = resolveAppMode();

export interface AppModeMeta {
  brandLabel: string;
  pageTitle: string;
  appleTitle: string;
  manifest: string;
  themeColor: string;
  footerLabel: string;
}

export const APP_MODE_META: Record<AppMode, AppModeMeta> = {
  user: {
    brandLabel: 'নড়াইল রাইড',
    pageTitle: 'নড়াইল রাইড — যাত্রী অ্যাপ',
    appleTitle: 'Narail Ride',
    manifest: '/manifest-user.json',
    themeColor: '#16a34a',
    footerLabel: 'নড়াইল রাইড · Narail Ride · © ২০২৬',
  },
  driver: {
    brandLabel: 'নড়াইল রাইড ড্রাইভার',
    pageTitle: 'নড়াইল রাইড — ড্রাইভার অ্যাপ',
    appleTitle: 'NR Driver',
    manifest: '/manifest-rider.json',
    themeColor: '#15803d',
    footerLabel: 'নড়াইল রাইড ড্রাইভার · Narail Ride Driver · © ২০২৬',
  },
  admin: {
    brandLabel: 'নড়াইল রাইড অ্যাডমিন',
    pageTitle: 'নড়াইল রাইড — অ্যাডমিন প্যানেল',
    appleTitle: 'NR Admin',
    manifest: '/manifest-admin.json',
    themeColor: '#166534',
    footerLabel: 'নড়াইল রাইড অ্যাডমিন · Narail Ride Admin · © ২০২৬',
  },
};
