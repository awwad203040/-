'use client';

import { useState, useEffect, useCallback } from 'react';

export type SupportedLanguage = 'ar' | 'en' | 'ur' | 'tr';

export interface LanguageInfo {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  flag: string;
  dir: 'rtl' | 'ltr';
}

export const SUPPORTED_LANGUAGES: LanguageInfo[] = [
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', dir: 'rtl' },
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇬🇧', dir: 'ltr' },
  { code: 'ur', name: 'Urdu', nativeName: 'اردو', flag: '🇵🇰', dir: 'rtl' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', dir: 'ltr' },
];

export const TRANSLATIONS = {
  ar: {
    app_name: 'نور القرآن',
    app_subtitle: 'رفيقك مع القرآن ومواقيت الصلاة',
    sadaqah_title: 'صدقة جارية',
    sadaqah_subtitle: 'لوالديَّ أرجو الدعاء لهما بالرحمة والمغفرة ولجميع موتى المسلمين',
    download_app: 'حمّل التطبيق',
    current_progress_title: 'موضع التوقف الحالي',
    page: 'صفحة',
    juz: 'جزء',
    surah: 'سورة',
    ayah: 'آية',
    of_pages: 'من 604 ص',
    edit: 'تعديل',
    continue_reading: 'متابعة القراءة من صفحة',
    open_mushaf: 'فتح المصحف ←',
    read_quran: 'اقرأ القرآن',
    read_quran_sub: 'السور • الأجزاء • الختمة',
    index: 'فهرس',
    listen_quran: 'استمع للقرآن',
    reciter_prefix: 'الشيخ:',
    active: 'نشط',
    prayer_times: 'أوقات الصلوات',
    remaining: 'متبقي:',
    next_prayer: 'الصلاة القادمة:',
    quran_radios: 'إذاعات القرآن الكريم',
    quran_radios_sub: 'مصر • السعودية • كبار القراء',
    live_broadcast: 'بث مباشر',
    live_broadcast_active: 'بث حي LIVE',
    download_mushaf: 'تحميل المصحف',
    download_mushaf_sub: 'القراءة بدون اتصال',
    offline: 'بدون نت',
    athkar: 'الأذكار',
    athkar_sub: 'أذكار تلقائية وصلاة على النبي',
    every_mins: 'كل',
    min_short: 'د',
    paused: 'متوقفة',
    accessibility: 'المكفوفين',
    accessibility_sub: 'تسهيل الوصول وقارئ الشاشة',
    access_badge: 'سهولة وصول',
    voice_assistant: 'نطق السورة',
    voice_assistant_sub: 'انطق اسم السورة لتشغيلها',
    voice_badge: 'تحكم صوتي',
    // Prayer names
    fajr: 'الفجر',
    sunrise: 'الشروق',
    dhuhr: 'الظهر',
    asr: 'العصر',
    maghrib: 'المغرب',
    isha: 'العشاء',
    // Language & Settings
    language: 'لغة التطبيق',
    select_language: 'اختر لغة التطبيق المفضلة',
    settings: 'الإعدادات',
    close: 'إغلاق',
    save: 'حفظ',
    cancel: 'إلغاء',
    done: 'تم',
    search: 'بحث',
    font_size: 'حجم الخط',
    night_mode: 'الوضع الليلي',
    reading_mode: 'وضع القراءة',
    mushaf_mode: 'المصحف',
    verse_mode: 'آية آية',
    tafsir: 'تفسير',
    bookmarks: 'العلامات',
    copy: 'نسخ',
    share: 'مشاركة',
    add_note: 'ملاحظة',
    repeat: 'تكرار',
    speed: 'سرعة',
    flip_to_mute_toast: 'تم إيقاف صوت الأذان بقلب الهاتف 📱',
    time_today: 'اليوم',
    time_just_now: 'منذ قليل',
    time_yesterday: 'أمس',
  },
  en: {
    app_name: 'Noor Al-Quran',
    app_subtitle: 'Your companion with the Quran & Prayer Times',
    sadaqah_title: 'Ongoing Charity (Sadaqah Jariyah)',
    sadaqah_subtitle: 'For my parents, please pray for mercy and forgiveness for them and all deceased Muslims',
    download_app: 'Download App',
    current_progress_title: 'Current Reading Position',
    page: 'Page',
    juz: 'Juz',
    surah: 'Surah',
    ayah: 'Ayah',
    of_pages: 'of 604 p',
    edit: 'Edit',
    continue_reading: 'Continue reading from page',
    open_mushaf: 'Open Quran →',
    read_quran: 'Read Quran',
    read_quran_sub: 'Surahs • Juzs • Khatmah',
    index: 'Index',
    listen_quran: 'Listen to Quran',
    reciter_prefix: 'Reciter:',
    active: 'Active',
    prayer_times: 'Prayer Times',
    remaining: 'Remaining:',
    next_prayer: 'Next prayer:',
    quran_radios: 'Quran Radios',
    quran_radios_sub: 'Egypt • Saudi • Renowned Reciters',
    live_broadcast: 'Live Radio',
    live_broadcast_active: 'LIVE Stream',
    download_mushaf: 'Download Quran',
    download_mushaf_sub: 'Read Offline without Internet',
    offline: 'Offline',
    athkar: 'Athkar & Prayers',
    athkar_sub: 'Auto Remembrances & Salawat',
    every_mins: 'Every',
    min_short: 'm',
    paused: 'Paused',
    accessibility: 'Accessibility',
    accessibility_sub: 'Easy Access & Screen Reader for the Blind',
    access_badge: 'Access',
    voice_assistant: 'Voice Search',
    voice_assistant_sub: 'Say surah name to play recitation',
    voice_badge: 'Voice',
    // Prayer names
    fajr: 'Fajr',
    sunrise: 'Sunrise',
    dhuhr: 'Dhuhr',
    asr: 'Asr',
    maghrib: 'Maghrib',
    isha: 'Isha',
    // Language & Settings
    language: 'App Language',
    select_language: 'Select preferred app language',
    settings: 'Settings',
    close: 'Close',
    save: 'Save',
    cancel: 'Cancel',
    done: 'Done',
    search: 'Search',
    font_size: 'Font Size',
    night_mode: 'Night Mode',
    reading_mode: 'Reading Mode',
    mushaf_mode: 'Mushaf Pages',
    verse_mode: 'Verse by Verse',
    tafsir: 'Tafsir',
    bookmarks: 'Bookmarks',
    copy: 'Copy',
    share: 'Share',
    add_note: 'Add Note',
    repeat: 'Repeat',
    speed: 'Speed',
    flip_to_mute_toast: 'Adhan muted by flipping the phone 📱',
    time_today: 'Today',
    time_just_now: 'Just now',
    time_yesterday: 'Yesterday',
  },
  ur: {
    app_name: 'نور القرآن',
    app_subtitle: 'قرآن پاک اور اوقاتِ نماز کا آپ کا ہم سفر',
    sadaqah_title: 'صدقہ جاریہ',
    sadaqah_subtitle: 'میرے والدین کے لیے، برائے مہربانی ان کے لیے اور تمام مرحوم مسلمانوں کے لیے مغفرت کی دعا کریں',
    download_app: 'ایپ ڈاؤن لوڈ کریں',
    current_progress_title: 'موجودہ پڑھنے کا مقام',
    page: 'صفحہ',
    juz: 'پارہ',
    surah: 'سورۃ',
    ayah: 'آیت',
    of_pages: 'کل 604 صفحات میں سے',
    edit: 'ترمیم',
    continue_reading: 'صفحہ سے پڑھنا جاری رکھیں',
    open_mushaf: 'مصحف کھولیں ←',
    read_quran: 'قرآن پڑھیں',
    read_quran_sub: 'سورتیں • پارے • ختمِ قرآن',
    index: 'فہرست',
    listen_quran: 'قرآن سنیں',
    reciter_prefix: 'قاری:',
    active: 'فعال',
    prayer_times: 'اوقاتِ نماز',
    remaining: 'باقی وقت:',
    next_prayer: 'اگلی نماز:',
    quran_radios: 'قرآن ریڈیو',
    quran_radios_sub: 'مصر • سعودی عرب • معروف قراء',
    live_broadcast: 'براہ راست',
    live_broadcast_active: 'براہ راست نشریات LIVE',
    download_mushaf: 'مصحف ڈاؤن لوڈ',
    download_mushaf_sub: 'انٹرنیٹ کے بغیر تلاوت کریں',
    offline: 'آف لائن',
    athkar: 'اذکار و تسبیحات',
    athkar_sub: 'خودکار اذکار اور درود شریف',
    every_mins: 'ہر',
    min_short: 'منٹ',
    paused: 'روکی گئی',
    accessibility: 'نابینا افراد کی سہولت',
    accessibility_sub: 'آسان رسائی اور اسکرین ریڈر',
    access_badge: 'آسان رسائی',
    voice_assistant: 'آواز سے تلاش',
    voice_assistant_sub: 'سورت کا نام بول کر تلاوت سنیں',
    voice_badge: 'صوتی کنٹرول',
    // Prayer names
    fajr: 'فجر',
    sunrise: 'طلوع آفتاب',
    dhuhr: 'ظہر',
    asr: 'عصر',
    maghrib: 'مغرب',
    isha: 'عشاء',
    // Language & Settings
    language: 'ایپ کی زبان',
    select_language: 'پسندیدہ زبان منتخب کریں',
    settings: 'ترتیبات',
    close: 'بند کریں',
    save: 'محفوظ کریں',
    cancel: 'منسوخ',
    done: 'مکمل',
    search: 'تلاش',
    font_size: 'فونٹ کا سائز',
    night_mode: 'نائٹ موڈ',
    reading_mode: 'پڑھنے کا انداز',
    mushaf_mode: 'مصحف',
    verse_mode: 'آیت بہ آیت',
    tafsir: 'تفسیر',
    bookmarks: 'نشانات',
    copy: 'کاپی',
    share: 'شیئر',
    add_note: 'نوٹ شامل کریں',
    repeat: 'دہرائیں',
    speed: 'رفتار',
    flip_to_mute_toast: 'فون الٹنے پر اذان خاموش ہو گئی 📱',
    time_today: 'آج',
    time_just_now: 'ابھی',
    time_yesterday: 'کل',
  },
  tr: {
    app_name: "Nur'ul Kur'an",
    app_subtitle: "Kur'an-ı Kerim ve Namaz Vakitleri Rehberiniz",
    sadaqah_title: 'Sadaka-i Cariye',
    sadaqah_subtitle: 'Anne ve babam için; lütfen onlar ve tüm vefat etmiş Müslümanlar için mağfiret duası ediniz',
    download_app: 'Uygulamayı İndir',
    current_progress_title: 'Kaldığınız Sayfa',
    page: 'Sayfa',
    juz: 'Cüz',
    surah: 'Sure',
    ayah: 'Ayet',
    of_pages: '/ 604 sayfa',
    edit: 'Düzenle',
    continue_reading: 'Sayfadan okumaya devam et:',
    open_mushaf: 'Mushafı Aç →',
    read_quran: "Kur'an Oku",
    read_quran_sub: 'Sureler • Cüzler • Hatim',
    index: 'Fihrist',
    listen_quran: "Kur'an Dinle",
    reciter_prefix: 'Kari:',
    active: 'Aktif',
    prayer_times: 'Namaz Vakitleri',
    remaining: 'Kalan Vakit:',
    next_prayer: 'Sıradaki Namaz:',
    quran_radios: "Kur'an Radyoları",
    quran_radios_sub: 'Mısır • Suudi Arabistan • Büyük Kariler',
    live_broadcast: 'Canlı Yayın',
    live_broadcast_active: 'CANLI Yayın',
    download_mushaf: 'Mushafı İndir',
    download_mushaf_sub: 'İnternetsiz Çevrimdışı Okuma',
    offline: 'Çevrimdışı',
    athkar: 'Zikir ve Tesbihat',
    athkar_sub: 'Otomatik Zikirler ve Salavat-ı Şerife',
    every_mins: 'Her',
    min_short: 'dk',
    paused: 'Durduruldu',
    accessibility: 'Görme Engelliler',
    accessibility_sub: 'Kolay Erişim ve Ekran Okuyucu',
    access_badge: 'Erişim',
    voice_assistant: 'Sesli Arama',
    voice_assistant_sub: 'Sure adını söyleyerek dinleyin',
    voice_badge: 'Sesli Komut',
    // Prayer names
    fajr: 'İmsak',
    sunrise: 'Güneş',
    dhuhr: 'Öğle',
    asr: 'İkindi',
    maghrib: 'Akşam',
    isha: 'Yatsı',
    // Language & Settings
    language: 'Uygulama Dili',
    select_language: 'Tercih edilen uygulama dilini seçin',
    settings: 'Ayarlar',
    close: 'Kapat',
    save: 'Kaydet',
    cancel: 'İptal',
    done: 'Tamam',
    search: 'Ara',
    font_size: 'Yazı Boyutu',
    night_mode: 'Gece Modu',
    reading_mode: 'Okuma Modu',
    mushaf_mode: 'Mushaf Sayfaları',
    verse_mode: 'Ayet Ayet',
    tafsir: 'Tefsir',
    bookmarks: 'Yer İmleri',
    copy: 'Kopyala',
    share: 'Paylaş',
    add_note: 'Not Ekle',
    repeat: 'Tekrar',
    speed: 'Hız',
    flip_to_mute_toast: 'Telefon ters çevrilerek ezan sesi durduruldu 📱',
    time_today: 'Bugün',
    time_just_now: 'Az önce',
    time_yesterday: 'Dün',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.ar;

const STORAGE_KEY_LANG = 'noor_app_language';

export function getStoredLanguage(): SupportedLanguage {
  if (typeof window === 'undefined') return 'ar';
  try {
    const val = localStorage.getItem(STORAGE_KEY_LANG) as SupportedLanguage | null;
    if (val && (val === 'ar' || val === 'en' || val === 'ur' || val === 'tr')) {
      return val;
    }
  } catch {}
  return 'ar';
}

export function setAppLanguage(lang: SupportedLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_LANG, lang);
    const dir = (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;

    // Dispatch custom event for reactive UI updates
    window.dispatchEvent(new CustomEvent('noor-language-changed', { detail: { lang, dir } }));

    // Sync to native Android if Capacitor is available
    try {
      import('@/lib/adhan-native-bridge').then(({ syncAppLanguageToNative }) => {
        if (typeof syncAppLanguageToNative === 'function') {
          syncAppLanguageToNative(lang);
        }
      }).catch(() => {});
    } catch {}
  } catch {}
}

export function useTranslation() {
  const [lang, setLangState] = useState<SupportedLanguage>('ar');

  useEffect(() => {
    const current = getStoredLanguage();
    setLangState(current);
    const dir = (current === 'ar' || current === 'ur') ? 'rtl' : 'ltr';
    document.documentElement.lang = current;
    document.documentElement.dir = dir;

    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<{ lang: SupportedLanguage }>;
      if (customEvent.detail?.lang) {
        setLangState(customEvent.detail.lang);
      }
    };

    window.addEventListener('noor-language-changed', handler);
    return () => {
      window.removeEventListener('noor-language-changed', handler);
    };
  }, []);

  const changeLanguage = useCallback((newLang: SupportedLanguage) => {
    setAppLanguage(newLang);
    setLangState(newLang);
  }, []);

  const t = useCallback((key: TranslationKey, fallback?: string): string => {
    const table = TRANSLATIONS[lang] || TRANSLATIONS.ar;
    return (table as Record<string, string>)[key] || TRANSLATIONS.ar[key] || fallback || key;
  }, [lang]);

  const dir = (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr';
  const isRtl = dir === 'rtl';

  return {
    t,
    lang,
    setLanguage: changeLanguage,
    dir,
    isRtl,
    languages: SUPPORTED_LANGUAGES,
    currentLanguageInfo: SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0],
  };
}
