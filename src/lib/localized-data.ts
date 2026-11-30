import type { SupportedLanguage } from '@/lib/i18n';
import type { CalculationMethod } from '@/lib/prayer-times';
import type { QuranRadioStation } from '@/lib/quran-radios';
import type { VoiceThikr } from '@/types/athkar';

type LocalizedTuple = {
  ar: string;
  en: string;
  ur: string;
  tr: string;
};

function pickLang(entry: LocalizedTuple, lang: SupportedLanguage): string {
  return entry[lang] || entry.ar;
}

// ============================================================================
// 1. CITIES (POPULAR_CITIES - 28 cities + GPS Auto-location formatting)
// ============================================================================

export const LOCALIZED_CITIES: Record<string, LocalizedTuple> = {
  makkah: { ar: 'مكة المكرمة', en: 'Makkah', ur: 'مکہ مکرمہ', tr: 'Mekke' },
  madinah: { ar: 'المدينة المنورة', en: 'Madinah', ur: 'مدینہ منورہ', tr: 'Medine' },
  riyadh: { ar: 'الرياض', en: 'Riyadh', ur: 'ریاض', tr: 'Riyad' },
  jeddah: { ar: 'جدة', en: 'Jeddah', ur: 'جدہ', tr: 'Cidde' },
  dammam: { ar: 'الدمام والخبر', en: 'Dammam & Khobar', ur: 'دمام و خبر', tr: 'Dammam ve Huber' },
  cairo: { ar: 'القاهرة', en: 'Cairo', ur: 'قاہرہ', tr: 'Kahire' },
  alex: { ar: 'الإسكندرية', en: 'Alexandria', ur: 'اسکندریہ', tr: 'İskenderiye' },
  jerusalem: { ar: 'القدس الشريف', en: 'Jerusalem (Al-Quds)', ur: 'القدس (بیت المقدس)', tr: 'Kudüs-i Şerif' },
  dubai: { ar: 'دبي', en: 'Dubai', ur: 'دبئی', tr: 'Dubai' },
  abudhabi: { ar: 'أبوظبي', en: 'Abu Dhabi', ur: 'ابوظہبی', tr: 'Abu Dabi' },
  kuwait: { ar: 'الكويت', en: 'Kuwait City', ur: 'کویت سٹی', tr: 'Kuveyt' },
  doha: { ar: 'الدوحة', en: 'Doha', ur: 'دوحہ', tr: 'Doha' },
  manama: { ar: 'المنامة', en: 'Manama', ur: 'منامہ', tr: 'Manama' },
  muscat: { ar: 'مسقط', en: 'Muscat', ur: 'مسقط', tr: 'Maskat' },
  amman: { ar: 'عمّان', en: 'Amman', ur: 'عمّان', tr: 'Amman' },
  beirut: { ar: 'بيروت', en: 'Beirut', ur: 'بیروت', tr: 'Beyrut' },
  damascus: { ar: 'دمشق', en: 'Damascus', ur: 'دمشق', tr: 'Şam' },
  baghdad: { ar: 'بغداد', en: 'Baghdad', ur: 'بغداد', tr: 'Bağdat' },
  sanaa: { ar: 'صنعاء', en: "Sana'a", ur: 'صنعاء', tr: "San'a" },
  tripoli: { ar: 'طرابلس', en: 'Tripoli', ur: 'طرابلس', tr: 'Trablus' },
  tunis: { ar: 'تونس', en: 'Tunis', ur: 'تیونس', tr: 'Tunus' },
  algiers: { ar: 'الجزائر', en: 'Algiers', ur: 'الجزائر', tr: 'Cezayir' },
  rabat: { ar: 'الرباط', en: 'Rabat', ur: 'رباط', tr: 'Rabat' },
  khartoum: { ar: 'الخرطوم', en: 'Khartoum', ur: 'خرطوم', tr: 'Hartum' },
  istanbul: { ar: 'إسطنبول', en: 'Istanbul', ur: 'استنبول', tr: 'İstanbul' },
  london: { ar: 'لندن', en: 'London', ur: 'لندن', tr: 'Londra' },
  paris: { ar: 'باريس', en: 'Paris', ur: 'پیرس', tr: 'Paris' },
  newyork: { ar: 'نيويورك', en: 'New York', ur: 'نیویورک', tr: 'New York' },
};

const MY_LOCATION_TAG: LocalizedTuple = {
  ar: 'موقعي',
  en: 'My Location',
  ur: 'میرا مقام',
  tr: 'Konumum',
};

const AUTO_DETECT_TAG: LocalizedTuple = {
  ar: 'تحديد تلقائي',
  en: 'Auto-detected',
  ur: 'خودکار تعین',
  tr: 'Otomatik Konum',
};

export function getLocalizedCityName(cityIdOrName: string, lang: SupportedLanguage): string {
  if (!cityIdOrName) return pickLang(LOCALIZED_CITIES.makkah, lang);

  if (LOCALIZED_CITIES[cityIdOrName]) {
    return pickLang(LOCALIZED_CITIES[cityIdOrName], lang);
  }

  let working = cityIdOrName.trim();
  let hasAutoTag = false;
  const trailingAutoMatch = working.match(/\s*\((تحديد تلقائي|Auto-detected|خودکار تعین|Otomatik Konum)\)$/);
  if (trailingAutoMatch) {
    hasAutoTag = true;
    working = working.slice(0, working.length - trailingAutoMatch[0].length).trim();
  }

  const suffixAuto = hasAutoTag ? ` (${pickLang(AUTO_DETECT_TAG, lang)})` : '';

  if (!working) {
    return `(${pickLang(AUTO_DETECT_TAG, lang)})`;
  }

  // Handle saved GPS names like "القاهرة (موقعي)"
  const myLocMatch = working.match(/^(.+?)\s*\((موقعي|My Location|میرا مقام|Konumum)\)$/);
  if (myLocMatch) {
    const baseRaw = myLocMatch[1].trim();
    const matchedEntry = Object.values(LOCALIZED_CITIES).find(
      (c) => c.ar === baseRaw || c.en === baseRaw || c.ur === baseRaw || c.tr === baseRaw
    );
    const localizedBase = matchedEntry ? pickLang(matchedEntry, lang) : baseRaw;
    return `${localizedBase} (${pickLang(MY_LOCATION_TAG, lang)})${suffixAuto}`;
  }

  const matchedByArabic = Object.values(LOCALIZED_CITIES).find(
    (c) => c.ar === working || c.en === working || c.ur === working || c.tr === working
  );
  if (matchedByArabic) {
    return `${pickLang(matchedByArabic, lang)}${suffixAuto}`;
  }

  return `${working}${suffixAuto}`;
}

export function formatAutoDetectedCityName(nearestCityId: string | null, lang: SupportedLanguage): string {
  if (nearestCityId && LOCALIZED_CITIES[nearestCityId]) {
    return `${pickLang(LOCALIZED_CITIES[nearestCityId], lang)} (${pickLang(MY_LOCATION_TAG, lang)})`;
  }
  return `(${pickLang(AUTO_DETECT_TAG, lang)})`;
}

// ============================================================================
// 2. CALCULATION METHODS (CALCULATION_METHODS - 9 methods)
// ============================================================================

export const LOCALIZED_METHODS: Record<CalculationMethod, LocalizedTuple> = {
  umm_al_qura: {
    ar: 'تقويم أم القرى (السعودية والخليج)',
    en: 'Umm Al-Qura University, Makkah (Saudi Arabia & Gulf)',
    ur: 'ام القریٰ کیلنڈر، مکہ مکرمہ (سعودی عرب و خلیج)',
    tr: "Ümmü'l-Kurâ Takvimi (Suudi Arabistan ve Körfez)",
  },
  egyptian: {
    ar: 'الهيئة المصرية العامة للمساحة (مصر والعالم العربي)',
    en: 'Egyptian General Authority of Survey (Egypt & Arab World)',
    ur: 'مصری جنرل اتھارٹی آف سروے (مصر و عالم عرب)',
    tr: 'Mısır Genel Ölçüm Kurumu (Mısır ve Arap Dünyası)',
  },
  morocco: {
    ar: 'وزارة الأوقاف والشؤون الإسلامية (المغرب العربي)',
    en: 'Ministry of Habous & Islamic Affairs (Morocco & Maghreb)',
    ur: 'وزارتِ اوقاف و اسلامی امور (مغرب)',
    tr: 'Fas Evkaf ve İslami İşler Bakanlığı (Mağrib)',
  },
  gulf: {
    ar: 'دائرة الشؤون الإسلامية بدبي والإمارات',
    en: 'Islamic Affairs & Charitable Activities Dept. (Dubai & UAE)',
    ur: 'دبئی و امارات محکمہ اسلامی امور',
    tr: 'Dubai ve BAE İslami İşler Dairesi',
  },
  kuwait: {
    ar: 'وزارة الأوقاف بدولة الكويت',
    en: 'Ministry of Awqaf & Islamic Affairs (Kuwait)',
    ur: 'وزارتِ اوقاف (کویت)',
    tr: 'Kuveyt Evkaf ve İslami İşler Bakanlığı',
  },
  qatar: {
    ar: 'وزارة الأوقاف والشؤون الإسلامية بقطر',
    en: 'Ministry of Awqaf & Islamic Affairs (Qatar)',
    ur: 'وزارتِ اوقاف و اسلامی امور (قطر)',
    tr: 'Katar Evkaf ve İslami İşler Bakanlığı',
  },
  mwl: {
    ar: 'رابطة العالم الإسلامي (أوروبا وأمريكا والعالم)',
    en: 'Muslim World League (Europe, Americas & Global)',
    ur: 'رابطہ عالمِ اسلامی (یورپ، امریکہ اور دنیا)',
    tr: 'Dünya İslam Birliği / MWL (Avrupa, Amerika ve Dünya)',
  },
  karachi: {
    ar: 'جامعة العلوم الإسلامية بكراتشي (شبه القارة)',
    en: 'University of Islamic Sciences, Karachi (South Asia)',
    ur: 'جامعۃ العلوم الاسلامیہ کراچی (برصغیر)',
    tr: 'Karaçi İslam İlimleri Üniversitesi (Güney Asya)',
  },
  isna: {
    ar: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)',
    en: 'Islamic Society of North America (ISNA)',
    ur: 'اسلامک سوسائٹی آف نارتھ امریکہ (ISNA)',
    tr: 'Kuzey Amerika İslam Cemiyeti (ISNA)',
  },
};

