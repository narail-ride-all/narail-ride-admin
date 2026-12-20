export interface CollectionSpec {
  name: string;
  labelBn: string;
  purpose: string;
  phase: string;
}

export const FIRESTORE_COLLECTIONS: CollectionSpec[] = [
  {
    name: 'users',
    labelBn: 'ইউজার প্রোফাইল',
    purpose: 'Google লগইনের পর নাম, ইমেইল ও রোল (user / driver / admin) সংরক্ষণ',
    phase: 'ধাপ ১ (সক্রিয়)',
  },
  {
    name: 'zones',
    labelBn: 'সার্ভিস জোন',
    purpose: 'নড়াইল সদর, লোহাগড়া, কালিয়াসহ চালু এরিয়াগুলোর তালিকা ও স্ট্যাটাস',
    phase: 'ধাপ ২ (প্রস্তাবিত)',
  },
  {
    name: 'vehicles',
    labelBn: 'গাড়ির ধরন',
    purpose: 'ইজিবাইক/অটো, সিএনজি, মোটরবাইক, প্রাইভেট কার ও আসন সংখ্যা',
    phase: 'ধাপ ২ (প্রস্তাবিত)',
  },
  {
    name: 'pricing_rules',
    labelBn: 'ভাড়ার নিয়ম',
    purpose: 'প্রতিটি জোন ও গাড়ির বেস ভাড়া, প্রতি কিমি রেট ও কমিশন শতকরা',
    phase: 'ধাপ ২ (প্রস্তাবিত)',
  },
  {
    name: 'drivers',
    labelBn: 'ড্রাইভার তথ্য',
    purpose: 'ড্রাইভারের অনুমোদন স্ট্যাটাস, গাড়ির নম্বর, জোন ও অনলাইন অবস্থা',
    phase: 'ধাপ ২–৩ (প্রস্তাবিত)',
  },
  {
    name: 'rides',
    labelBn: 'রাইড ট্রিপ',
    purpose: 'পিকআপ, ড্রপঅফ, আনুমানিক ভাড়া, ড্রাইভার অ্যাসাইন ও ট্রিপ স্ট্যাটাস',
    phase: 'ধাপ ৩ (প্রস্তাবিত)',
  },
  {
    name: 'promo_codes',
    labelBn: 'প্রোমো কোড',
    purpose: 'ছাড়ের কুপন কোড (ফ্ল্যাট বা শতাংশ) ও সক্রিয়/নিষ্ক্রিয় অবস্থা',
    phase: 'ধাপ ৪ (প্রস্তাবিত)',
  },
  {
    name: 'sos_logs',
    labelBn: 'SOS সেফটি লগ',
    purpose: 'জরুরি অবস্থায় যাত্রী বা ড্রাইভারের পাঠানো সতর্কবার্তা ও সমাধান ট্র্যাকিং',
    phase: 'ধাপ ৪ (প্রস্তাবিত)',
  },
];