export function getLocalizedMethodName(methodId: CalculationMethod, lang: SupportedLanguage): string {
  const entry = LOCALIZED_METHODS[methodId];
  return entry ? pickLang(entry, lang) : methodId;
}

// ============================================================================
// 3. PRAYER NAMES
// ============================================================================

export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const LOCALIZED_PRAYERS: Record<PrayerKey, LocalizedTuple> = {
  fajr: { ar: 'الفجر', en: 'Fajr', ur: 'فجر', tr: 'İmsak' },
  sunrise: { ar: 'الشروق', en: 'Sunrise', ur: 'طلوع آفتاب', tr: 'Güneş' },
  dhuhr: { ar: 'الظهر', en: 'Dhuhr', ur: 'ظہر', tr: 'Öğle' },
  asr: { ar: 'العصر', en: 'Asr', ur: 'عصر', tr: 'İkindi' },
  maghrib: { ar: 'المغرب', en: 'Maghrib', ur: 'مغرب', tr: 'Akşam' },
  isha: { ar: 'العشاء', en: 'Isha', ur: 'عشاء', tr: 'Yatsı' },
};

export function getLocalizedPrayerName(key: PrayerKey, lang: SupportedLanguage): string {
  return pickLang(LOCALIZED_PRAYERS[key], lang);
}

// ============================================================================
// 4. RECITERS (26 popular reciters + fallback formatter)
// ============================================================================

export const LOCALIZED_RECITERS: Record<number, LocalizedTuple> = {
  100: {
    ar: 'محمد صديق المنشاوي (المصحف المعلم)',
    en: 'Mohamed Siddiq Al-Minshawi (Teacher / Muallim)',
    ur: 'محمد صدیق المنشاوی (معلم قرآن)',
    tr: 'Muhammed Sıddık el-Minşâvî (Eğitim / Muallim)',
  },
  9: {
    ar: 'محمد صديق المنشاوي (مرتل)',
    en: 'Mohamed Siddiq Al-Minshawi (Murattal)',
    ur: 'محمد صدیق المنشاوی (مرتل)',
    tr: 'Muhammed Sıddık el-Minşâvî (Mürattel)',
  },
  101: {
    ar: 'محمد صديق المنشاوي (مجود)',
    en: 'Mohamed Siddiq Al-Minshawi (Mujawwad)',
    ur: 'محمد صدیق المنشاوی (مجود)',
    tr: 'Muhammed Sıddık el-Minşâvî (Mücevved)',
  },
  102: {
    ar: 'محمود خليل الحصري (المصحف المعلم)',
    en: 'Mahmoud Khalil Al-Husary (Teacher / Muallim)',
    ur: 'محمود خلیل الحصری (معلم قرآن)',
    tr: 'Mahmud Halil el-Husarî (Eğitim / Muallim)',
  },
  6: {
    ar: 'محمود خليل الحصري (مرتل)',
    en: 'Mahmoud Khalil Al-Husary (Murattal)',
    ur: 'محمود خلیل الحصری (مرتل)',
    tr: 'Mahmud Halil el-Husarî (Mürattel)',
  },
  103: {
    ar: 'محمود خليل الحصري (مجود)',
    en: 'Mahmoud Khalil Al-Husary (Mujawwad)',
    ur: 'محمود خلیل الحصری (مجود)',
    tr: 'Mahmud Halil el-Husarî (Mücevved)',
  },
  7: {
    ar: 'مشاري راشد العفاسي',
    en: 'Mishary Rashid Alafasy',
    ur: 'مشاری راشد العفاسی',
    tr: 'Mişari Râşid el-Afâsî',
  },
  1: {
    ar: 'عبد الباسط عبد الصمد (مرتل)',
    en: 'Abdul Basit Abdul Samad (Murattal)',
    ur: 'عبد الباسط عبد الصمد (مرتل)',
    tr: 'Abdülbâsıt Abdüssamed (Mürattel)',
  },
  2: {
    ar: 'عبد الباسط عبد الصمد (مجود)',
    en: 'Abdul Basit Abdul Samad (Mujawwad)',
    ur: 'عبد الباسط عبد الصمد (مجود)',
    tr: 'Abdülbâsıt Abdüssamed (Mücevved)',
  },
  104: {
    ar: 'ياسر الدوسري',
    en: 'Yasser Al-Dosari',
    ur: 'یاسر الدوسری',
    tr: 'Yâsir ed-Devserî',
  },
  8: {
    ar: 'ماهر المعيقلي',
    en: 'Maher Al-Muaiqly',
    ur: 'ماہر المعیقلی',
    tr: 'Mâhir el-Muaykılî',
  },
  3: {
    ar: 'عبد الرحمن السديس',
    en: 'Abdur-Rahman As-Sudais',
    ur: 'عبد الرحمن السدیس',
    tr: 'Abdurrahman es-Sudeys',
  },
  10: {
    ar: 'سعود الشريم',
    en: 'Saud Al-Shuraim',
    ur: 'سعود الشریم',
    tr: 'Suûd eş-Şureym',
  },
  105: {
    ar: 'أحمد بن علي العجمي',
    en: 'Ahmad bin Ali Al-Ajmi',
    ur: 'احمد بن علی العجمی',
    tr: 'Ahmed bin Ali el-Acemî',
  },
  12: {
    ar: 'سعد الغامدي',
    en: 'Saad Al-Ghamdi',
    ur: 'سعد الغامدی',
    tr: 'Saad el-Ğâmidî',
  },
  106: {
    ar: 'فارس عباد',
    en: 'Fares Abbad',
    ur: 'فارس عباد',
    tr: 'Fâris Abbâd',
  },
  107: {
    ar: 'ناصر القطامي',
    en: 'Nasser Al-Qatami',
    ur: 'ناصر القطامی',
    tr: 'Nâsır el-Katâmî',
  },
  108: {
    ar: 'علي عبد الرحمن الحذيفي',
    en: 'Ali Abdur-Rahman Al-Hudhaifi',
    ur: 'علی عبد الرحمن الحذیفی',
    tr: 'Ali Abdurrahman el-Huzeyfî',
  },
  109: {
    ar: 'علي عبد الله جابر (إمام الحرم المكي)',
    en: 'Ali Abdullah Jaber (Imam of Masjid Al-Haram)',
    ur: 'علی عبد اللہ جابر (امامِ حرمِ مکی)',
    tr: 'Ali Abdullah Câbir (Mescid-i Harâm İmamı)',
  },
  110: {
    ar: 'عبد الله بصفر',
    en: 'Abdullah Basfar',
    ur: 'عبد اللہ بصفر',
    tr: 'Abdullah Basfar',
  },
  111: {
    ar: 'إدريس أبكر',
    en: 'Idrees Abkar',
    ur: 'ادریس ابکر',
    tr: 'İdrîs Ebker',
  },
  112: {
    ar: 'محمد أيوب (إمام المسجد النبوي)',
    en: 'Muhammad Ayyub (Imam of Al-Masjid an-Nabawi)',
    ur: 'محمد ایوب (امامِ مسجدِ نبوی)',
    tr: 'Muhammed Eyyûb (Mescid-i Nebevî İmamı)',
  },
  113: {
    ar: 'محمد جبريل',
    en: 'Muhammad Jibreel',
    ur: 'محمد جبریل',
    tr: 'Muhammed Cibrîl',
  },
  114: {
    ar: 'محمد رفعت (التسجيلات الإذاعية النادرة - 31 سورة)',
    en: 'Muhammad Rifat (Rare Radio Archive - 31 Surahs)',
    ur: 'محمد رفعت (نادر ریڈیو ریکارڈنگز - 31 سورتیں)',
    tr: 'Muhammed Rifat (Nadir Radyo Arşivi - 31 Sure)',
  },
  4: {
    ar: 'أبو بكر الشاطري',
    en: 'Abu Bakr Al-Shatri',
    ur: 'ابو بکر الشاطری',
    tr: 'Ebû Bekir eş-Şâtırî',
  },
  5: {
    ar: 'هاني الرفاعي',
    en: 'Hani Ar-Rifai',
    ur: 'ہانی الرفاعی',
    tr: 'Hânî er-Rifâî',
  },
};

export function getLocalizedReciterName(
  reciter: number | { id: number; name?: string; englishName?: string },
  lang: SupportedLanguage
): string {
  const id = typeof reciter === 'number' ? reciter : reciter.id;
  const known = LOCALIZED_RECITERS[id];
  if (known) return pickLang(known, lang);

  if (typeof reciter !== 'number') {
    if (lang === 'ar' || lang === 'ur') {
      return reciter.name || reciter.englishName || `Reciter ${id}`;
    }
    return reciter.englishName || reciter.name || `Reciter ${id}`;
  }
  return lang === 'ar' ? `قارئ ${id}` : lang === 'ur' ? `قاری ${id}` : lang === 'tr' ? `Kari ${id}` : `Reciter ${id}`;
}

// ============================================================================
// 5. SURAH NAMES (All 114 Surahs in ar, en, ur, tr)
// ============================================================================

const SURAH_URDU_NAMES: Record<number, string> = {
  1: 'الفاتحہ', 2: 'البقرہ', 3: 'آل عمران', 4: 'النساء', 5: 'المائدہ', 6: 'الانعام',
  7: 'الاعراف', 8: 'الانفال', 9: 'التوبہ', 10: 'یونس', 11: 'ہود', 12: 'یوسف',
  13: 'الرعد', 14: 'ابراہیم', 15: 'الحجر', 16: 'النحل', 17: 'الاسراء', 18: 'الکہف',
  19: 'مریم', 20: 'طہٰ', 21: 'الانبیاء', 22: 'الحج', 23: 'المؤمنون', 24: 'النور',
  25: 'الفرقان', 26: 'الشعراء', 27: 'النمل', 28: 'القصص', 29: 'العنکبوت', 30: 'الروم',
  31: 'لقمان', 32: 'السجدہ', 33: 'الاحزاب', 34: 'سبا', 35: 'فاطر', 36: 'یسٓ',
  37: 'الصافات', 38: 'صٓ', 39: 'الزمر', 40: 'غافر', 41: 'فصلت', 42: 'الشوریٰ',
  43: 'الزخرف', 44: 'الدخان', 45: 'الجاثیہ', 46: 'الاحقاف', 47: 'محمد', 48: 'الفتح',
  49: 'الحجرات', 50: 'قٓ', 51: 'الذاریات', 52: 'الطور', 53: 'النجم', 54: 'القمر',
  55: 'الرحمٰن', 56: 'الواقعہ', 57: 'الحدید', 58: 'المجادلہ', 59: 'الحشر', 60: 'الممتحنہ',
  61: 'الصف', 62: 'الجمعہ', 63: 'المنافقون', 64: 'التغابن', 65: 'الطلاق', 66: 'التحریم',
  67: 'الملک', 68: 'القلم', 69: 'الحاقہ', 70: 'المعارج', 71: 'نوح', 72: 'الجن',
  73: 'المزمل', 74: 'المدثر', 75: 'القیامہ', 76: 'الدہر / الانسان', 77: 'المرسلات', 78: 'النبأ',
  79: 'النازعات', 80: 'عبس', 81: 'التکویر', 82: 'الانفطار', 83: 'المطففین', 84: 'الانشقاق',
  85: 'البروج', 86: 'الطارق', 87: 'الاعلیٰ', 88: 'الغاشیہ', 89: 'الفجر', 90: 'البلد',
  91: 'الشمس', 92: 'اللیل', 93: 'الضحیٰ', 94: 'الم نشرح', 95: 'التین', 96: 'العلق',
  97: 'القدر', 98: 'البینہ', 99: 'الزلزال', 100: 'العادیات', 101: 'القارعہ', 102: 'التکاثر',
  103: 'العصر', 104: 'الہمزہ', 105: 'الفیل', 106: 'قریش', 107: 'الماعون', 108: 'الکوثر',
  109: 'الکافرون', 110: 'النصر', 111: 'اللہب', 112: 'الاخلاص', 113: 'الفلق', 114: 'الناس',
};

const SURAH_TURKISH_NAMES: Record<number, string> = {
  1: 'Fâtiha', 2: 'Bakara', 3: 'Âl-i İmrân', 4: 'Nisâ', 5: 'Mâide', 6: "En'âm",
  7: "A'râf", 8: 'Enfâl', 9: 'Tevbe', 10: 'Yûnus', 11: 'Hûd', 12: 'Yûsuf',
  13: "Ra'd", 14: 'İbrâhîm', 15: 'Hicr', 16: 'Nahl', 17: 'İsrâ', 18: 'Kehf',
  19: 'Meryem', 20: 'Tâhâ', 21: 'Enbiyâ', 22: 'Hac', 23: "Mü'minûn", 24: 'Nûr',
  25: 'Furkân', 26: 'Şuarâ', 27: 'Neml', 28: 'Kasas', 29: 'Ankebût', 30: 'Rûm',
  31: 'Lokmân', 32: 'Secde', 33: 'Ahzâb', 34: 'Sebe', 35: 'Fâtır', 36: 'Yâsîn',
  37: 'Sâffât', 38: 'Sâd', 39: 'Zümer', 40: "Mü'min (Gâfir)", 41: 'Fussilet', 42: 'Şûrâ',
  43: 'Zuhruf', 44: 'Duhân', 45: 'Câsiye', 46: 'Ahkâf', 47: 'Muhammed', 48: 'Fetih',
  49: 'Hucurât', 50: 'Kâf', 51: 'Zâriyât', 52: 'Tûr', 53: 'Necm', 54: 'Kamer',
  55: 'Rahmân', 56: 'Vâkıa', 57: 'Hadîd', 58: 'Mücâdele', 59: 'Haşr', 60: 'Mümtehine',
  61: 'Saff', 62: "Cum'a", 63: 'Münâfikûn', 64: 'Tegâbün', 65: 'Talâk', 66: 'Tahrîm',
  67: 'Mülk', 68: 'Kalem', 69: 'Hâkka', 70: 'Meâric', 71: 'Nûh', 72: 'Cin',
  73: 'Müzzemmil', 74: 'Müddessir', 75: 'Kıyâme', 76: 'İnsân', 77: 'Mürselât', 78: 'Nebe',
  79: 'Nâziât', 80: 'Abese', 81: 'Tekvîr', 82: 'İnfitâr', 83: 'Mutaffifîn', 84: 'İnşikâk',
  85: 'Bürûc', 86: 'Târık', 87: "A'lâ", 88: 'Gâşiye', 89: 'Fecr', 90: 'Beled',
  91: 'Şems', 92: 'Leyl', 93: 'Duhâ', 94: 'İnşirâh', 95: 'Tîn', 96: 'Alak',
  97: 'Kadr', 98: 'Beyyine', 99: 'Zilzâl', 100: 'Âdiyât', 101: 'Kâria', 102: 'Tekâsür',
  103: 'Asr', 104: 'Hümeze', 105: 'Fîl', 106: 'Kureyş', 107: 'Mâûn', 108: 'Kevser',
  109: 'Kâfirûn', 110: 'Nasr', 111: 'Tebbet', 112: 'İhlâs', 113: 'Felak', 114: 'Nâs',
};

const SURAH_ENGLISH_NAMES: Record<number, string> = {
  1: 'Al-Fatihah', 2: 'Al-Baqarah', 3: 'Aal-i-Imran', 4: 'An-Nisa', 5: "Al-Ma'idah", 6: "Al-An'am",
  7: "Al-A'raf", 8: 'Al-Anfal', 9: 'At-Tawbah', 10: 'Yunus', 11: 'Hud', 12: 'Yusuf',
  13: "Ar-Ra'd", 14: 'Ibrahim', 15: 'Al-Hijr', 16: 'An-Nahl', 17: 'Al-Isra', 18: 'Al-Kahf',
  19: 'Maryam', 20: 'Ta-Ha', 21: 'Al-Anbiya', 22: 'Al-Hajj', 23: "Al-Mu'minun", 24: 'An-Nur',
  25: 'Al-Furqan', 26: "Ash-Shu'ara", 27: 'An-Naml', 28: 'Al-Qasas', 29: 'Al-Ankabut', 30: 'Ar-Rum',
  31: 'Luqman', 32: 'As-Sajdah', 33: 'Al-Ahzab', 34: 'Saba', 35: 'Fatir', 36: 'Ya-Sin',
  37: 'As-Saffat', 38: 'Sad', 39: 'Az-Zumar', 40: 'Ghafir', 41: 'Fussilat', 42: 'Ash-Shura',
  43: 'Az-Zukhruf', 44: 'Ad-Dukhan', 45: 'Al-Jathiyah', 46: 'Al-Ahqaf', 47: 'Muhammad', 48: 'Al-Fath',
  49: 'Al-Hujurat', 50: 'Qaf', 51: 'Adh-Dhariyat', 52: 'At-Tur', 53: 'An-Najm', 54: 'Al-Qamar',
  55: 'Ar-Rahman', 56: "Al-Waqi'ah", 57: 'Al-Hadid', 58: 'Al-Mujadila', 59: 'Al-Hashr', 60: 'Al-Mumtahanah',
  61: 'As-Saff', 62: "Al-Jumu'ah", 63: 'Al-Munafiqun', 64: 'At-Taghabun', 65: 'At-Talaq', 66: 'At-Tahrim',
  67: 'Al-Mulk', 68: 'Al-Qalam', 69: 'Al-Haqqah', 70: "Al-Ma'arij", 71: 'Nuh', 72: 'Al-Jinn',
  73: 'Al-Muzzammil', 74: 'Al-Muddaththir', 75: 'Al-Qiyamah', 76: 'Al-Insan', 77: 'Al-Mursalat', 78: 'An-Naba',
  79: "An-Nazi'at", 80: 'Abasa', 81: 'At-Takwir', 82: 'Al-Infitar', 83: 'Al-Mutaffifin', 84: 'Al-Inshiqaq',
  85: 'Al-Buruj', 86: 'At-Tariq', 87: "Al-A'la", 88: 'Al-Ghashiyah', 89: 'Al-Fajr', 90: 'Al-Balad',
  91: 'Ash-Shams', 92: 'Al-Layl', 93: 'Ad-Duha', 94: 'Ash-Sharh', 95: 'At-Tin', 96: 'Al-Alaq',
  97: 'Al-Qadr', 98: 'Al-Bayyinah', 99: 'Az-Zalzalah', 100: 'Al-Adiyat', 101: "Al-Qari'ah", 102: 'At-Takathur',
  103: 'Al-Asr', 104: 'Al-Humazah', 105: 'Al-Fil', 106: 'Quraysh', 107: "Al-Ma'un", 108: 'Al-Kawthar',
  109: 'Al-Kafirun', 110: 'An-Nasr', 111: 'Al-Masad', 112: 'Al-Ikhlas', 113: 'Al-Falaq', 114: 'An-Nas',
};

const SURAH_ARABIC_NAMES: Record<number, string> = {
  1: 'الفاتحة', 2: 'البقرة', 3: 'آل عمران', 4: 'النساء', 5: 'المائدة', 6: 'الأنعام',
  7: 'الأعراف', 8: 'الأنفال', 9: 'التوبة', 10: 'يونس', 11: 'هود', 12: 'يوسف',
  13: 'الرعد', 14: 'إبراهيم', 15: 'الحجر', 16: 'النحل', 17: 'الإسراء', 18: 'الكهف',
  19: 'مريم', 20: 'طه', 21: 'الأنبياء', 22: 'الحج', 23: 'المؤمنون', 24: 'النور',
  25: 'الفرقان', 26: 'الشعراء', 27: 'النمل', 28: 'القصص', 29: 'العنكبوت', 30: 'الروم',
  31: 'لقمان', 32: 'السجدة', 33: 'الأحزاب', 34: 'سبأ', 35: 'فاطر', 36: 'يس',
  37: 'الصافات', 38: 'ص', 39: 'الزمر', 40: 'غافر', 41: 'فصلت', 42: 'الشورى',
  43: 'الزخرف', 44: 'الدخان', 45: 'الجاثية', 46: 'الأحقاف', 47: 'محمد', 48: 'الفتح',
  49: 'الحجرات', 50: 'ق', 51: 'الذاريات', 52: 'الطور', 53: 'النجم', 54: 'القمر',
  55: 'الرحمن', 56: 'الواقعة', 57: 'الحديد', 58: 'المجادلة', 59: 'الحشر', 60: 'الممتحنة',
  61: 'الصف', 62: 'الجمعة', 63: 'المنافقون', 64: 'التغابن', 65: 'الطلاق', 66: 'التحريم',
  67: 'الملك', 68: 'القلم', 69: 'الحاقة', 70: 'المعارج', 71: 'نوح', 72: 'الجن',
  73: 'المزمل', 74: 'المدثر', 75: 'القيامة', 76: 'الإنسان', 77: 'المرسلات', 78: 'النبأ',
  79: 'النازعات', 80: 'عبس', 81: 'التكوير', 82: 'الانفطار', 83: 'المطففين', 84: 'الانشقاق',
  85: 'البروج', 86: 'الطارق', 87: 'الأعلى', 88: 'الغاشية', 89: 'الفجر', 90: 'البلد',
  91: 'الشمس', 92: 'الليل', 93: 'الضحى', 94: 'الشرح', 95: 'التين', 96: 'العلق',
  97: 'القدر', 98: 'البينة', 99: 'الزلزلة', 100: 'العاديات', 101: 'القارعة', 102: 'التكاثر',
  103: 'العصر', 104: 'الهمزة', 105: 'الفيل', 106: 'قريش', 107: 'الماعون', 108: 'الكوثر',
  109: 'الكافرون', 110: 'النصر', 111: 'المسد', 112: 'الإخلاص', 113: 'الفلق', 114: 'الناس',
};

export function getLocalizedSurahName(
  surahOrNum: number | { number: number; name?: string; englishName?: string },
  lang: SupportedLanguage
): string {
  const num = typeof surahOrNum === 'number' ? surahOrNum : surahOrNum.number;
  if (lang === 'en') {
    if (SURAH_ENGLISH_NAMES[num]) return SURAH_ENGLISH_NAMES[num];
    if (typeof surahOrNum !== 'number' && surahOrNum.englishName) return surahOrNum.englishName;
  }
  if (lang === 'ur' && SURAH_URDU_NAMES[num]) {
    return SURAH_URDU_NAMES[num];
  }
  if (lang === 'tr' && SURAH_TURKISH_NAMES[num]) {
    return SURAH_TURKISH_NAMES[num];
  }
  if (SURAH_ARABIC_NAMES[num]) return SURAH_ARABIC_NAMES[num];
  if (typeof surahOrNum !== 'number' && surahOrNum.name) return surahOrNum.name;
  return `${num}`;
}

export function formatSurahLabel(
  surahOrNum: number | { number: number; name?: string; englishName?: string },
  lang: SupportedLanguage
): string {
  const name = getLocalizedSurahName(surahOrNum, lang);
  if (lang === 'en') return `Surah ${name}`;
  if (lang === 'ur') return `سورۃ ${name}`;
  if (lang === 'tr') return `${name} Suresi`;
  return `سورة ${name}`;
}

// ============================================================================
// 6. QURAN RADIO STATIONS (All 29 stations)
// ============================================================================

type LocalizedRadioMeta = {
  name: LocalizedTuple;
  country: LocalizedTuple;
  description: LocalizedTuple;
};

export const LOCALIZED_RADIOS: Record<string, LocalizedRadioMeta> = {
  'cairo-egypt': {
    name: {
      ar: 'إذاعة القرآن الكريم من القاهرة',
      en: 'Holy Quran Radio - Cairo',
      ur: 'قرآن کریم ریڈیو - قاہرہ',
      tr: 'Kur’an-ı Kerim Radyosu - Kahire',
    },
    country: { ar: 'مصر', en: 'Egypt', ur: 'مصر', tr: 'Mısır' },
    description: {
      ar: 'البث المباشر لإذاعة القرآن الكريم من القاهرة، تلاوات نادرة، قرآن الفجر والمغرب، وابتهالات كبار القراء.',
      en: 'Live broadcast from Cairo Quran Radio featuring rare recitations, Dawn & Maghrib recitations, and classic supplications.',
      ur: 'قاہرہ قرآن ریڈیو کی براہِ راست نشریات، نادر تلاوتیں، فجر و مغرب کا قرآن اور کبار قراء کی دعائیں۔',
      tr: 'Kahire Kur’an Radyosu’nun nadir tilavetler, sabah-akşam okumaları ve ibtihallerle canlı yayını.',
    },
  },
  'saudi-mix': {
    name: {
      ar: 'إذاعة القرآن الكريم من السعودية',
      en: 'Holy Quran Radio - Saudi Arabia',
      ur: 'قرآن کریم ریڈیو - سعودی عرب',
      tr: 'Kur’an-ı Kerim Radyosu - Suudi Arabistan',
    },
    country: { ar: 'السعودية', en: 'Saudi Arabia', ur: 'سعودی عرب', tr: 'Suudi Arabistan' },
    description: {
      ar: 'بث حي ومباشر لتلاوات الحرمين الشريفين والبرامج الإيمانية من مكة المكرمة والرياض.',
      en: 'Live broadcast of recitations from the Two Holy Mosques and Islamic programs from Makkah and Riyadh.',
      ur: 'مکہ مکرمہ اور ریاض سے حرمین شریفین کی تلاوتوں اور ایمانی پروگراموں کی براہِ راست نشریات۔',
      tr: 'Mekke ve Riyad’dan Haremeyn tilavetleri ve dini programların canlı yayını.',
    },
  },
  'sharjah-uae': {
    name: {
      ar: 'إذاعة القرآن الكريم من الشارقة',
      en: 'Holy Quran Radio - Sharjah',
      ur: 'قرآن کریم ریڈیو - شارجہ',
      tr: 'Kur’an-ı Kerim Radyosu - Şarika',
    },
    country: { ar: 'الإمارات', en: 'UAE', ur: 'متحدہ عرب امارات', tr: 'BAE' },
    description: {
      ar: 'إذاعة القرآن الكريم من هيئة الشارقة للإذاعة والتلفزيون بدولة الإمارات العربية المتحدة.',
      en: 'Holy Quran Radio from Sharjah Broadcasting Authority in the United Arab Emirates.',
      ur: 'متحدہ عرب امارات کی شارجہ براڈکاسٹنگ اتھارٹی سے قرآن کریم ریڈیو کی نشریات۔',
      tr: 'Birleşik Arap Emirlikleri Şarika Yayın Kurumu Kur’an-ı Kerim Radyosu.',
    },
  },
  'kuwait-quran': {
    name: {
      ar: 'إذاعة القرآن الكريم من الكويت',
      en: 'Holy Quran Radio - Kuwait',
      ur: 'قرآن کریم ریڈیو - کویت',
      tr: 'Kur’an-ı Kerim Radyosu - Kuveyt',
    },
    country: { ar: 'الكويت', en: 'Kuwait', ur: 'کویت', tr: 'Kuveyt' },
    description: {
      ar: 'البث الإذاعي المتواصل للقرآن الكريم من دولة الكويت على مدار الساعة.',
      en: '24/7 continuous Holy Quran radio broadcast from the State of Kuwait.',
      ur: 'ریاستِ کویت سے چوبیس گھنٹے قرآن کریم کی مسلسل ریڈیو نشریات۔',
      tr: 'Kuveyt Devleti’nden 24 saat kesintisiz Kur’an-ı Kerim radyo yayını.',
    },
  },
  'palestine-nablus': {
    name: {
      ar: 'إذاعة القرآن الكريم من فلسطين (نابلس)',
      en: 'Holy Quran Radio - Palestine (Nablus)',
      ur: 'قرآن کریم ریڈیو - فلسطین (نابلس)',
      tr: 'Kur’an-ı Kerim Radyosu - Filistin (Nablus)',
    },
    country: { ar: 'فلسطين', en: 'Palestine', ur: 'فلسطین', tr: 'Filistin' },
    description: {
      ar: 'إذاعة القرآن الكريم الأولى في فلسطين من مدينة نابلس بالضفة الغربية وتبث للقدس وكافة الأرجاء.',
      en: 'Palestine’s premier Quran Radio broadcasting from Nablus to Jerusalem and across the land.',
      ur: 'فلسطین کا اولین قرآن کریم ریڈیو جو نابلس سے القدس اور پورے خطے میں نشر ہوتا ہے۔',
      tr: 'Nablus’tan Kudüs ve tüm bölgeye yayın yapan Filistin’in ilk Kur’an-ı Kerim Radyosu.',
    },
  },
  'jordan-quran': {
    name: {
      ar: 'إذاعة القرآن الكريم من الأردن 93.1 FM',
      en: 'Holy Quran Radio - Jordan 93.1 FM',
      ur: 'قرآن کریم ریڈیو - اردن 93.1 FM',
      tr: 'Kur’an-ı Kerim Radyosu - Ürdün 93.1 FM',
    },
    country: { ar: 'الأردن', en: 'Jordan', ur: 'اردن', tr: 'Ürdün' },
    description: {
      ar: 'إذاعة القرآن الكريم التابعة لمؤسسة الإذاعة والتلفزيون الأردنية من عمّان 93.1 FM.',
      en: 'Holy Quran Radio from Jordan Radio and Television Corporation in Amman on 93.1 FM.',
      ur: 'اردن ریڈیو اور ٹیلی ویژن کارپوریشن عمّان سے 93.1 FM پر قرآن کریم کی نشریات۔',
      tr: 'Amman’dan 93.1 FM frekansında yayın yapan Ürdün Devlet Kur’an-ı Kerim Radyosu.',
    },
  },
  'bahrain-quran': {
    name: {
      ar: 'إذاعة القرآن الكريم من البحرين 106.1 FM',
      en: 'Holy Quran Radio - Bahrain 106.1 FM',
      ur: 'قرآن کریم ریڈیو - بحرین 106.1 FM',
      tr: 'Kur’an-ı Kerim Radyosu - Bahreyn 106.1 FM',
    },
    country: { ar: 'البحرين', en: 'Bahrain', ur: 'بحرین', tr: 'Bahreyn' },
    description: {
      ar: 'البث المباشر لإذاعة القرآن الكريم من وزارة شؤون الإعلام بمملكة البحرين 106.1 FM.',
      en: 'Live broadcast from the Kingdom of Bahrain Ministry of Information Quran Radio on 106.1 FM.',
      ur: 'مملکتِ بحرین کی وزارتِ اطلاعات سے 106.1 FM پر قرآن کریم کی براہِ راست نشریات۔',
      tr: 'Bahreyn Krallığı Enformasyon Bakanlığı Kur’an-ı Kerim Radyosu 106.1 FM canlı yayını.',
    },
  },
  'reciter-abdulbasit': {
    name: {
      ar: 'إذاعة الشيخ عبد الباسط عبد الصمد',
      en: 'Sheikh Abdul Basit Abdul Samad Radio',
      ur: 'شیخ عبد الباسط عبد الصمد ریڈیو',
      tr: 'Şeyh Abdülbâsıt Abdüssamed Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'بث متواصل على مدار 24 ساعة لأندر تلاوات الشيخ عبد الباسط عبد الصمد المرتلة والمجودة.',
      en: '24/7 continuous stream of the rarest Murattal and Mujawwad recitations by Sheikh Abdul Basit Abdul Samad.',
      ur: 'شیخ عبد الباسط عبد الصمد کی نادر مرتل اور مجود تلاوتوں کی 24 گھنٹے مسلسل نشریات۔',
      tr: 'Şeyh Abdülbâsıt Abdüssamed’in en nadir mürattel ve mücevved tilavetlerinin 24 saat kesintisiz yayını.',
    },
  },
  'reciter-minshawi': {
    name: {
      ar: 'إذاعة الشيخ محمد صديق المنشاوي',
      en: 'Sheikh Mohamed Siddiq Al-Minshawi Radio',
      ur: 'شیخ محمد صدیق المنشاوی ریڈیو',
      tr: 'Şeyh Muhammed Sıddık el-Minşâvî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'بث إذاعي مستمر لتلاوات الصوت الباكي الشيخ محمد صديق المنشاوي بالمصحف المرتل والمجود.',
      en: 'Continuous stream of the deeply moving Murattal and Mujawwad recitations of Sheikh Al-Minshawi.',
      ur: 'رُلا دینے والی آواز، شیخ محمد صدیق المنشاوی کے مرتل اور مجود قرآن کی مسلسل نشریات۔',
      tr: 'Şeyh el-Minşâvî’nin etkileyici mürattel ve mücevved hatim tilavetlerinin kesintisiz yayını.',
    },
  },
  'reciter-hussary': {
    name: {
      ar: 'إذاعة الشيخ محمود خليل الحصري',
      en: 'Sheikh Mahmoud Khalil Al-Husary Radio',
      ur: 'شیخ محمود خلیل الحصری ریڈیو',
      tr: 'Şeyh Mahmud Halil el-Husarî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'إذاعة خاصة بتلاوات شيخ المقارئ المصرية محمود خليل الحصري برواية حفص عن عاصم.',
      en: 'Dedicated radio featuring recitations by Sheikh Mahmoud Khalil Al-Husary in Hafs an Asim.',
      ur: 'شیخ المقارئ محمود خلیل الحصری کی روایتِ حفص عن عاصم میں تلاوتوں کی خصوصی نشریات۔',
      tr: 'Mısır kurrâ şeyhi Mahmud Halil el-Husarî’nin Hafs an Âsım rivayetiyle özel tilavet yayını.',
    },
  },
  'reciter-mueaqly': {
    name: {
      ar: 'إذاعة الشيخ ماهر المعيقلي',
      en: 'Sheikh Maher Al-Muaiqly Radio',
      ur: 'شیخ ماہر المعیقلی ریڈیو',
      tr: 'Şeyh Mâhir el-Muaykılî Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات متواصلة على مدار الساعة بصوت إمام المسجد الحرام الشيخ ماهر المعيقلي.',
      en: '24/7 recitations in the soothing voice of Masjid Al-Haram Imam, Sheikh Maher Al-Muaiqly.',
      ur: 'امامِ مسجدِ حرام شیخ ماہر المعیقلی کی آواز میں چوبیس گھنٹے مسلسل تلاوت۔',
      tr: 'Mescid-i Harâm İmamı Şeyh Mâhir el-Muaykılî’nin sesinden 24 saat kesintisiz tilavetler.',
    },
  },
  'reciter-afasy': {
    name: {
      ar: 'إذاعة الشيخ مشاري راشد العفاسي',
      en: 'Sheikh Mishary Rashid Alafasy Radio',
      ur: 'شیخ مشاری راشد العفاسی ریڈیو',
      tr: 'Şeyh Mişari Râşid el-Afâsî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'بث إذاعي متواصل لأعذب تلاوات الشيخ مشاري راشد العفاسي لجميع سور القرآن الكريم.',
      en: 'Continuous broadcast of Sheikh Mishary Rashid Alafasy’s melodious recitations of the entire Quran.',
      ur: 'شیخ مشاری راشد العفاسی کی دلکش آواز میں مکمل قرآن کریم کی مسلسل نشریات۔',
      tr: 'Şeyh Mişari Râşid el-Afâsî’nin tüm surelerden eşsiz tilavetlerinin kesintisiz yayını.',
    },
  },
  'reciter-sudais': {
    name: {
      ar: 'إذاعة الشيخ عبد الرحمن السديس',
      en: 'Sheikh Abdur-Rahman As-Sudais Radio',
      ur: 'شیخ عبد الرحمن السدیس ریڈیو',
      tr: 'Şeyh Abdurrahman es-Sudeys Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات خاشعة من صلوات التراويح والحرم المكي الشريف بصوت الشيخ عبد الرحمن السديس.',
      en: 'Reverent Taraweeh and Masjid Al-Haram recitations by Sheikh Abdur-Rahman As-Sudais.',
      ur: 'مسجدِ حرام اور نمازِ تراویح سے شیخ عبد الرحمن السدیس کی پُرخشوع تلاوتیں۔',
      tr: 'Şeyh Abdurrahman es-Sudeys’ten Mescid-i Harâm ve Teravih namazlarından huşû dolu tilavetler.',
    },
  },
  'reciter-shuraim': {
    name: {
      ar: 'إذاعة الشيخ سعود الشريم',
      en: 'Sheikh Saud Al-Shuraim Radio',
      ur: 'شیخ سعود الشریم ریڈیو',
      tr: 'Şeyh Suûd eş-Şureym Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات عطرة ومؤثرة من محراب المسجد الحرام بصوت الشيخ سعود الشريم.',
      en: 'Heartfelt recitations from the Mihrab of Masjid Al-Haram by Sheikh Saud Al-Shuraim.',
      ur: 'محرابِ مسجدِ حرام سے شیخ سعود الشریم کی پُراثر اور خوبصورت تلاوتیں۔',
      tr: 'Mescid-i Harâm mihrabından Şeyh Suûd eş-Şureym’in etkileyici tilavetleri.',
    },
  },
  'reciter-dosari': {
    name: {
      ar: 'إذاعة الشيخ ياسر الدوسري',
      en: 'Sheikh Yasser Al-Dosari Radio',
      ur: 'شیخ یاسر الدوسری ریڈیو',
      tr: 'Şeyh Yâsir ed-Devserî Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات الحرم المكي الشريف الخاشعة بصوت إمام الحرم الشيخ ياسر الدوسري.',
      en: 'Reverent Makkah Grand Mosque recitations by Haram Imam Sheikh Yasser Al-Dosari.',
      ur: 'امامِ حرم شیخ یاسر الدوسری کی آواز میں حرمِ مکی کی پُرخشوع تلاوتیں۔',
      tr: 'Harem İmamı Şeyh Yâsir ed-Devserî’nin Mescid-i Harâm’dan huşû dolu tilavetleri.',
    },
  },
  'reciter-huthaifi': {
    name: {
      ar: 'إذاعة الشيخ علي بن عبد الرحمن الحذيفي',
      en: 'Sheikh Ali Al-Hudhaifi Radio',
      ur: 'شیخ علی الحذیفی ریڈیو',
      tr: 'Şeyh Ali el-Huzeyfî Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات متقنة وهادئة من رحاب المسجد النبوي الشريف بصوت الشيخ علي الحذيفي.',
      en: 'Measured, tranquil recitations from Al-Masjid an-Nabawi by Sheikh Ali Al-Hudhaifi.',
      ur: 'مسجدِ نبوی شریف سے شیخ علی الحذیفی کی پُرسکون اور متقن تلاوتیں۔',
      tr: 'Mescid-i Nebevî’den Şeyh Ali el-Huzeyfî’nin sakin ve ölçülü tilavetleri.',
    },
  },
  'reciter-minshawi-molem': {
    name: {
      ar: 'إذاعة الشيخ محمد صديق المنشاوي (المصحف المعلم)',
      en: 'Sheikh Al-Minshawi Radio (Teacher / Muallim)',
      ur: 'شیخ محمد صدیق المنشاوی ریڈیو (معلم قرآن)',
      tr: 'Şeyh el-Minşâvî Radyosu (Eğitim / Muallim)',
    },
    country: { ar: 'تعليم وترديد', en: 'Teaching & Repetition', ur: 'تعلیم و تکرار', tr: 'Eğitim ve Tekrar' },
    description: {
      ar: 'بث متواصل على مدار 24 ساعة للمصحف المعلم بصوت الشيخ محمد صديق المنشاوي مع ترديد الأطفال لتعليم القراءة الصحيحة.',
      en: '24/7 Mushaf Al-Muallim broadcast by Sheikh Al-Minshawi with children repeating for proper Tajweed learning.',
      ur: 'درست قراءت سکھانے کے لیے بچوں کے دہرانے کے ساتھ شیخ المنشاوی کا 24 گھنٹے معلم قرآن۔',
      tr: 'Çocukların tekrarıyla doğru okuyuş öğretimi için Şeyh el-Minşâvî’den 24 saat Muallim Hatmi yayını.',
    },
  },
  'reciter-hussary-molem': {
    name: {
      ar: 'إذاعة الشيخ محمود خليل الحصري (المصحف المعلم)',
      en: 'Sheikh Al-Husary Radio (Teacher / Muallim)',
      ur: 'شیخ محمود خلیل الحصری ریڈیو (معلم قرآن)',
      tr: 'Şeyh el-Husarî Radyosu (Eğitim / Muallim)',
    },
    country: { ar: 'تعليم وترديد', en: 'Teaching & Repetition', ur: 'تعلیم و تکرار', tr: 'Eğitim ve Tekrar' },
    description: {
      ar: 'بث مباشر للمصحف المعلم لشيخ المقارئ المصرية محمود خليل الحصري وإتقان مخارج الحروف.',
      en: 'Live broadcast of Sheikh Al-Husary’s Teacher Mushaf for mastering Quranic articulation and Tajweed.',
      ur: 'مخارجِ حروف کی مہارت کے لیے شیخ محمود خلیل الحصری کے معلم قرآن کی براہِ راست نشریات۔',
      tr: 'Harflerin mahreçlerini öğretmek için Şeyh el-Husarî’nin Muallim Hatmi canlı yayını.',
    },
  },
  'reciter-ajmi': {
    name: {
      ar: 'إذاعة الشيخ أحمد بن علي العجمي',
      en: 'Sheikh Ahmad Al-Ajmi Radio',
      ur: 'شیخ احمد بن علی العجمی ریڈیو',
      tr: 'Şeyh Ahmed el-Acemî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'بث متواصل لتلاوات الشيخ أحمد بن علي العجمي بصوته الندي والمؤثر لجميع سور القرآن الكريم.',
      en: 'Continuous stream of Sheikh Ahmad Al-Ajmi’s sweet and moving recitations of all Quran surahs.',
      ur: 'شیخ احمد بن علی العجمی کی پُراثر اور شیریں آواز میں تمام سورتوں کی مسلسل نشریات۔',
      tr: 'Şeyh Ahmed el-Acemî’nin tüm surelerden dokunaklı tilavetlerinin kesintisiz yayını.',
    },
  },
  'reciter-fares': {
    name: {
      ar: 'إذاعة الشيخ فارس عباد',
      en: 'Sheikh Fares Abbad Radio',
      ur: 'شیخ فارس عباد ریڈیو',
      tr: 'Şeyh Fâris Abbâd Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'تلاوات خاشعة ومهدئة للنفوس بصوت القارئ اليمني الشيخ فارس عباد برواية حفص عن عاصم.',
      en: 'Calming and reverent recitations by Yemeni reciter Sheikh Fares Abbad in Hafs an Asim.',
      ur: 'یمنی قاری شیخ فارس عباد کی پُرسکون اور پُرخشوع آواز میں روایتِ حفص کی تلاوتیں۔',
      tr: 'Yemenli karî Şeyh Fâris Abbâd’ın Hafs an Âsım rivayetiyle huzur veren tilavetleri.',
    },
  },
  'reciter-ghamdi': {
    name: {
      ar: 'إذاعة الشيخ سعد الغامدي',
      en: 'Sheikh Saad Al-Ghamdi Radio',
      ur: 'شیخ سعد الغامدی ریڈیو',
      tr: 'Şeyh Saad el-Ğâmidî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'بث مباشر على مدار 24 ساعة للقرآن الكريم كاملاً بصوت الشيخ سعد الغامدي.',
      en: '24/7 live stream of the complete Holy Quran recited by Sheikh Saad Al-Ghamdi.',
      ur: 'شیخ سعد الغامدی کی آواز میں مکمل قرآن کریم کی 24 گھنٹے براہِ راست نشریات۔',
      tr: 'Şeyh Saad el-Ğâmidî’nin sesinden 24 saat kesintisiz Kur’an-ı Kerim canlı yayını.',
    },
  },
  'reciter-qatami': {
    name: {
      ar: 'إذاعة الشيخ ناصر القطامي',
      en: 'Sheikh Nasser Al-Qatami Radio',
      ur: 'شیخ ناصر القطامی ریڈیو',
      tr: 'Şeyh Nâsır el-Katâmî Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'تلاوات صلوات القيام والتراويح الخاشعة والباكية بصوت الشيخ ناصر القطامي.',
      en: 'Deeply moving Qiyam and Taraweeh night prayer recitations by Sheikh Nasser Al-Qatami.',
      ur: 'قیام اللیل اور تراویح کی پُرخشوع و رقت انگیز تلاوتیں، شیخ ناصر القطامی کی آواز میں۔',
      tr: 'Şeyh Nâsır el-Katâmî’den teheccüd ve teravih namazlarının huşû dolu tilavetleri.',
    },
  },
  'reciter-jaber': {
    name: {
      ar: 'إذاعة الشيخ علي عبد الله جابر',
      en: 'Sheikh Ali Abdullah Jaber Radio',
      ur: 'شیخ علی عبد اللہ جابر ریڈیو',
      tr: 'Şeyh Ali Abdullah Câbir Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات الحرم المكي الشريف التاريخية والنادرة بصوت إمام المسجد الحرام الشيخ علي جابر رحمه الله.',
      en: 'Historic and rare Masjid Al-Haram recitations by late Imam Sheikh Ali Jaber (may Allah have mercy on him).',
      ur: 'امامِ مسجدِ حرام شیخ علی جابر رحمہ اللہ کی تاریخی اور نادر حرمِ مکی تلاوتیں۔',
      tr: 'Mescid-i Harâm eski imamı merhum Şeyh Ali Câbir’in tarihi ve nadir tilavetleri.',
    },
  },
  'reciter-abkar': {
    name: {
      ar: 'إذاعة الشيخ إدريس أبكر',
      en: 'Sheikh Idrees Abkar Radio',
      ur: 'شیخ ادریس ابکر ریڈیو',
      tr: 'Şeyh İdrîs Ebker Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'تلاوات خاشعة ومؤثرة جداً بصوت القارئ الشيخ إدريس أبكر.',
      en: 'Deeply emotional and reverent Quran recitations by Sheikh Idrees Abkar.',
      ur: 'قاری شیخ ادریس ابکر کی آواز میں انتہائی پُراثر اور پُرخشوع تلاوتیں۔',
      tr: 'Karî Şeyh İdrîs Ebker’in sesinden çok etkileyici ve huşû dolu tilavetler.',
    },
  },
  'reciter-ayyub': {
    name: {
      ar: 'إذاعة الشيخ محمد أيوب',
      en: 'Sheikh Muhammad Ayyub Radio',
      ur: 'شیخ محمد ایوب ریڈیو',
      tr: 'Şeyh Muhammed Eyyûb Radyosu',
    },
    country: { ar: 'أئمة الحرمين', en: 'Imams of Al-Haramain', ur: 'ائمہ حرمین', tr: 'Haremeyn İmamları' },
    description: {
      ar: 'تلاوات محراب المسجد النبوي الشريف الشجية بصوت إمام الحرم النبوي الشيخ محمد أيوب رحمه الله.',
      en: 'Soulful recitations from Al-Masjid an-Nabawi by late Imam Sheikh Muhammad Ayyub.',
      ur: 'امامِ مسجدِ نبوی شیخ محمد ایوب رحمہ اللہ کی آواز میں محرابِ نبوی کی دلنشین تلاوتیں۔',
      tr: 'Mescid-i Nebevî merhum imamı Şeyh Muhammed Eyyûb’un mihrabdan içli tilavetleri.',
    },
  },
  'reciter-jibreel': {
    name: {
      ar: 'إذاعة الشيخ محمد جبريل',
      en: 'Sheikh Muhammad Jibreel Radio',
      ur: 'شیخ محمد جبریل ریڈیو',
      tr: 'Şeyh Muhammed Cibrîl Radyosu',
    },
    country: { ar: 'تلاوات خاشعة', en: 'Reverent Recitations', ur: 'پُرخشوع تلاوتیں', tr: 'Huşû Dolu Tilavetler' },
    description: {
      ar: 'تلاوات ودعاء ختم القرآن الكريم التاريخية من جامع عمرو بن العاص بصوت الشيخ محمد جبريل.',
      en: 'Historic Quran recitations and Khatm Al-Quran supplications from Amr ibn al-As Mosque by Sheikh Muhammad Jibreel.',
      ur: 'جامع عمرو بن العاص سے شیخ محمد جبریل کی تاریخی تلاوتیں اور دعائے ختمِ قرآن۔',
      tr: 'Amr bin el-Âs Camii’nden Şeyh Muhammed Cibrîl’in tarihi hatim tilavetleri ve duaları.',
    },
  },
  'tafsir-quran': {
    name: {
      ar: 'إذاعة تفسير القرآن الكريم',
      en: 'Holy Quran Tafsir & Exegesis Radio',
      ur: 'تفسیرِ قرآن کریم ریڈیو',
      tr: 'Kur’an-ı Kerim Tefsiri Radyosu',
    },
    country: { ar: 'علوم القرآن', en: 'Quranic Sciences', ur: 'علومِ قرآن', tr: 'Kur’an İlimleri' },
    description: {
      ar: 'بث متواصل لشرح وتفسير آيات القرآن الكريم وتدبر معانيها.',
      en: 'Continuous broadcast explaining the verses of the Holy Quran and reflecting on their meanings.',
      ur: 'قرآن کریم کی آیات کی شرح و تفسیر اور معانی پر تدبر کی مسلسل نشریات۔',
      tr: 'Kur’an-ı Kerim ayetlerinin tefsiri, açıklaması ve tefekkürü üzerine kesintisiz yayın.',
    },
  },
  'athkar-sabah-masa': {
    name: {
      ar: 'إذاعة أذكار الصباح والمساء واليوم والليلة',
      en: 'Morning, Evening & Daily Athkar Radio',
      ur: 'صبح و شام اور شب و روز کے اذکار ریڈیو',
      tr: 'Sabah, Akşam ve Günlük Zikirler Radyosu',
    },
    country: { ar: 'أذكار وأدعية', en: 'Athkar & Supplications', ur: 'اذکار و دعائیں', tr: 'Zikir ve Dualar' },
    description: {
      ar: 'أذكار الصباح والمساء وأدعية اليوم والليلة الصحيحة المأثورة عن النبي ﷺ.',
      en: 'Authentic morning, evening, and daily remembrances narrated from the Prophet ﷺ.',
      ur: 'نبی کریم ﷺ سے ثابت شدہ صحیح صبح و شام کے اذکار اور شب و روز کی دعائیں۔',
      tr: 'Peygamber Efendimiz’den (sav) sahih sabah, akşam ve günlük zikir ve dualar.',
    },
  },
  'roqiah-shariah': {
    name: {
      ar: 'إذاعة الرقية الشرعية',
      en: 'Ruqyah Shariah Radio',
      ur: 'رقیہ شرعیہ ریڈیو',
      tr: 'Şer’î Rukye Radyosu',
    },
    country: { ar: 'شفاء وسكينة', en: 'Healing & Tranquility', ur: 'شفا و سکون', tr: 'Şifa ve Sekînet' },
    description: {
      ar: 'الرقية الشرعية الكاملة من القرآن الكريم وصحيح السنة النبوية للسكينة والشفاء.',
      en: 'Complete Islamic Ruqyah from the Holy Quran and authentic Sunnah for peace and healing.',
      ur: 'سکون اور شفا کے لیے قرآن کریم اور صحیح سنتِ نبوی سے مکمل رقیہ شرعیہ۔',
      tr: 'Huzur ve şifa için Kur’an-ı Kerim ve sahih Sünnet’ten eksiksiz Şer’î Rukye.',
    },
  },
};

export function getLocalizedRadioStation(
  station: QuranRadioStation,
  lang: SupportedLanguage
): { name: string; country: string; description: string } {
  const meta = LOCALIZED_RADIOS[station.id];
  if (!meta) {
    return { name: station.name, country: station.country, description: station.description };
  }
  return {
    name: pickLang(meta.name, lang),
    country: pickLang(meta.country, lang),
    description: pickLang(meta.description, lang),
  };
}

// ============================================================================
// 7. TAFSIR BOOKS (All 7 available tafsirs)
// ============================================================================

export const LOCALIZED_TAFSIRS: Record<number, { name: LocalizedTuple; author: LocalizedTuple }> = {
  16: {
    name: {
      ar: 'التفسير الميسر',
      en: 'Al-Tafsir Al-Muyassar (Simplified)',
      ur: 'التفسیر المیسر (آسان تفسیر)',
      tr: 'et-Tefsîru’l-Müyesser (Kolaylaştırılmış Tefsir)',
    },
    author: {
      ar: 'مجمع الملك فهد لطباعة المصحف الشريف',
      en: 'King Fahd Glorious Quran Printing Complex',
      ur: 'شاہ فہد قرآن پرنٹنگ کمپلیکس',
      tr: 'Kral Fahd Mushaf Basım Kompleksi',
    },
  },
  91: {
    name: {
      ar: 'تفسير السعدي',
      en: 'Tafsir As-Sa’di',
      ur: 'تفسیر السعدی',
      tr: 'es-Sa’dî Tefsiri',
    },
    author: {
      ar: 'الشيخ عبد الرحمن بن ناصر السعدي',
      en: 'Sheikh Abdur-Rahman bin Nasir As-Sa’di',
      ur: 'شیخ عبد الرحمن بن ناصر السعدی',
      tr: 'Şeyh Abdurrahman bin Nâsır es-Sa’dî',
    },
  },
  14: {
    name: {
      ar: 'تفسير ابن كثير',
      en: 'Tafsir Ibn Kathir',
      ur: 'تفسیر ابن کثیر',
      tr: 'İbn Kesîr Tefsiri',
    },
    author: {
      ar: 'الإمام الحافظ ابن كثير',
      en: 'Imam Al-Hafiz Ibn Kathir',
      ur: 'امام حافظ ابن کثیر',
      tr: 'İmam Hafız İbn Kesîr',
    },
  },
  15: {
    name: {
      ar: 'تفسير الطبري',
      en: 'Tafsir At-Tabari',
      ur: 'تفسیر الطبری',
      tr: 'et-Taberî Tefsiri',
    },
    author: {
      ar: 'الإمام محمد بن جرير الطبري',
      en: 'Imam Muhammad ibn Jarir At-Tabari',
      ur: 'امام محمد بن جریر الطبری',
      tr: 'İmam Muhammed bin Cerîr et-Taberî',
    },
  },
  90: {
    name: {
      ar: 'تفسير القرطبي',
      en: 'Tafsir Al-Qurtubi',
      ur: 'تفسیر القرطبی',
      tr: 'el-Kurtubî Tefsiri',
    },
    author: {
      ar: 'الإمام شمس الدين القرطبي',
      en: 'Imam Shamsud-Din Al-Qurtubi',
      ur: 'امام شمس الدین القرطبی',
      tr: 'İmam Şemseddin el-Kurtubî',
    },
  },
  94: {
    name: {
      ar: 'تفسير البغوي',
      en: 'Tafsir Al-Baghawi',
      ur: 'تفسیر البغوی',
      tr: 'el-Begavî Tefsiri',
    },
    author: {
      ar: 'الإمام الحسين بن مسعود البغوي',
      en: 'Imam Al-Husayn ibn Mas’ud Al-Baghawi',
      ur: 'امام حسین بن مسعود البغوی',
      tr: 'İmam el-Hüseyin bin Mes’ûd el-Begavî',
    },
  },
  93: {
    name: {
      ar: 'التفسير الوسيط',
      en: 'Al-Tafsir Al-Wasit',
      ur: 'التفسیر الوسیط',
      tr: 'et-Tefsîru’l-Vasît',
    },
    author: {
      ar: 'د. محمد سيد طنطاوي',
      en: 'Dr. Muhammad Sayyid Tantawi',
      ur: 'ڈاکٹر محمد سید طنطاوی',
      tr: 'Dr. Muhammed Seyyid Tantâvî',
    },
  },
};

export function getLocalizedTafsirOption(
  tafsir: { id: number; name: string; author: string },
  lang: SupportedLanguage
): { name: string; author: string } {
  const entry = LOCALIZED_TAFSIRS[tafsir.id];
  if (!entry) return { name: tafsir.name, author: tafsir.author };
  return {
    name: pickLang(entry.name, lang),
    author: pickLang(entry.author, lang),
  };
}

// ============================================================================
// 8. ATHKAR ITEMS, CATEGORIES & INTERVALS
// ============================================================================

const LOCALIZED_THIKR_META: Record<
  string,
  { categoryName: LocalizedTuple; meaning: LocalizedTuple; virtue: LocalizedTuple }
> = {
  'tasbeeh-azeem': {
    categoryName: { ar: 'التسبيح', en: 'Tasbeeh (Glorification)', ur: 'تسبیح', tr: 'Tesbih (Yüceltme)' },
    meaning: {
      ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ',
      en: 'Glory and praise be to my Lord, the Supreme.',
      ur: 'پاک ہے میرا ربِ عظیم اور اس کی حمد ہے۔',
      tr: 'Yüce Rabbimi hamd ile tesbih ve tenzih ederim.',
    },
    virtue: {
      ar: '«سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ - تَعْظِيمٌ لِلَّهِ وَتَنْزِيهٌ لَهُ سُبْحَانَهُ»',
      en: '"Subhana Rabbiyal-Azim wa bihamdihi" — Glorifying and exalting Allah the Almighty.',
      ur: '«سبحان ربی العظیم وبحمدہ» — اللہ سبحانہ وتعالیٰ کی تعظیم اور پاکیزگی کا بیان۔',
      tr: '«Subhâne Rabbiye’l-Azîm ve bihamdihî» — Yüce Allah’ı noksanlıklardan tenzih ve tazim etmektir.',
    },
  },
  'tawheed-1': {
    categoryName: { ar: 'التهليل والتوحيد', en: 'Tawheed (Oneness of Allah)', ur: 'تہلیل و توحید', tr: 'Tehîl ve Tevhid' },
    meaning: {
      ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      en: 'None has the right to be worshipped but Allah alone without partner; to Him belongs all sovereignty and praise, and He is Omnipotent over all things.',
      ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں، اسی کے لیے بادشاہی اور تمام تعریفیں ہیں، اور وہ ہر چیز پر قادر ہے۔',
      tr: 'Allah’tan başka ilah yoktur; O tektir, ortağı yoktur. Mülk O’nundur, hamd O’nadır ve O her şeye kadirdir.',
    },
    virtue: {
      ar: 'قال ﷺ: «خَيْرُ مَا قُلْتُ أَنَا وَالنَّبِيُّونَ مِنْ قَبْلِي: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ...»',
      en: 'The Prophet ﷺ said: "The best supplication I and the Prophets before me have uttered is: La ilaha illallahu wahdahu la sharika lah..."',
      ur: 'نبی ﷺ نے فرمایا: «سب سے بہترین کلمہ جو میں نے اور مجھ سے پہلے نبیوں نے کہا: لا الہ الا اللہ وحدہ لا شریک لہ...»',
      tr: 'Peygamber ﷺ şöyle buyurdu: «Benim ve benden önceki peygamberlerin söylediği en hayırlı söz: Lâ ilâhe illallâhu vahdehû lâ şerîke leh...»',
    },
  },
  'hawqala-1': {
    categoryName: { ar: 'الحوقلة', en: 'Hawqalah', ur: 'حوقلہ', tr: 'Havkale' },
    meaning: {
      ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
      en: 'There is neither might nor power except through Allah.',
      ur: 'نیکی کرنے کی طاقت اور برائی سے بچنے کی قوت صرف اللہ ہی کی توفیق سے ہے۔',
      tr: 'Güç ve kuvvet yalnızca Allah iledir.',
    },
    virtue: {
      ar: 'قال ﷺ: «أَلَا أَدُلُّكَ عَلَى كَلِمَةٍ هِيَ كَنْزٌ مِنْ كُنُوزِ الْجَنَّةِ؟: لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ»',
      en: 'The Prophet ﷺ said: "Shall I not direct you to a treasure from the treasures of Paradise? La hawla wa la quwwata illa billah."',
      ur: 'نبی ﷺ نے فرمایا: «کیا میں تمہیں جنت کے خزانوں میں سے ایک خزانہ نہ بتاؤں؟ لا حول ولا قوۃ الا باللہ»',
      tr: 'Peygamber ﷺ buyurdu: «Sana cennet hazinelerinden bir hazine göstereyim mi? Lâ havle ve lâ kuvvete illâ billâh.»',
    },
  },
  'salawat-nabi': {
    categoryName: { ar: 'الصلاة على النبي ﷺ', en: 'Salawat upon the Prophet ﷺ', ur: 'درود شریف ﷺ', tr: 'Peygamber Efendimize Salavat ﷺ' },
    meaning: {
      ar: 'صَلِّ عَلَى النَّبِيِّ مُحَمَّد ﷺ',
      en: 'Send peace and blessings upon the Prophet Muhammad ﷺ.',
      ur: 'نبی کریم حضرت محمد ﷺ پر درود و سلام بھیجیں۔',
      tr: 'Peygamberimiz Hz. Muhammed’e (sav) salat ve selam getir.',
    },
    virtue: {
      ar: 'قال ﷺ: «مَنْ صَلَّى عَلَيَّ صَلَاةً صَلَّى اللَّهُ عَلَيْهِ بِهَا عَشْرًا»',
      en: 'The Prophet ﷺ said: "Whoever sends blessings upon me once, Allah will send blessings upon him tenfold."',
      ur: 'نبی ﷺ نے فرمایا: «جو مجھ پر ایک بار درود بھیجتا ہے، اللہ اس پر دس رحمتیں نازل فرماتا ہے»',
      tr: 'Peygamber ﷺ buyurdu: «Kim bana bir defa salat getirirse, Allah ona on rahmet eder.»',
    },
  },
  'tasbeeh-quddoos': {
    categoryName: { ar: 'التسبيح والتقديس', en: 'Glorifying the Most Holy', ur: 'تسبیح و تقدیس', tr: 'Tesbih ve Takdis' },
    meaning: {
      ar: 'سُبْحَانَ الْمَلِكِ الْقُدُّوسِ',
      en: 'Glory be to the Sovereign, the Most Holy.',
      ur: 'پاک ہے وہ بادشاہ جو نہایت مقدس ہے۔',
      tr: 'Mülkün sahibi ve her türlü noksanlıktan münezzeh olan Kudüs Allah’ı tesbih ederim.',
    },
    virtue: {
      ar: '«كَانَ رَسُولُ اللَّهِ ﷺ إِذَا سَلَّمَ مِنَ الْوِتْرِ قَالَ: سُبْحَانَ الْمَلِكِ الْقُدُّوسِ»',
      en: '"When the Messenger of Allah ﷺ finished the Witr prayer, he would say: Subhanal-Malikil-Quddoos."',
      ur: '«رسول اللہ ﷺ جب وتر سے سلام پھیرتے تو فرماتے: سبحان الملک القدوس»',
      tr: '«Resûlullah ﷺ vitir namazından selam verdiğinde: Subhâne’l-Meliki’l-Kuddûs derdi.»',
    },
  },
  'baqiyat-1': {
    categoryName: { ar: 'الباقيات الصالحات', en: 'Everlasting Good Deeds', ur: 'باقیاتِ صالحات', tr: 'Bâkiyât-ı Sâlihât' },
    meaning: {
      ar: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ',
      en: 'Glory be to Allah, praise be to Allah, there is no god but Allah, and Allah is the Greatest.',
      ur: 'اللہ پاک ہے، تمام تعریف اللہ کے لیے ہے، اور اللہ سب سے بڑا ہے۔',
      tr: 'Allah’ı tesbih ederim, hamd Allah’a mahsustur ve Allah en büyüktür.',
    },
    virtue: {
      ar: '«أَحَبُّ الْكَلَامِ إِلَى اللَّهِ أَرْبَعٌ: سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ»',
      en: '"The most beloved words to Allah are four: SubhanAllah, Alhamdulillah, La ilaha illAllah, and Allahu Akbar."',
      ur: '«اللہ کو سب سے زیادہ محبوب چار کلمات ہیں: سبحان اللہ، الحمد للہ، لا الہ الا اللہ، اور اللہ اکبر»',
      tr: '«Allah’a en sevimli gelen söz dört tanedir: Subhânallâh, Elhamdülillâh, Lâ ilâhe illallâh ve Allâhu Ekber.»',
    },
  },
  'istighfar-custom': {
    categoryName: { ar: 'الاستغفار', en: 'Seeking Forgiveness (Istighfar)', ur: 'استغفار', tr: 'İstiğfar (Bağışlanma Dileme)' },
    meaning: {
      ar: 'أَسْتَغْفِرُ اللَّهَ',
      en: 'I seek the forgiveness of Allah.',
      ur: 'میں اللہ سے معافی مانگتا ہوں۔',
      tr: 'Allah’tan bağışlanma dilerim.',
    },
    virtue: {
      ar: 'قال ﷺ: «مَنْ لَزِمَ الِاسْتِغْفَارَ جَعَلَ اللَّهُ لَهُ مِنْ كُلِّ ضِيقٍ مَخْرَجًا»',
      en: 'The Prophet ﷺ said: "Whoever persists in seeking forgiveness, Allah will make a way out for him from every distress."',
      ur: 'نبی ﷺ نے فرمایا: «جو استغفار کو لازم پکڑ لے، اللہ اس کے لیے ہر تنگی سے نکلنے کا راستہ بنا دیتا ہے»',
      tr: 'Peygamber ﷺ buyurdu: «Kim istiğfara devam ederse, Allah ona her darlıktan bir çıkış yolu açar.»',
    },
  },
};

export function getLocalizedThikr(
  thikr: VoiceThikr,
  lang: SupportedLanguage
): { categoryName: string; meaning: string; virtue: string } {
  const meta = LOCALIZED_THIKR_META[thikr.id];
  if (!meta) {
    return {
      categoryName: thikr.categoryName,
      meaning: thikr.textDisplay,
      virtue: thikr.virtue,
    };
  }
  return {
    categoryName: pickLang(meta.categoryName, lang),
    meaning: pickLang(meta.meaning, lang),
    virtue: pickLang(meta.virtue, lang),
  };
}

const LOCALIZED_ATHKAR_INTERVALS: Record<number, LocalizedTuple> = {
  1: { ar: 'كل دقيقة (للتجربة السريعة)', en: 'Every 1 minute (Quick test)', ur: 'ہر 1 منٹ بعد (فوری تجربہ)', tr: 'Her 1 dakikada (Hızlı test)' },
  5: { ar: 'كل 5 دقائق', en: 'Every 5 minutes', ur: 'ہر 5 منٹ بعد', tr: 'Her 5 dakikada' },
  10: { ar: 'كل 10 دقائق (موصى به)', en: 'Every 10 minutes (Recommended)', ur: 'ہر 10 منٹ بعد (تجویز کردہ)', tr: 'Her 10 dakikada (Önerilen)' },
  15: { ar: 'كل 15 دقيقة', en: 'Every 15 minutes', ur: 'ہر 15 منٹ بعد', tr: 'Her 15 dakikada' },
  30: { ar: 'كل 30 دقيقة', en: 'Every 30 minutes', ur: 'ہر 30 منٹ بعد', tr: 'Her 30 dakikada' },
  60: { ar: 'كل ساعة', en: 'Every hour', ur: 'ہر گھنٹے بعد', tr: 'Her saatte bir' },
};

export function getLocalizedAthkarIntervalLabel(minutes: number, lang: SupportedLanguage): string {
  const entry = LOCALIZED_ATHKAR_INTERVALS[minutes];
  if (entry) return pickLang(entry, lang);
  if (lang === 'en') return `Every ${minutes} min`;
  if (lang === 'ur') return `ہر ${minutes} منٹ`;
  if (lang === 'tr') return `Her ${minutes} dk`;
  return `كل ${minutes} دقيقة`;
}
