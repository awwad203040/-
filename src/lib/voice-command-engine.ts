// Centralized Arabic Voice Command & Speech Recognition Engine
// محرك التعرف الصوتي والأوامر المنطوقة للمكفوفين وضعاف البصر - تطبيق أنيس المحراب

import { Capacitor } from '@capacitor/core';
import { SURAH_METADATA, POPULAR_RECITERS } from './quran-meta';
import { QURAN_RADIO_STATIONS } from './quran-radios';
import { getStoredLanguage, type SupportedLanguage } from './i18n';
import {
  getLocalizedSurahName,
  getLocalizedReciterName,
  getLocalizedRadioStation,
} from './localized-data';
import { speakAccessibility, triggerHaptic, announceToScreenReader } from './accessibility';
import { getReadingProgress } from './storage';
import {
  startNativeSpeechRecognition,
  stopNativeSpeechRecognition,
  addNativeSpeechListener,
  launchNativeVoiceDialog,
} from './athkar-native-bridge';

export interface VoiceCommandResult {
  action:
    | 'play_surah'
    | 'repeat_surah'
    | 'repeat_ayah_range'
    | 'pause'
    | 'resume'
    | 'next'
    | 'previous'
    | 'where_am_i'
    | 'open_read_quran'
    | 'open_radios'
    | 'play_radio'
    | 'unknown';
  surahNumber?: number;
  surahName?: string;
  reciterId?: number;
  reciterName?: string;
  repeatCount?: number;
  ayahStart?: number;
  ayahEnd?: number;
  repeatMode?: 'each_verse' | 'whole_range';
  isClipRepeat?: boolean;
  isAyahRepeat?: boolean;
  stationId?: string;
  stationName?: string;
  originalText: string;
  feedbackMessage: string;
}

// 1. فحص دعم المتصفح أو بيئة الهاتف الأصلية للتعرف الصوتي
export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
}

// 2. تطبيع وتنظيف النص العربي المنطوق لتسهيل المطابقة الدقيقة
export function normalizeArabicSpeech(raw: string): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .trim()
    // إزالة التشكيل والتنوين والشدة
    .replace(/[\u064B-\u065F\u0670]/g, '')
    // تطبيع الهمزات والألف
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    // إزالة المد والتطويل
    .replace(/\u0640/g, '')
    // تحويل الأرقام العربية الهندية إلى أرقام غربية
    .replace(/٠/g, '0')
    .replace(/١/g, '1')
    .replace(/٢/g, '2')
    .replace(/٣/g, '3')
    .replace(/٤/g, '4')
    .replace(/٥/g, '5')
    .replace(/٦/g, '6')
    .replace(/٧/g, '7')
    .replace(/٨/g, '8')
    .replace(/٩/g, '9')
    // إزالة علامات الترقيم والرموز غير المرغوبة
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()؟?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// 3. قاموس الأسماء البديلة والشائعة لجميع سور القرآن الكريم
const SURAH_ALIASES: Record<number, string[]> = {
  1: ['الفاتحه', 'الحمد', 'ام الكتاب', 'ام القران', 'السبع المثاني', 'فاتحه الكتاب'],
  2: ['البقره'],
  3: ['ال عمران', 'عمران'],
  4: ['النساء'],
  5: ['المائده'],
  6: ['الانعام'],
  7: ['الاعراف'],
  8: ['الانفال'],
  9: ['التوبه', 'براءه', 'التوبة'],
  10: ['يونس'],
  11: ['هود'],
  12: ['يوسف'],
  13: ['الرعد'],
  14: ['ابراهيم'],
  15: ['الحجر'],
  16: ['النحل'],
  17: ['الاسراء', 'بني اسرائيل', 'سبحان'],
  18: ['الكهف', 'اهل الكهف'],
  19: ['مريم'],
  20: ['طه'],
  21: ['الانبياء'],
  22: ['الحج'],
  23: ['المؤمنون', 'المؤمنين'],
  24: ['النور'],
  25: ['الفرقان'],
  26: ['الشعراء'],
  27: ['النمل'],
  28: ['القصص'],
  29: ['العنكبوت'],
  30: ['الروم'],
  31: ['لقمان'],
  32: ['السجده', 'الم تنزيل'],
  33: ['الاحزاب'],
  34: ['سبا'],
  35: ['فاطر', 'الملائكه'],
  36: ['يس', 'ياسين'],
  37: ['الصافات'],
  38: ['ص', 'صاد'],
  39: ['الزمر'],
  40: ['غافر', 'المؤمن'],
  41: ['فصلت', 'حم السجده'],
  42: ['الشورى'],
  43: ['الزخرف'],
  44: ['الدخان'],
  45: ['الجاثيه'],
  46: ['الاحقاف'],
  47: ['محمد', 'القتال'],
  48: ['الفتح', 'انا فتحنا'],
  49: ['الحجرات'],
  50: ['ق', 'قاف'],
  51: ['الذاريات'],
  52: ['الطور'],
  53: ['النجم'],
  54: ['القمر', 'اقتربت الساعه'],
  55: ['الرحمن'],
  56: ['الواقعه'],
  57: ['الحديد'],
  58: ['المجادله', 'قد سمع'],
  59: ['الحشر'],
  60: ['الممتحنه'],
  61: ['الصف'],
  62: ['الجمعه'],
  63: ['المنافقون', 'المنافقين'],
  64: ['التغابن'],
  65: ['الطلاق'],
  66: ['التحريم', 'يا ايها النبي لم تحرم'],
  67: ['الملك', 'تبارك', 'تبارك الذي بيده الملك', 'المنجيه', 'الواقيه'],
  68: ['القلم', 'نون', 'ن والقلم'],
  69: ['الحاقه'],
  70: ['المعارج', 'سال سائل'],
  71: ['نوح'],
  72: ['الجن', 'قل اوحي'],
  73: ['المزمل'],
  74: ['المدثر'],
  75: ['القيامه', 'لا اقسم بيوم القيامه'],
  76: ['الانسان', 'الدهر', 'هل اتى', 'هل اتى على الانسان'],
  77: ['المرسلات', 'والمرسلات'],
  78: ['النبا', 'عم', 'عم يتساءلون'],
  79: ['النازعات', 'والنازعات'],
  80: ['عبس', 'عبس وتولى'],
  81: ['التكوير', 'اذا الشمس كورت', 'كورت'],
  82: ['الانفطار', 'اذا السماء انفطرت'],
  83: ['المطففين', 'ويل للمطففين'],
  84: ['الانشقاق', 'اذا السماء انشقت'],
  85: ['البروج', 'والسماء ذات البروج'],
  86: ['الطارق', 'والسماء والطارق'],
  87: ['الاعلى', 'سبح اسم ربك الاعلى'],
  88: ['الغاشيه', 'هل اتاك حديث الغاشيه'],
  89: ['الفجر', 'والفجر'],
  90: ['البلد', 'لا اقسم بهذا البلد'],
  91: ['الشمس', 'والشمس وضحاها'],
  92: ['الليل', 'والليل اذا يغشى'],
  93: ['الضحى', 'والضحى'],
  94: ['الشرح', 'الانشراح', 'الم نشرح', 'الم نشرح لك صدرك'],
  95: ['التين', 'والتين', 'والتين والزيتون'],
  96: ['العلق', 'اقرا', 'اقرا باسم ربك'],
  97: ['القدر', 'انا انزلناه في ليلة القدر'],
  98: ['البينه', 'لم يكن', 'لم يكن الذين كفروا'],
  99: ['الزلزله', 'الزلزال', 'اذا زلزلت'],
  100: ['العاديات', 'والعاديات'],
  101: ['القارعه'],
  102: ['التكاثر', 'الهاكم التكاثر'],
  103: ['العصر', 'والعصر'],
  104: ['الهمزه', 'ويل لكل همزه'],
  105: ['الفيل', 'الم تر كيف فعل ربك'],
  106: ['قريش', 'لايلاف قريش'],
  107: ['الماعون', 'ارايت الذي'],
  108: ['الكوثر', 'انا اعطيناك الكوثر'],
  109: ['الكافرون', 'قل يا ايها الكافرون'],
  110: ['النصر', 'اذا جاء نصر الله'],
  111: ['المسد', 'تبت', 'تبت يدا'],
  112: ['الاخلاص', 'قل هو الله احد', 'التوحيد'],
  113: ['الفلق', 'قل اعوذ برب الفلق', 'المعوذه الاولى', 'المعوذتين'],
  114: ['الناس', 'قل اعوذ برب الناس', 'المعوذه الثانيه'],
};

// 4. مطابقة القارئ الصوتي إن ذكر المستخدم اسمه بالصوت
interface ReciterMatch {
  id: number;
  name: string;
}

const RECITER_VOICE_KEYS: { id: number; name: string; keys: string[] }[] = [
  // مصحف معلم ومجود للمنشاوي
  {
    id: 100,
    name: 'محمد صديق المنشاوي (المصحف المعلم)',
    keys: [
      'المنشاوي المعلم',
      'المنشاوي معلم',
      'المصحف المعلم للمنشاوي',
      'المصحف المعلم منشاوي',
      'منشاوي معلم',
      'منشاوي المعلم',
      'منشاوي مع الاطفال',
      'المنشاوي مع الاطفال',
      'المنشاوي بترديد الاطفال',
      'منشاوي بترديد الاطفال',
      'منشاوي ترديد',
      'المصحف المعلم',
      'مصحف معلم',
      'المعلم المنشاوي',
    ],
  },
  {
    id: 101,
    name: 'محمد صديق المنشاوي (مجود)',
    keys: ['المنشاوي مجود', 'منشاوي تجويد', 'تجويد المنشاوي', 'منشاوي مجود', 'المنشاوي تجويد'],
  },
  {
    id: 9,
    name: 'محمد صديق المنشاوي',
    keys: ['المنشاوي', 'منشاوي', 'صديق المنشاوي', 'محمد صديق المنشاوي'],
  },

  // مصحف معلم ومجود للحصري
  {
    id: 102,
    name: 'محمود خليل الحصري (المصحف المعلم)',
    keys: [
      'الحصري المعلم',
      'الحصري معلم',
      'المصحف المعلم للحصري',
      'المصحف المعلم حصري',
      'حصري معلم',
      'حصري المعلم',
      'حصري مع الاطفال',
      'الحصري مع الاطفال',
      'الحصري بترديد الاطفال',
      'حصري بترديد الاطفال',
      'حصري ترديد',
      'المعلم الحصري',
    ],
  },
  {
    id: 103,
    name: 'محمود خليل الحصري (مجود)',
    keys: ['الحصري مجود', 'حصري مجود', 'تجويد الحصري', 'الحصري تجويد'],
  },
  {
    id: 6,
    name: 'محمود خليل الحصري',
    keys: ['الحصري', 'حصري', 'محمود خليل الحصري'],
  },

  // باقي المشايخ والقراء
  { id: 7, name: 'مشاري راشد العفاسي', keys: ['العفاسي', 'مشاري', 'مشاري العفاسي', 'عفاسي'] },
  { id: 2, name: 'عبد الباسط عبد الصمد (مجود)', keys: ['عبد الباسط مجود', 'عبدالباسط مجود', 'تجويد عبد الباسط'] },
  { id: 1, name: 'عبد الباسط عبد الصمد', keys: ['عبد الباسط', 'عبدالباسط', 'عبد الصمد', 'عبدالصمد'] },
  { id: 104, name: 'ياسر الدوسري', keys: ['الدوسري', 'دوسري', 'ياسر الدوسري'] },
  { id: 8, name: 'ماهر المعيقلي', keys: ['المعيقلي', 'معيقلي', 'ماهر المعيقلي'] },
  { id: 3, name: 'عبد الرحمن السديس', keys: ['السديس', 'سديس', 'عبد الرحمن السديس', 'عبدالرحمن السديس'] },
  { id: 10, name: 'سعود الشريم', keys: ['الشريم', 'شريم', 'سعود الشريم'] },
  { id: 105, name: 'أحمد بن علي العجمي', keys: ['العجمي', 'عجمي', 'احمد العجمي', 'احمد بن علي العجمي'] },
  { id: 12, name: 'سعد الغامدي', keys: ['الغامدي', 'غامدي', 'سعد الغامدي'] },
  { id: 106, name: 'فارس عباد', keys: ['فارس عباد', 'عباد'] },
  { id: 107, name: 'ناصر القطامي', keys: ['القطامي', 'قطامي', 'ناصر القطامي'] },
  { id: 108, name: 'علي عبد الرحمن الحذيفي', keys: ['الحذيفي', 'حذيفي', 'علي الحذيفي', 'علي بن عبد الرحمن الحذيفي'] },
  { id: 109, name: 'علي عبد الله جابر', keys: ['علي جابر', 'علي عبد الله جابر'] },
  { id: 110, name: 'عبد الله بصفر', keys: ['بصفر', 'عبد الله بصفر', 'عبدالله بصفر'] },
  { id: 111, name: 'إدريس أبكر', keys: ['ابكر', 'ادريس ابكر', 'إدريس أبكر'] },
  { id: 112, name: 'محمد أيوب', keys: ['ايوب', 'محمد ايوب', 'الشيخ ايوب'] },
  { id: 113, name: 'محمد جبريل', keys: ['جبريل', 'محمد جبريل'] },
  { id: 114, name: 'محمد رفعت (التسجيلات الإذاعية النادرة)', keys: ['محمد رفعت', 'رفعت', 'الشيخ رفعت', 'الشيخ محمد رفعت', 'قيثارة السماء'] },
  { id: 4, name: 'أبو بكر الشاطري', keys: ['الشاطري', 'شاطري', 'ابو بكر', 'ابوبكر'] },
  { id: 5, name: 'هاني الرفاعي', keys: ['الرفاعي', 'رفاعي'] },
];

function detectReciterFromText(normalized: string): ReciterMatch | null {
  let bestMatch: ReciterMatch | null = null;
  let bestLength = 0;

  for (const r of RECITER_VOICE_KEYS) {
    for (const key of r.keys) {
      const normKey = normalizeArabicSpeech(key);
      if (normalized.includes(normKey) && normKey.length > bestLength) {
        bestMatch = { id: r.id, name: r.name };
        bestLength = normKey.length;
      }
    }
  }
  return bestMatch;
}

// 4.5 قاموس إذاعات القرآن الكريم ومحرك التعرف الصوتي عليها
interface RadioStationVoiceAlias {
  id: string;
  name: string;
  aliases: string[];
}

const RADIO_STATION_VOICE_ALIASES: RadioStationVoiceAlias[] = [
  // 1. مصر - القاهرة
  {
    id: 'cairo-egypt',
    name: 'إذاعة القرآن الكريم من القاهرة',
    aliases: [
      'اذاعه القران الكريم مصر',
      'اذاعه القران الكريم من القاهره',
      'اذاعه القران الكريم القاهره',
      'اذاعه القران مصر',
      'اذاعه القران القاهره',
      'اذاعه مصر',
      'اذاعه القاهره',
      'قران القاهره',
      'قران مصر',
      'راديو مصر',
      'راديو القاهره',
      'اذاعه مصر للقران',
      'محطه القاهره',
      'محطه مصر',
      'مصر',
      'القاهره',
    ],
  },
  // 2. السعودية - مكة والحرمين
  {
    id: 'saudi-mix',
    name: 'إذاعة القرآن الكريم من السعودية',
    aliases: [
      'اذاعه القران الكريم السعوديه',
      'اذاعه القران الكريم من السعوديه',
      'اذاعه القران الكريم مكه',
      'اذاعه القران الكريم الرياض',
      'اذاعه القران السعوديه',
      'اذاعه السعوديه',
      'اذاعه مكه',
      'اذاعه الحرمين',
      'اذاعه الحرم المكي',
      'اذاعه الرياض',
      'قران السعوديه',
      'قران مكه',
      'راديو السعوديه',
      'راديو مكه',
      'السعوديه',
      'مكه المكرمه',
      'مكه',
      'الحرمين',
      'الرياض',
    ],
  },
  // 3. الشارقة - الإمارات
  {
    id: 'sharjah-uae',
    name: 'إذاعة القرآن الكريم من الشارقة',
    aliases: [
      'اذاعه القران الكريم من الشارقه',
      'اذاعه القران الكريم الشارقه',
      'اذاعه القران الكريم الامارات',
      'اذاعه الشارقه',
      'اذاعه الامارات',
      'قران الشارقه',
      'قران الامارات',
      'راديو الشارقه',
      'الشارقه',
      'الامارات',
    ],
  },
  // 4. الكويت
  {
    id: 'kuwait-quran',
    name: 'إذاعة القرآن الكريم من الكويت',
    aliases: [
      'اذاعه القران الكريم من الكويت',
      'اذاعه القران الكريم الكويت',
      'اذاعه الكويت',
      'قران الكويت',
      'راديو الكويت',
      'الكويت',
    ],
  },
  // 5. فلسطين - القدس ونابلس
  {
    id: 'palestine-nablus',
    name: 'إذاعة القرآن الكريم من فلسطين (نابلس)',
    aliases: [
      'اذاعه القران الكريم من فلسطين',
      'اذاعه القران الكريم فلسطين',
      'اذاعه القران الكريم القدس',
      'اذاعه القران الكريم نابلس',
      'اذاعه فلسطين',
      'اذاعه القدس',
      'اذاعه نابلس',
      'قران فلسطين',
      'قران القدس',
      'فلسطين',
      'القدس',
      'نابلس',
    ],
  },
  // 6. الأردن
  {
    id: 'jordan-quran',
    name: 'إذاعة القرآن الكريم من الأردن 93.1 FM',
    aliases: [
      'اذاعه القران الكريم من الاردن',
      'اذاعه القران الكريم الاردن',
      'اذاعه الاردن',
      'اذاعه عمان',
      'قران الاردن',
      'الاردن',
      'عمان',
    ],
  },
  // 7. البحرين
  {
    id: 'bahrain-quran',
    name: 'إذاعة القرآن الكريم من البحرين 106.1 FM',
    aliases: [
      'اذاعه القران الكريم من البحرين',
      'اذاعه القران الكريم البحرين',
      'اذاعه البحرين',
      'قران البحرين',
      'البحرين',
      'المنامه',
    ],
  },
  // 8. الشيخ عبد الباسط عبد الصمد
  {
    id: 'reciter-abdulbasit',
    name: 'إذاعة الشيخ عبد الباسط عبد الصمد',
    aliases: [
      'اذاعه عبد الباسط',
      'اذاعه الشيخ عبد الباسط',
      'اذاعه عبدالباسط',
      'اذاعه عبد الباسط عبد الصمد',
      'راديو عبد الباسط',
      'قران عبد الباسط',
    ],
  },
  // 9. الشيخ محمد صديق المنشاوي
  {
    id: 'reciter-minshawi',
    name: 'إذاعة الشيخ محمد صديق المنشاوي',
    aliases: [
      'اذاعه المنشاوي',
      'اذاعه الشيخ المنشاوي',
      'اذاعه محمد صديق المنشاوي',
      'راديو المنشاوي',
      'قران المنشاوي',
    ],
  },
  // 10. الشيخ محمود خليل الحصري
  {
    id: 'reciter-hussary',
    name: 'إذاعة الشيخ محمود خليل الحصري',
    aliases: [
      'اذاعه الحصري',
      'اذاعه الشيخ الحصري',
      'اذاعه محمود خليل الحصري',
      'راديو الحصري',
      'قران الحصري',
    ],
  },
  // 11. الشيخ ماهر المعيقلي
  {
    id: 'reciter-mueaqly',
    name: 'إذاعة الشيخ ماهر المعيقلي',
    aliases: [
      'اذاعه المعيقلي',
      'اذاعه ماهر المعيقلي',
      'اذاعه الشيخ ماهر المعيقلي',
      'راديو المعيقلي',
    ],
  },
  // 12. الشيخ مشاري راشد العفاسي
  {
    id: 'reciter-afasy',
    name: 'إذاعة الشيخ مشاري راشد العفاسي',
    aliases: [
      'اذاعه العفاسي',
      'اذاعه مشاري العفاسي',
      'اذاعه الشيخ مشاري العفاسي',
      'اذاعه مشاري',
      'راديو العفاسي',
    ],
  },
  // 13. الشيخ عبد الرحمن السديس
  {
    id: 'reciter-sudais',
    name: 'إذاعة الشيخ عبد الرحمن السديس',
    aliases: [
      'اذاعه السديس',
      'اذاعه عبد الرحمن السديس',
      'اذاعه الشيخ السديس',
      'راديو السديس',
    ],
  },
  // 14. الشيخ سعود الشريم
  {
    id: 'reciter-shuraim',
    name: 'إذاعة الشيخ سعود الشريم',
    aliases: [
      'اذاعه الشريم',
      'اذاعه سعود الشريم',
      'اذاعه الشيخ الشريم',
      'راديو الشريم',
    ],
  },
  // 15. الشيخ ياسر الدوسري
  {
    id: 'reciter-dosari',
    name: 'إذاعة الشيخ ياسر الدوسري',
    aliases: [
      'اذاعه الدوسري',
      'اذاعه ياسر الدوسري',
      'اذاعه الشيخ ياسر الدوسري',
      'راديو الدوسري',
    ],
  },
  // 16. الشيخ علي الحذيفي
  {
    id: 'reciter-huthaifi',
    name: 'إذاعة الشيخ علي بن عبد الرحمن الحذيفي',
    aliases: [
      'اذاعه الحذيفي',
      'اذاعه علي الحذيفي',
      'اذاعه الشيخ الحذيفي',
      'راديو الحذيفي',
    ],
  },
  // 17. المصحف المعلم للمنشاوي
  {
    id: 'reciter-minshawi-molem',
    name: 'إذاعة الشيخ محمد صديق المنشاوي (المصحف المعلم)',
    aliases: [
      'اذاعه المنشاوي المعلم',
      'اذاعه المنشاوي مع الاطفال',
      'اذاعه المصحف المعلم للمنشاوي',
      'اذاعه مصحف المنشاوي المعلم',
      'اذاعه المنشاوي بترديد الاطفال',
    ],
  },
  // 18. المصحف المعلم للحصري
  {
    id: 'reciter-hussary-molem',
    name: 'إذاعة الشيخ محمود خليل الحصري (المصحف المعلم)',
    aliases: [
      'اذاعه الحصري المعلم',
      'اذاعه الحصري مع الاطفال',
      'اذاعه المصحف المعلم للحصري',
      'اذاعه مصحف الحصري المعلم',
    ],
  },
  // 19. الشيخ أحمد العجمي
  {
    id: 'reciter-ajmi',
    name: 'إذاعة الشيخ أحمد بن علي العجمي',
    aliases: [
      'اذاعه العجمي',
      'اذاعه احمد العجمي',
      'اذاعه الشيخ احمد العجمي',
      'راديو العجمي',
    ],
  },
  // 20. الشيخ فارس عباد
  {
    id: 'reciter-fares',
    name: 'إذاعة الشيخ فارس عباد',
    aliases: [
      'اذاعه فارس عباد',
      'اذاعه الشيخ فارس عباد',
      'راديو فارس عباد',
    ],
  },
  // 21. الشيخ سعد الغامدي
  {
    id: 'reciter-ghamdi',
    name: 'إذاعة الشيخ سعد الغامدي',
    aliases: [
      'اذاعه الغامدي',
      'اذاعه سعد الغامدي',
      'اذاعه الشيخ سعد الغامدي',
      'راديو الغامدي',
    ],
  },
  // 22. الشيخ ناصر القطامي
  {
    id: 'reciter-qatami',
    name: 'إذاعة الشيخ ناصر القطامي',
    aliases: [
      'اذاعه القطامي',
      'اذاعه ناصر القطامي',
      'اذاعه الشيخ ناصر القطامي',
      'راديو القطامي',
    ],
  },
  // 23. الشيخ علي جابر
  {
    id: 'reciter-jaber',
    name: 'إذاعة الشيخ علي عبد الله جابر',
    aliases: [
      'اذاعه علي جابر',
      'اذاعه الشيخ علي جابر',
      'راديو علي جابر',
    ],
  },
  // 24. الشيخ إدريس أبكر
  {
    id: 'reciter-abkar',
    name: 'إذاعة الشيخ إدريس أبكر',
    aliases: [
      'اذاعه ادريس ابكر',
      'اذاعه ابكر',
      'اذاعه الشيخ ادريس ابكر',
      'راديو ادريس ابكر',
    ],
  },
  // 25. الشيخ محمد أيوب
  {
    id: 'reciter-ayyub',
    name: 'إذاعة الشيخ محمد أيوب',
    aliases: [
      'اذاعه محمد ايوب',
      'اذاعه ايوب',
      'اذاعه الشيخ محمد ايوب',
      'راديو محمد ايوب',
    ],
  },
  // 26. الشيخ محمد جبريل
  {
    id: 'reciter-jibreel',
    name: 'إذاعة الشيخ محمد جبريل',
    aliases: [
      'اذاعه محمد جبريل',
      'اذاعه جبريل',
      'اذاعه الشيخ محمد جبريل',
      'راديو محمد جبريل',
    ],
  },
  // 27. تفسير القرآن الكريم
  {
    id: 'tafsir-quran',
    name: 'إذاعة تفسير القرآن الكريم',
    aliases: [
      'اذاعه التفسير',
      'اذاعه تفسير القران',
      'اذاعه تفسير القران الكريم',
      'راديو التفسير',
      'تفسير القران',
    ],
  },
  // 28. أذكار الصباح والمساء
  {
    id: 'athkar-sabah-masa',
    name: 'إذاعة أذكار الصباح والمساء واليوم والليلة',
    aliases: [
      'اذاعه الاذكار',
      'اذاعه اذكار الصباح والمساء',
      'اذاعه اذكار الصباح',
      'اذاعه اذكار المساء',
      'راديو الاذكار',
    ],
  },
  // 29. الرقية الشرعية
  {
    id: 'roqiah-shariah',
    name: 'إذاعة الرقية الشرعية',
    aliases: [
      'اذاعه الرقيه',
      'اذاعه الرقيه الشرعيه',
      'راديو الرقيه',
      'الرقيه الشرعيه',
    ],
  },
];

interface RadioMatch {
  stationId: string;
  stationName: string;
}

function detectRadioCommand(normalized: string): {
  isRadioIntent: boolean;
  stationMatch: RadioMatch | null;
  isGeneralOpen: boolean;
} {
  const radioKeywords = [
    'اذاعه',
    'اذاعات',
    'الإذاعة',
    'الإذاعات',
    'راديو',
    'الراديو',
    'محطه',
    'محطات',
    'بث مباشر',
    'بث حي',
  ];

  const hasRadioKeyword = radioKeywords.some((kw) => {
    const normKw = normalizeArabicSpeech(kw);
    return normalized.includes(normKw);
  });

  const isDirectCountryRadio =
    normalized.includes('القران الكريم مصر') ||
    normalized.includes('القران الكريم من القاهره') ||
    normalized.includes('القران الكريم القاهره') ||
    normalized.includes('القران الكريم السعوديه') ||
    normalized.includes('القران الكريم من السعوديه') ||
    normalized.includes('القران الكريم مكه') ||
    normalized.includes('القران الكريم الشارقه') ||
    normalized.includes('القران الكريم الامارات') ||
    normalized.includes('القران الكريم الكويت') ||
    normalized.includes('القران الكريم فلسطين') ||
    normalized.includes('القران الكريم الاردن') ||
    normalized.includes('القران الكريم البحرين');

  if (!hasRadioKeyword && !isDirectCountryRadio) {
    return { isRadioIntent: false, stationMatch: null, isGeneralOpen: false };
  }

  // 1. فحص أسماء الإذاعات المحددة أولاً
  let bestStation: RadioMatch | null = null;
  let maxScore = 0;

  for (const station of RADIO_STATION_VOICE_ALIASES) {
    for (const rawAlias of station.aliases) {
      const normAlias = normalizeArabicSpeech(rawAlias);
      if (!normAlias) continue;

      let score = 0;
      if (normalized === normAlias) {
        score = 2500 + normAlias.length * 10;
      } else if (normalized.includes(normAlias)) {
        score = 1500 + normAlias.length * 10;
      }

      if (score > maxScore) {
        maxScore = score;
        bestStation = { stationId: station.id, stationName: station.name };
      }
    }
  }

  if (bestStation && maxScore >= 1500) {
    return { isRadioIntent: true, stationMatch: bestStation, isGeneralOpen: false };
  }

  // 2. فحص أوامر فتح نافذة الإذاعات العامة
  const generalOpenPhrases = [
    'افتح اذاعات',
    'افتح الاذاعات',
    'اذاعات القران',
    'اذاعات القران الكريم',
    'اذاعات',
    'الاذاعات',
    'افتح الراديو',
    'الراديو',
    'راديو القران',
    'راديو القران الكريم',
    'قائمه الاذاعات',
    'نافذه الاذاعات',
    'نافذه اذاعات القران',
    'محطات القران',
    'محطات الاذاعه',
    'بث مباشر',
  ];

  const clean = normalized
    .replace(/^(افتح لي|افتح|اريد|ابغى|ابي|ودنا|ورني|عرض|شغل لي|شغل)\s*/g, '')
    .trim();

  const isGeneralOpen = generalOpenPhrases.some((phrase) => {
    const normP = normalizeArabicSpeech(phrase);
    return normalized === normP || clean === normP || normalized.includes(normP);
  });

  if (isGeneralOpen) {
    return { isRadioIntent: true, stationMatch: null, isGeneralOpen: true };
  }

  // 3. إذا قال "إذاعة القرآن الكريم" أو "شغل إذاعة القرآن" دون تحديد دولة، يتم توجيهه لإذاعة القاهرة كافتراضي رسمي
  if (
    normalized.includes('اذاعه القران') ||
    normalized.includes('اذاعه القران الكريم') ||
    normalized.includes('راديو القران')
  ) {
    return {
      isRadioIntent: true,
      stationMatch: { stationId: 'cairo-egypt', stationName: 'إذاعة القرآن الكريم من القاهرة' },
      isGeneralOpen: false,
    };
  }

  return { isRadioIntent: true, stationMatch: null, isGeneralOpen: true };
}

function normalizeLatinSpeech(raw: string): string {
  return (raw || '')
    .toLowerCase()
    .replace(/['’`\-_,.!?؟،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// تحويل الكلمات العددية العربية المنطوقة أو الأرقام إلى عدد صحيح
const ARABIC_WORD_NUMBERS: Record<string, number> = {
  'واحد': 1, 'واحده': 1, 'الاول': 1, 'الاولي': 1, 'اول': 1,
  'اثنين': 2, 'اثنان': 2, 'ثنتين': 2, 'تنتين': 2, 'الثاني': 2, 'الثانيه': 2,
  'ثلاث': 3, 'ثلاثه': 3, 'تلات': 3, 'تلاته': 3, 'الثالث': 3, 'الثالثه': 3,
  'اربع': 4, 'اربعه': 4, 'الرابع': 4, 'الرابعه': 4,
  'خمس': 5, 'خمسه': 5, 'الخامس': 5, 'الخامسه': 5,
  'ست': 6, 'سته': 6, 'السادس': 6, 'السادسه': 6,
  'سبع': 7, 'سبعه': 7, 'السابع': 7, 'السابعه': 7,
  'ثمان': 8, 'ثماني': 8, 'ثمانيه': 8, 'تمانيه': 8, 'الثامن': 8, 'الثامنه': 8,
  'تسع': 9, 'تسعه': 9, 'التاسع': 9, 'التاسعه': 9,
  'عشر': 10, 'عشره': 10, 'العاشر': 10, 'العاشره': 10,
  'احد عشر': 11, 'احدي عشر': 11, 'حداشر': 11,
  'اثنا عشر': 12, 'اثني عشر': 12, 'اتناشر': 12, 'ثنعش': 12,
  'ثلاثه عشر': 13, 'ثلاث عشر': 13, 'تلاتاشر': 13,
  'اربعه عشر': 14, 'اربع عشر': 14, 'اربعتاشر': 14,
  'خمسه عشر': 15, 'خمس عشر': 15, 'خمستاشر': 15,
  'سته عشر': 16, 'ست عشر': 16, 'ستاشر': 16,
  'سبعه عشر': 17, 'سبع عشر': 17, 'سبعتاشر': 17,
  'ثمانيه عشر': 18, 'ثماني عشر': 18, 'تمنتاشر': 18,
  'تسعه عشر': 19, 'تسع عشر': 19, 'تسعتاشر': 19,
  'عشرين': 20, 'عشرون': 20,
  'ثلاثين': 30, 'ثلاثون': 30,
  'اربعين': 40, 'اربعون': 40,
  'خمسين': 50, 'خمسون': 50,
  'ستين': 60, 'ستون': 60,
  'سبعين': 70, 'سبعون': 70,
  'ثمانين': 80, 'ثمانون': 80,
  'تسعين': 90, 'تسعون': 90,
  'ميه': 100, 'مائه': 100, 'مئه': 100,
  'ميتين': 200, 'مئتين': 200, 'مائتين': 200, 'مئتان': 200,
};

function parseArabicNumberPhrase(rawPhrase: string): number | null {
  const clean = rawPhrase.trim().replace(/\s+/g, ' ');
  if (!clean) return null;

  const digitMatch = clean.match(/\b(\d{1,3})\b/);
  if (digitMatch) {
    const val = parseInt(digitMatch[1], 10);
    return val > 0 ? val : null;
  }

  if (clean === 'مرتين' || clean === 'مرتان') return 2;
  if (clean === 'مره' || clean === 'مره واحده') return 1;

  if (ARABIC_WORD_NUMBERS[clean] !== undefined) {
    return ARABIC_WORD_NUMBERS[clean];
  }

  // أرقام مركبة مثل: خمسه وعشرين / مائتين وخمسه وخمسين
  const tokens = clean.split(/\s+/);
  let total = 0;
  let matchedAny = false;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i].replace(/^و(?=[ا-ي])/, '');
    if (i + 1 < tokens.length) {
      const twoWord = `${t} ${tokens[i + 1]}`;
      if (ARABIC_WORD_NUMBERS[twoWord] !== undefined) {
        total += ARABIC_WORD_NUMBERS[twoWord];
        matchedAny = true;
        i++;
        continue;
      }
    }
    if (ARABIC_WORD_NUMBERS[t] !== undefined) {
      total += ARABIC_WORD_NUMBERS[t];
      matchedAny = true;
    }
  }
  return matchedAny && total > 0 ? total : null;
}

const NUMBER_TOKEN_PATTERN = '(?:\\d{1,3}|مئتين|مائتين|ميتين|مائه|مئه|ميه|تسعين|تسعون|ثمانين|ثمانون|سبعين|سبعون|ستين|ستون|خمسين|خمسون|اربعين|اربعون|ثلاثين|ثلاثون|عشرين|عشرون|تسعه\\s+عشر|ثمانيه\\s+عشر|سبعه\\s+عشر|سته\\s+عشر|خمسه\\s+عشر|اربعه\\s+عشر|ثلاثه\\s+عشر|اثنا\\s+عشر|اثني\\s+عشر|احد\\s+عشر|احدي\\s+عشر|العاشره|العاشر|التاسعه|التاسع|الثامنه|الثامن|السابعه|السابع|السادسه|السادس|الخامسه|الخامس|الرابعه|الرابع|الثالثه|الثالث|الثانيه|الثاني|الاولي|الاول|عشره|عشر|تسعه|تسع|ثمانيه|ثماني|ثمان|سبعه|سبع|سته|ست|خمسه|خمس|اربعه|اربع|ثلاثه|ثلاث|تلاته|تلات|اثنين|اثنان|ثنتين|واحده|واحد|اول)(?:\\s+و(?:\\d{1,3}|[ا-ي]+)){0,2}';

interface ExtractedRepeatAndRange {
  hasRepeatIntent: boolean;
  repeatCount?: number;
  ayahStart?: number;
  ayahEnd?: number;
  repeatMode: 'each_verse' | 'whole_range';
  isClipRepeat: boolean;
  isAyahRepeat: boolean;
  famousSurahHint?: number;
  strippedArabicText: string;
}

function extractRepeatAndRangeFromSpeech(normalized: string, latinNorm: string): ExtractedRepeatAndRange {
  const latinAscii = latinNorm.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  let working = normalized;
  let hasRepeatIntent = /(?:^|\s)(?:كرر|كررها|كررلي|كرر لي|تكرار|تكرير|اعاده|اعد|ردد|حفظ)(?:\s|$)/.test(working) ||
    /\b(?:repeat|loop|times|repeter|repete|repetez|boucle|fois)\b/.test(latinAscii);

  const isClipRepeat = /(?:المقطع|مقطع)/.test(working) || /\b(?:passage|clip|extrait)\b/.test(latinAscii);
  const isAyahRepeat = /(?:ايه|الايه|ايات|الايات)/.test(working) || /\b(?:ayah|verse|verset|versets)\b/.test(latinAscii);
  const repeatMode: 'each_verse' | 'whole_range' =
    /(?:كل\s+ايه|لكل\s+ايه|ايه\s+بايه|كل\s+آية|each\s+verse|chaque\s+verset|verset\s+par\s+verset)/.test(working + ' ' + latinAscii)
      ? 'each_verse'
      : 'whole_range';

  let ayahStart: number | undefined;
  let ayahEnd: number | undefined;
  let famousSurahHint: number | undefined;

  // 1. آية الكرسي
  if (/ايه\s+الكرسي/.test(working) || /(?:ayat|ayah|verset)\s+(?:al\s+)?kursi/.test(latinAscii)) {
    ayahStart = 255;
    ayahEnd = 255;
    famousSurahHint = 2;
    working = working.replace(/ايه\s+الكرسي/g, ' ').trim();
  }

  // 2. نطاق الآيات: "من آية X إلى آية Y" أو "من الآية X لآية Y" أو "من X إلى Y"
  const rangeRegex = new RegExp(
    `(?:من\\s+)?(?:الايه|ايه|آيه)\\s*(${NUMBER_TOKEN_PATTERN})\\s*(?:الي|ال|لي|ل|لـ|لغايه|حتي|وحتي|-)\\s*(?:الايه|ايه|آيه)?\\s*(${NUMBER_TOKEN_PATTERN})`,
    'u'
  );
  const rangeMatch = working.match(rangeRegex);
  if (rangeMatch) {
    const n1 = parseArabicNumberPhrase(rangeMatch[1]);
    const n2 = parseArabicNumberPhrase(rangeMatch[2]);
    if (n1 && n2) {
      ayahStart = Math.min(n1, n2);
      ayahEnd = Math.max(n1, n2);
      working = working.replace(rangeMatch[0], ' ').trim();
    }
  } else {
    // نطاق إنجليزي/فرنسي: from ayah/verse X to Y | du verset X au verset Y
    const enRange = latinAscii.match(/(?:from|du|de)?\s*(?:ayah|verse|versets?)\s*(\d{1,3})\s*(?:to|au|a|jusqu a|-)\s*(?:ayah|verse|versets?)?\s*(\d{1,3})/);
    if (enRange) {
      const n1 = parseInt(enRange[1], 10);
      const n2 = parseInt(enRange[2], 10);
      if (n1 > 0 && n2 > 0) {
        ayahStart = Math.min(n1, n2);
        ayahEnd = Math.max(n1, n2);
      }
    }
  }

  // 3. آية مفردة: "آية 5" أو "الآية الخامسة"
  if (ayahStart === undefined) {
    const singleAyahRegex = new RegExp(`(?:الايه|ايه|آيه)\\s*(${NUMBER_TOKEN_PATTERN})`, 'u');
    const singleMatch = working.match(singleAyahRegex);
    if (singleMatch) {
      const n = parseArabicNumberPhrase(singleMatch[1]);
      if (n) {
        ayahStart = n;
        ayahEnd = n;
        working = working.replace(singleMatch[0], ' ').trim();
      }
    } else {
      const enSingle = latinAscii.match(/(?:ayah|verse|verset)\s*(\d{1,3})/);
      if (enSingle) {
        const n = parseInt(enSingle[1], 10);
        if (n > 0) {
          ayahStart = n;
          ayahEnd = n;
        }
      }
    }
  }

  // 4. عدد التكرارات
  let repeatCount: number | undefined;
  if (/(?:مستمر|بلا\s+توقف|على\s+طول|علي\s+طول|دائما|لا\s+تتوقف|مفتوح|infinite|forever|continuous|en\s+boucle|sans\s+arret|toujours)/.test(working + ' ' + latinAscii)) {
    repeatCount = 999;
    hasRepeatIntent = true;
    working = working.replace(/(?:تكرار\s+)?(?:مستمر|بلا\s+توقف|علي\s+طول|على\s+طول|دائما|لا\s+تتوقف)/g, ' ').trim();
  }

  if (repeatCount === undefined) {
    if (/(?:^|\s)(?:مرتين|مرتان)(?:\s|$)/.test(working)) {
      repeatCount = 2;
      hasRepeatIntent = true;
      working = working.replace(/(?:^|\s)(?:مرتين|مرتان)(?:\s|$)/g, ' ').trim();
    } else {
      const timesRegex = new RegExp(
        `(?:عدد\\s+(?:التكرارات|التكرار)|بعدد|تكرار|تكرير)?\\s*(${NUMBER_TOKEN_PATTERN})\\s*(?:مرات|مره|تكرارات|تكرار)`,
        'u'
      );
      const timesMatch = working.match(timesRegex);
      if (timesMatch) {
        const parsed = parseArabicNumberPhrase(timesMatch[1]);
        if (parsed) {
          repeatCount = Math.min(999, Math.max(1, parsed));
          hasRepeatIntent = true;
          working = working.replace(timesMatch[0], ' ').trim();
        }
      } else {
        // صيغة: "كررها 5" أو "تكرار 5"
        const verbNumRegex = new RegExp(`(?:كررها|كرر|تكرار|تكرير)\\s+(${NUMBER_TOKEN_PATTERN})(?:\\s|$)`, 'u');
        const verbNumMatch = working.match(verbNumRegex);
        if (verbNumMatch) {
          const parsed = parseArabicNumberPhrase(verbNumMatch[1]);
          if (parsed) {
            repeatCount = Math.min(999, Math.max(1, parsed));
            hasRepeatIntent = true;
            working = working.replace(verbNumMatch[0], ' ').trim();
          }
        } else {
          const enTimes = latinAscii.match(/(\d{1,3})\s*(?:times?|fois)/);
          if (enTimes) {
            repeatCount = Math.min(999, Math.max(1, parseInt(enTimes[1], 10)));
            hasRepeatIntent = true;
          }
        }
      }
    }
  }

  // تنظيف كلمات التكرار والمقطع الزائدة قبل مطابقة اسم السورة
  working = working
    .replace(/(?:^|\s)(?:و?كررها|و?كررلي|و?كرر لي|و?كرر|و?تكرار|و?تكرير|و?اعاده|و?اعد|و?ردد|المقطع الصوتي|المقطع|الصوتي|عدد التكرارات|المطلوبه|المطلوب|من|الي|ل|لي)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (ayahStart !== undefined && repeatCount === undefined && hasRepeatIntent) {
    repeatCount = 3; // الافتراضي عند طلب التكرار بدون تحديد رقم
  }

  return {
    hasRepeatIntent,
    repeatCount,
    ayahStart,
    ayahEnd,
    repeatMode,
    isClipRepeat,
    isAyahRepeat,
    famousSurahHint,
    strippedArabicText: working,
  };
}

function getLocalizedVoiceFeedback(
  kind:
    | 'unknown_empty'
    | 'pause'
    | 'resume'
    | 'next'
    | 'previous'
    | 'where_am_i'
    | 'open_read_quran'
    | 'play_radio'
    | 'open_radios'
    | 'play_surah'
    | 'repeat_surah'
    | 'repeat_ayah_range'
    | 'unknown_input',
  lang: SupportedLanguage,
  params?: {
    surah?: string;
    reciter?: string;
    station?: string;
    page?: number;
    raw?: string;
    repeatCount?: number;
    ayahStart?: number;
    ayahEnd?: number;
  }
): string {
  const s = params?.surah || '';
  const r = params?.reciter || '';
  const st = params?.station || '';
  const p = params?.page || 1;
  const raw = params?.raw || '';
  const rep = params?.repeatCount || 3;
  const a1 = params?.ayahStart || 1;
  const a2 = params?.ayahEnd || a1;

  if (lang === 'en') {
    switch (kind) {
      case 'unknown_empty':
        return 'I did not hear a clear command. Please speak again and mention a Surah name.';
      case 'pause':
        return 'Recitation paused.';
      case 'resume':
        return 'Resuming recitation.';
      case 'next':
        return 'Moving to the next Surah.';
      case 'previous':
        return 'Moving to the previous Surah.';
      case 'where_am_i':
        return `Your last reading position is ${s} on page ${p}.`;
      case 'open_read_quran':
        return 'Opening Read Quran & Index.';
      case 'play_radio':
        return `Playing ${st} and opening Quran Radios.`;
      case 'open_radios':
        return 'Opening Holy Quran Radio stations.';
      case 'play_surah':
        return r ? `Playing Surah ${s} recited by Sheikh ${r}.` : `Playing Surah ${s}.`;
      case 'repeat_surah':
        return `Repeating Surah ${s ? s + ' ' : ''}${rep === 999 ? 'continuously' : `${rep} times`}${r ? ` by Sheikh ${r}` : ''}.`;
      case 'repeat_ayah_range':
        return a1 === a2
          ? `Repeating Ayah ${a1} of Surah ${s} ${rep === 999 ? 'continuously' : `${rep} times`}${r ? ` by Sheikh ${r}` : ''}.`
          : `Repeating verses ${a1} to ${a2} of Surah ${s} ${rep === 999 ? 'continuously' : `${rep} times`}${r ? ` by Sheikh ${r}` : ''}.`;
      case 'unknown_input':
        return `Sorry, I could not recognize "${raw}". Try saying a Surah name like "Surah Al-Kahf" or "Surah Al-Baqarah".`;
    }
  }

  if (lang === 'ur') {
    switch (kind) {
      case 'unknown_empty':
        return 'واضح حکم سنائی نہیں دیا، براہ کرم دوبارہ بولیں اور سورۃ کا نام لیں۔';
      case 'pause':
        return 'تلاوت عارضی طور پر روک دی گئی ہے۔';
      case 'resume':
        return 'تلاوت دوبارہ جاری کی جا رہی ہے۔';
      case 'next':
        return 'اگلی سورۃ کی طرف منتقل کیا جا رہا ہے۔';
      case 'previous':
        return 'پچھلی سورۃ کی طرف منتقل کیا جا رہا ہے۔';
      case 'where_am_i':
        return `آپ نے آخری تلاوت سورۃ ${s} صفحہ ${p} پر چھوڑی تھی۔`;
      case 'open_read_quran':
        return 'قرآنِ پاک اور فہرست کھولی جا رہی ہے۔';
      case 'play_radio':
        return `${st} چلایا جا رہا ہے اور ریڈیو ونڈو کھولی جا رہی ہے۔`;
      case 'open_radios':
        return 'قرآنِ کریم ریڈیو اسٹیشنز کھولے جا رہے ہیں۔';
      case 'play_surah':
        return r ? `سورۃ ${s} شیخ ${r} کی آواز میں چلائی جا رہی ہے۔` : `سورۃ ${s} چلائی جا رہی ہے۔`;
      case 'repeat_surah':
        return `سورۃ ${s} ${rep === 999 ? 'مسلسل' : `${rep} مرتبہ`} دہرائی جا رہی ہے۔`;
      case 'repeat_ayah_range':
        return a1 === a2
          ? `آیت ${a1} ${rep === 999 ? 'مسلسل' : `${rep} مرتبہ`} دہرائی جا رہی ہے۔`
          : `آیت ${a1} سے ${a2} تک ${rep === 999 ? 'مسلسل' : `${rep} مرتبہ`} دہرایا جا رہا ہے۔`;
      case 'unknown_input':
        return `معذرت، "${raw}" کی سمجھ نہیں آئی۔ براہ کرم سورۃ کا نام بولیں، جیسے "سورۃ الکہف"۔`;
    }
  }

  if (lang === 'tr') {
    switch (kind) {
      case 'unknown_empty':
        return 'Net bir komut duyamadım, lütfen tekrar konuşun ve bir sure adı söyleyin.';
      case 'pause':
        return 'Tilavet duraklatıldı.';
      case 'resume':
        return 'Tilavet devam ettiriliyor.';
      case 'next':
        return 'Sonraki sureye geçiliyor.';
      case 'previous':
        return 'Önceki sureye geçiliyor.';
      case 'where_am_i':
        return `Son okuduğunuz yer: ${s} Suresi, ${p}. sayfa.`;
      case 'open_read_quran':
        return 'Kur’an Okuma ve Fihrist açılıyor.';
      case 'play_radio':
        return `${st} yayını başlatılıyor ve Radyo penceresi açılıyor.`;
      case 'open_radios':
        return 'Kur’an-ı Kerim Radyo istasyonları açılıyor.';
      case 'play_surah':
        return r ? `${s} Suresi, ${r} kıraatiyle çalınıyor.` : `${s} Suresi çalınıyor.`;
      case 'repeat_surah':
        return `${s} Suresi ${rep === 999 ? 'sürekli' : `${rep} kez`} tekrarlanıyor.`;
      case 'repeat_ayah_range':
        return a1 === a2
          ? `${a1}. ayet ${rep === 999 ? 'sürekli' : `${rep} kez`} tekrarlanıyor.`
          : `${a1}-${a2}. ayetler ${rep === 999 ? 'sürekli' : `${rep} kez`} tekrarlanıyor.`;
      case 'unknown_input':
        return `Üzgünüm, "${raw}" anlaşılamadı. "Kehf Suresi" veya "Bakara Suresi" gibi bir sure adı söyleyin.`;
    }
  }

  if (lang === 'fr') {
    switch (kind) {
      case 'unknown_empty':
        return 'Je n’ai pas entendu de commande claire. Veuillez parler à nouveau et mentionner le nom d’une sourate.';
      case 'pause':
        return 'Récitation mise en pause.';
      case 'resume':
        return 'Reprise de la récitation.';
      case 'next':
        return 'Passage à la sourate suivante.';
      case 'previous':
        return 'Passage à la sourate précédente.';
      case 'where_am_i':
        return `Votre dernière position de lecture est ${s} à la page ${p}.`;
      case 'open_read_quran':
        return 'Ouverture du Saint Coran et de l’index.';
      case 'play_radio':
        return `Lecture de ${st} et ouverture des radios du Coran.`;
      case 'open_radios':
        return 'Ouverture des stations de radio du Saint Coran.';
      case 'play_surah':
        return r ? `Lecture de la sourate ${s} récitée par Cheikh ${r}.` : `Lecture de la sourate ${s}.`;
      case 'repeat_surah':
        return `Répétition de la sourate ${s ? s + ' ' : ''}${rep === 999 ? 'en continu' : `${rep} fois`}${r ? ` par Cheikh ${r}` : ''}.`;
      case 'repeat_ayah_range':
        return a1 === a2
          ? `Répétition du verset ${a1}${s ? ` de la sourate ${s}` : ''} ${rep === 999 ? 'en continu' : `${rep} fois`}${r ? ` par Cheikh ${r}` : ''}.`
          : `Répétition des versets ${a1} à ${a2}${s ? ` de la sourate ${s}` : ''} ${rep === 999 ? 'en continu' : `${rep} fois`}${r ? ` par Cheikh ${r}` : ''}.`;
      case 'unknown_input':
        return `Désolé, je n’ai pas compris "${raw}". Essayez de dire un nom de sourate comme "Sourate Al-Kahf" ou "Sourate Al-Baqara".`;
    }
  }

  switch (kind) {
    case 'unknown_empty':
      return 'لم أسمع أمراً واضحاً، يرجى التحدث مجدداً ونطق اسم السورة.';
    case 'pause':
      return 'تم إيقاف التلاوة مؤقتاً.';
    case 'resume':
      return 'جاري استئناف التلاوة.';
    case 'next':
      return 'الانتقال إلى السورة التالية.';
    case 'previous':
      return 'الانتقال إلى السورة السابقة.';
    case 'where_am_i':
      return `آخر موضع قرأته هو سورة ${s} في الصفحة ${p}.`;
    case 'open_read_quran':
      return 'تم فتح نافذة اقرأ القرآن.';
    case 'play_radio':
      return `جاري تشغيل ${st} وفتح نافذة الإذاعات.`;
    case 'open_radios':
      return 'تم فتح نافذة إذاعات القرآن الكريم.';
    case 'play_surah':
      return r ? `جاري تشغيل سورة ${s} بصوت الشيخ ${r}.` : `جاري تشغيل سورة ${s}.`;
    case 'repeat_surah': {
      const repTxt = rep === 999 ? 'بشكل مستمر' : rep === 2 ? 'مرتين' : `${rep} مرات`;
      const sPart = s ? `سورة ${s} ` : 'السورة ';
      return r
        ? `جاري تشغيل وتكرار ${sPart}${repTxt} بصوت الشيخ ${r}.`
        : `جاري تشغيل وتكرار ${sPart}${repTxt}.`;
    }
    case 'repeat_ayah_range': {
      const repTxt = rep === 999 ? 'بشكل مستمر' : rep === 2 ? 'مرتين' : `${rep} مرات`;
      const sPart = s ? `من سورة ${s} ` : '';
      const rangeTxt = a1 === a2 ? `الآية ${a1}` : `من الآية ${a1} إلى الآية ${a2}`;
      return r
        ? `جاري تكرار ${rangeTxt} ${sPart}${repTxt} بصوت الشيخ ${r}.`
        : `جاري تكرار ${rangeTxt} ${sPart}${repTxt}.`;
    }
    case 'unknown_input':
      return `عذراً، لم أتعرف على "${raw}". تفضل بنطق اسم السورة مثل: "سورة الكهف" أو "سورة البقرة".`;
  }
}

// 5. محرك تحليل ومطابقة الأمر الصوتي
export function parseVoiceCommand(rawInput: string, langOverride?: SupportedLanguage): VoiceCommandResult {
  const activeLang = langOverride || getStoredLanguage();
  const normalized = normalizeArabicSpeech(rawInput);
  const latinNorm = normalizeLatinSpeech(rawInput);
  const latinAscii = latinNorm.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  if (!normalized && !latinNorm) {
    return {
      action: 'unknown',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('unknown_empty', activeLang),
    };
  }

  // أ. أوامر الإيقاف المؤقت
  const pauseKeywords = [
    'وقف', 'ايقاف', 'توقف', 'اسكت', 'كفى', 'سكون', 'اصمت', 'تسكيت',
    'pause', 'stop', 'quiet', 'mute', 'silence',
    'روکیں', 'رکو', 'بند کریں',
    'dur', 'durdur', 'sus', 'duraklat',
    'arrete', 'arreter', 'mets en pause', 'couper le son',
  ];
  if (
    pauseKeywords.some(
      (kw) =>
        normalized === kw ||
        normalized.startsWith(kw + ' ') ||
        normalized.endsWith(' ' + kw) ||
        latinNorm === kw ||
        latinNorm.startsWith(kw + ' ') ||
        latinAscii === kw ||
        latinAscii.startsWith(kw + ' ')
    )
  ) {
    return {
      action: 'pause',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('pause', activeLang),
    };
  }

  // ب. أوامر الاستئناف والتشغيل
  const resumeKeywords = [
    'استئناف', 'واصل', 'تابع', 'اكمل', 'كمل', 'شغل التلاوه', 'شغل الصوت',
    'resume', 'continue', 'keep playing', 'play recitation',
    'جاری رکھیں', 'چلائیں',
    'devam et', 'devam', 'sürdür',
    'reprendre', 'reprends', 'continuer', 'continue', 'rejouer',
  ];
  if (resumeKeywords.some((kw) => normalized.includes(kw) || latinNorm.includes(kw) || latinAscii.includes(kw))) {
    return {
      action: 'resume',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('resume', activeLang),
    };
  }

  // ج. أوامر التنقل: السورة التالية
  const nextKeywords = [
    'التالي', 'التاليه', 'السوره التاليه', 'بعدها', 'اللي بعدها', 'بعده',
    'next surah', 'next chapter', 'next',
    'اگلی سورت', 'اگلی',
    'sonraki sure', 'sonraki',
    'sourate suivante', 'suivante', 'suivant',
  ];
  if (nextKeywords.some((kw) => normalized.includes(kw) || latinNorm === kw || latinNorm.includes(kw) || latinAscii.includes(kw))) {
    return {
      action: 'next',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('next', activeLang),
    };
  }

  // د. أوامر التنقل: السورة السابقة
  const prevKeywords = [
    'السابق', 'السابقه', 'السوره السابقه', 'قبلها', 'اللي قبلها', 'قبله',
    'previous surah', 'prev surah', 'previous',
    'پچھلی سورت', 'پچھلی',
    'önceki sure', 'önceki',
    'sourate precedente', 'precedente', 'precedent',
  ];
  if (prevKeywords.some((kw) => normalized.includes(kw) || latinNorm === kw || latinNorm.includes(kw) || latinAscii.includes(kw))) {
    return {
      action: 'previous',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('previous', activeLang),
    };
  }

  // هـ. معرفة موضع القراءة الحالي والختمة ("أين توقفت")
  const locationKeywords = [
    'اين توقفت', 'وين وصلت', 'موقعي', 'مكاني', 'ختمتي', 'اخر قراءه', 'اين وصلت',
    'where did i stop', 'where am i', 'last reading', 'my progress', 'last position',
    'کہاں رکا', 'کہاں پہنچا', 'میری تلاوت', 'آخری تلاوت',
    'nerede kaldım', 'neredeyim', 'son okuduğum', 'son okuma',
    'ou me suis je arrete', 'ou en suis je', 'ma position', 'derniere lecture',
  ];
  if (locationKeywords.some((kw) => normalized.includes(kw) || latinNorm.includes(kw) || latinAscii.includes(kw))) {
    const prog = getReadingProgress();
    const page = prog?.pageNumber || 1;
    const sNum = prog?.surahNumber || 1;
    const sName = getLocalizedSurahName(sNum, activeLang);
    return {
      action: 'where_am_i',
      originalText: rawInput,
      surahNumber: sNum,
      surahName: sName,
      feedbackMessage: getLocalizedVoiceFeedback('where_am_i', activeLang, { surah: sName, page }),
    };
  }

  // و. فتح نافذة اقرأ القرآن
  const openReadKeywords = [
    'اقرا القران', 'فهرس القران', 'المصحف الشريف', 'فتح الفهرس', 'قائمه السور',
    'read quran', 'open quran', 'open mushaf', 'surah index',
    'قرآن پڑھیں', 'مصحف کھولیں',
    'kuran oku', 'mushafı aç', 'sure fihristi',
    'lire le coran', 'ouvrir le coran', 'ouvrir le mushaf', 'index des sourates',
  ];
  if (openReadKeywords.some((kw) => normalized.includes(kw) || latinNorm.includes(kw) || latinAscii.includes(kw))) {
    return {
      action: 'open_read_quran',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('open_read_quran', activeLang),
    };
  }

  // ز. أوامر إذاعات القرآن الكريم المباشرة
  const radioDetect = detectRadioCommand(normalized);
  if (radioDetect.isRadioIntent) {
    if (radioDetect.stationMatch) {
      const stationObj = QURAN_RADIO_STATIONS.find((s) => s.id === radioDetect.stationMatch?.stationId);
      const locStName = stationObj
        ? getLocalizedRadioStation(stationObj, activeLang).name
        : radioDetect.stationMatch.stationName;
      return {
        action: 'play_radio',
        stationId: radioDetect.stationMatch.stationId,
        stationName: locStName,
        originalText: rawInput,
        feedbackMessage: getLocalizedVoiceFeedback('play_radio', activeLang, { station: locStName }),
      };
    } else if (radioDetect.isGeneralOpen) {
      return {
        action: 'open_radios',
        originalText: rawInput,
        feedbackMessage: getLocalizedVoiceFeedback('open_radios', activeLang),
      };
    }
  }

  if (latinNorm.includes('radio') || latinNorm.includes('radyo') || normalized.includes('ریڈیو')) {
    if (latinAscii.includes('cairo') || latinAscii.includes('egypt') || latinAscii.includes('kahire') || latinAscii.includes('caire')) {
      const st = QURAN_RADIO_STATIONS.find((s) => s.id === 'cairo-egypt');
      const stName = st ? getLocalizedRadioStation(st, activeLang).name : 'Holy Quran Radio - Cairo';
      return {
        action: 'play_radio',
        stationId: 'cairo-egypt',
        stationName: stName,
        originalText: rawInput,
        feedbackMessage: getLocalizedVoiceFeedback('play_radio', activeLang, { station: stName }),
      };
    }
    if (latinAscii.includes('saudi') || latinAscii.includes('makkah') || latinAscii.includes('suudi') || latinAscii.includes('arabie') || latinAscii.includes('mecque')) {
      const st = QURAN_RADIO_STATIONS.find((s) => s.id === 'saudi-mix');
      const stName = st ? getLocalizedRadioStation(st, activeLang).name : 'Holy Quran Radio - Saudi Arabia';
      return {
        action: 'play_radio',
        stationId: 'saudi-mix',
        stationName: stName,
        originalText: rawInput,
        feedbackMessage: getLocalizedVoiceFeedback('play_radio', activeLang, { station: stName }),
      };
    }
    return {
      action: 'open_radios',
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('open_radios', activeLang),
    };
  }

  // ح. فحص اسم القارئ إن ذكر
  let detectedReciter = detectReciterFromText(normalized);
  if (!detectedReciter && latinNorm) {
    const rec = POPULAR_RECITERS.find((r) => {
      const enLow = r.englishName.toLowerCase();
      const parts = enLow.replace(/\(.*?\)/g, '').split(/\s+/).filter((p) => p.length > 3);
      return parts.some((p) => latinNorm.includes(p.replace(/^al-/, '').replace(/^as-/, '').replace(/^ar-/, '')));
    });
    if (rec) {
      detectedReciter = { id: rec.id, name: rec.name };
    }
  }
  const localizedReciterName = detectedReciter ? getLocalizedReciterName(detectedReciter.id, activeLang) : undefined;

  // ح2. استخراج أوامر التكرار (تكرار السورة أو آية محددة أو مقطع من آية إلى آية وعدد التكرارات)
  const repeatInfo = extractRepeatAndRangeFromSpeech(normalized, latinNorm);
  const workingText = repeatInfo.strippedArabicText || normalized;

  // البحث عن السورة بالرقم المباشر (مثلاً "سورة رقم 18" أو "surah 18")
  const numberMatch = workingText.match(/(?:سوره|رقم)\s*(\d{1,3})/) || latinNorm.match(/(?:surah|sura|sure|chapter)\s*(\d{1,3})/);
  if (numberMatch && numberMatch[1]) {
    const num = parseInt(numberMatch[1], 10);
    if (num >= 1 && num <= 114) {
      const sName = getLocalizedSurahName(num, activeLang);
      if (repeatInfo.ayahStart !== undefined) {
        const rep = repeatInfo.repeatCount || 3;
        return {
          action: 'repeat_ayah_range',
          surahNumber: num,
          surahName: sName,
          reciterId: detectedReciter?.id,
          reciterName: localizedReciterName,
          repeatCount: rep,
          ayahStart: repeatInfo.ayahStart,
          ayahEnd: repeatInfo.ayahEnd ?? repeatInfo.ayahStart,
          repeatMode: repeatInfo.repeatMode,
          isClipRepeat: repeatInfo.isClipRepeat,
          isAyahRepeat: repeatInfo.isAyahRepeat,
          originalText: rawInput,
          feedbackMessage: getLocalizedVoiceFeedback('repeat_ayah_range', activeLang, {
            surah: sName,
            reciter: localizedReciterName,
            repeatCount: rep,
            ayahStart: repeatInfo.ayahStart,
            ayahEnd: repeatInfo.ayahEnd ?? repeatInfo.ayahStart,
          }),
        };
      }
      if (repeatInfo.hasRepeatIntent && repeatInfo.repeatCount && repeatInfo.repeatCount > 1) {
        return {
          action: 'repeat_surah',
          surahNumber: num,
          surahName: sName,
          reciterId: detectedReciter?.id,
          reciterName: localizedReciterName,
          repeatCount: repeatInfo.repeatCount,
          isClipRepeat: repeatInfo.isClipRepeat,
          isAyahRepeat: repeatInfo.isAyahRepeat,
          originalText: rawInput,
          feedbackMessage: getLocalizedVoiceFeedback('repeat_surah', activeLang, {
            surah: sName,
            reciter: localizedReciterName,
            repeatCount: repeatInfo.repeatCount,
          }),
        };
      }
      return {
        action: 'play_surah',
        surahNumber: num,
        surahName: sName,
        reciterId: detectedReciter?.id,
        reciterName: localizedReciterName,
        originalText: rawInput,
        feedbackMessage: getLocalizedVoiceFeedback('play_surah', activeLang, {
          surah: sName,
          reciter: localizedReciterName,
        }),
      };
    }
  }

  // ط. تنظيف كلمات الطلب المعتادة للوصول إلى اسم السورة الصافي
  const splitParts = workingText.split(/(?:^|\s)(?:بصوت|صوت|للقارئ|لقارئ|للشيخ)(?:\s|$)/);
  const surahClause = (splitParts[0]?.trim() ? splitParts[0] : workingText).trim();

  let cleanName = surahClause
    .replace(/^(شغل لي|شغل|تشغيل|استمع الى|استمع لـ|استمع ل|استمع|اسمعني|اسمع|اقرا لي|اقرا|تلاوة|تلاوه|افتح لي|افتح|اريد|ابغى|ابغي|ابي|ودي اسمع|ممكن سورة|ممكن سوره|القران|القران الكريم)\s*/g, '')
    .replace(/^(?:سوره|سورة|سورۃ)\s+/g, '')
    .replace(/\s+(كامله|كاملة|كاملا)$/g, '')
    .trim();

  for (const r of RECITER_VOICE_KEYS) {
    for (const k of r.keys) {
      const normKey = normalizeArabicSpeech(k);
      cleanName = cleanName.replace(new RegExp(`(?:^|\\s)(?:الشيخ|قارئ|القارئ)?\\s*${normKey}(?:\\s|$)`, 'g'), ' ').trim();
    }
  }
  cleanName = cleanName
    .replace(/(?:^|\s)(?:بصوت|صوت|للقارئ|لقارئ|للشيخ|الشيخ|قارئ|القارئ)(?:\s|$)/g, ' ')
    .replace(/^(?:سوره|سورة|سورۃ)\s+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanTokens = cleanName.split(/\s+/).filter(Boolean);
  const cleanWithoutAl = cleanName.startsWith('ال') && cleanName.length > 2 ? cleanName.substring(2) : cleanName;

  // ي. مطابقة اسم السورة النقي بأعلى درجات الدقة والتمييز بين السور المتشابهة
  let bestMatch: { surahNumber: number; surahName: string; score: number } | null = null;
  let highestScore = 0;

  if (cleanName.length > 0 || latinNorm.length > 0) {
    for (let s = 1; s <= 114; s++) {
      const meta = SURAH_METADATA[s];
      if (!meta) continue;

      const normOfficial = normalizeArabicSpeech(meta.name);
      const aliases = (SURAH_ALIASES[s] || []).map((a) => normalizeArabicSpeech(a)).filter((a) => a.length > 1 || a === 'ص' || a === 'ق');
      const candidateNames = [normOfficial, ...aliases];

      for (const name of candidateNames) {
        if (!name) continue;
        const nameWithoutAl = name.startsWith('ال') && name.length > 2 ? name.substring(2) : name;

        let score = 0;

        if (name.length === 1) {
          if (cleanName === name) {
            score = 1500;
          } else if (cleanTokens.includes(name) && cleanTokens.length <= 2) {
            score = 1200;
          }
        } else {
          if (cleanName === name) {
            score = 2000 + name.length * 10;
          } else if (cleanName === nameWithoutAl) {
            score = 1900 + name.length * 10;
          } else if (cleanWithoutAl === name) {
            score = 1850 + name.length * 10;
          } else if (cleanWithoutAl === nameWithoutAl) {
            score = 1800 + name.length * 10;
          } else if (cleanTokens.includes(name)) {
            score = 1400 + name.length * 10;
          } else if (cleanTokens.includes(nameWithoutAl)) {
            score = 1350 + name.length * 10;
          } else if (name.includes(' ') && cleanName.includes(name)) {
            score = 1600 + name.length * 10;
          } else {
            const wordRegexWithAl = new RegExp(`(?:^|\\s)${name}(?:\\s|$)`, 'u');
            const wordRegexNoAl = new RegExp(`(?:^|\\s)${nameWithoutAl}(?:\\s|$)`, 'u');

            if (wordRegexWithAl.test(cleanName)) {
              score = 1000 + name.length * 10;
            } else if (wordRegexNoAl.test(cleanName)) {
              score = 950 + name.length * 10;
            } else if (wordRegexWithAl.test(workingText)) {
              score = 700 + name.length * 5;
            } else if (wordRegexNoAl.test(workingText)) {
              score = 650 + name.length * 5;
            }
          }
        }

        if (score > highestScore) {
          highestScore = score;
          bestMatch = { surahNumber: s, surahName: meta.name, score };
        }
      }

      if (latinNorm) {
        const cleanLatin = latinAscii
          .replace(/^(play|open|listen to|read|recite|repeat|loop|lire|ecouter|reciter|ouvrir|repeter|repete|repetez|boucle|surah|sura|sure|suresi|sourate)\s+/g, '')
          .replace(/\s+(suresi|surah|sura|sourate|chapter)$/g, '')
          .trim();
        const enName = normalizeLatinSpeech(getLocalizedSurahName(s, 'en'));
        const trName = normalizeLatinSpeech(getLocalizedSurahName(s, 'tr'));
        const frName = normalizeLatinSpeech(getLocalizedSurahName(s, 'fr')).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const enShort = enName.replace(/^(al |an |ar |as |ash |at |az |adh )/, '').trim();
        const frShort = frName.replace(/^(al |an |ar |as |ach |at |az |adh )/, '').trim();

        let lScore = 0;
        if (cleanLatin === enName || cleanLatin === trName || cleanLatin === frName) {
          lScore = 2000 + cleanLatin.length * 10;
        } else if ((cleanLatin === enShort && enShort.length > 2) || (cleanLatin === frShort && frShort.length > 2)) {
          lScore = 1800 + cleanLatin.length * 10;
        } else if (frShort.length > 2 && latinAscii.includes(frShort)) {
          lScore = 950 + frShort.length * 10;
        } else if (enShort.length > 2 && latinNorm.includes(enShort)) {
          lScore = 900 + enShort.length * 10;
        } else if (trName.length > 2 && latinNorm.includes(trName)) {
          lScore = 950 + trName.length * 10;
        }
        if (lScore > highestScore) {
          highestScore = lScore;
          bestMatch = { surahNumber: s, surahName: meta.name, score: lScore };
        }
      }
    }
  }

  const resolvedSurahNum = bestMatch?.surahNumber || repeatInfo.famousSurahHint;

  // ك. إذا طُلب تكرار آية أو مقطع (من آية كذا إلى آية كذا) — حتى لو لم يذكر السورة (تُستخدم السورة الحالية)
  if (repeatInfo.ayahStart !== undefined) {
    const sName = resolvedSurahNum ? getLocalizedSurahName(resolvedSurahNum, activeLang) : '';
    const rep = repeatInfo.repeatCount || 3;
    return {
      action: 'repeat_ayah_range',
      surahNumber: resolvedSurahNum,
      surahName: sName || undefined,
      reciterId: detectedReciter?.id,
      reciterName: localizedReciterName,
      repeatCount: rep,
      ayahStart: repeatInfo.ayahStart,
      ayahEnd: repeatInfo.ayahEnd ?? repeatInfo.ayahStart,
      repeatMode: repeatInfo.repeatMode,
      isClipRepeat: repeatInfo.isClipRepeat,
      isAyahRepeat: repeatInfo.isAyahRepeat,
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('repeat_ayah_range', activeLang, {
        surah: sName,
        reciter: localizedReciterName,
        repeatCount: rep,
        ayahStart: repeatInfo.ayahStart,
        ayahEnd: repeatInfo.ayahEnd ?? repeatInfo.ayahStart,
      }),
    };
  }

  // ل. إذا طُلب تكرار السورة أو المقطع/الآية الحالية بعدد محدد
  if (repeatInfo.hasRepeatIntent) {
    const sName = resolvedSurahNum ? getLocalizedSurahName(resolvedSurahNum, activeLang) : '';
    const rep = repeatInfo.repeatCount || 3;
    return {
      action: 'repeat_surah',
      surahNumber: resolvedSurahNum,
      surahName: sName || undefined,
      reciterId: detectedReciter?.id,
      reciterName: localizedReciterName,
      repeatCount: rep,
      repeatMode: repeatInfo.repeatMode,
      isClipRepeat: repeatInfo.isClipRepeat,
      isAyahRepeat: repeatInfo.isAyahRepeat,
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('repeat_surah', activeLang, {
        surah: sName,
        reciter: localizedReciterName,
        repeatCount: rep,
      }),
    };
  }

  if (resolvedSurahNum && resolvedSurahNum >= 1 && resolvedSurahNum <= 114) {
    const sName = getLocalizedSurahName(resolvedSurahNum, activeLang);
    return {
      action: 'play_surah',
      surahNumber: resolvedSurahNum,
      surahName: sName,
      reciterId: detectedReciter?.id,
      reciterName: localizedReciterName,
      originalText: rawInput,
      feedbackMessage: getLocalizedVoiceFeedback('play_surah', activeLang, {
        surah: sName,
        reciter: localizedReciterName,
      }),
    };
  }

  return {
    action: 'unknown',
    originalText: rawInput,
    feedbackMessage: getLocalizedVoiceFeedback('unknown_input', activeLang, { raw: rawInput }),
  };
}

// 6. صوت نغمة التنبيه الصوتي المهدئ (Web Audio Tone) لإعلام المكفوف ببدء الاستماع وانتهائه
export function playAuditoryChime(type: 'listen_start' | 'listen_stop' | 'success') {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === 'listen_start') {
      // نغمة صاعدة تشير إلى بدء الاستماع
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'success') {
      // نغمة نجاح ثلاثية
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else {
      // نغمة هابطة خفيفة
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(330, now + 0.15);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.18);
    }
  } catch {}
}

// 7. إدارة جلسة التعرف على الصوت (دعم مزدوج: Native Android SpeechRecognizer + Web Speech API)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeRecognition: any = null;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let activeNativeSpeechListeners: any[] = [];

function clearNativeSpeechListeners() {
  for (const l of activeNativeSpeechListeners) {
    try {
      if (typeof l?.remove === 'function') l.remove();
    } catch {}
  }
  activeNativeSpeechListeners = [];
}

export interface VoiceListenerOptions {
  onStart?: () => void;
  onInterimResult?: (transcript: string) => void;
  onFinalResult?: (result: VoiceCommandResult) => void;
  onError?: (error: string) => void;
  onEnd?: () => void;
  forceDialog?: boolean;
}

const VOICE_LISTENER_ERRORS: Record<SupportedLanguage, Record<string, string>> = {
  ar: {
    unrecognized: 'لم يتم تمييز السورة، يرجى إعادة المحاولة ونطق اسم السورة',
    listenErr: 'حدث خطأ أثناء الاستماع',
    ended: 'انتهى الاستماع، انقر على الميكروفون للتحدث مجدداً',
    startFail: 'تعذر بدء المساعد الصوتي',
    runFail: 'تعذر تشغيل المساعد الصوتي',
    unsupported: 'التعرف الصوتي غير مدعوم في هذا المتصفح',
    noSpeech: 'لم يتم سماع صوت، يرجى المحاولة ونطق اسم السورة',
    notAllowed: 'يرجى السماح بصلاحية الميكروفون لاستخدام المساعد الصوتي',
    micFail: 'تعذر تشغيل الميكروفون',
  },
  en: {
    unrecognized: 'Surah could not be recognized. Please try again and say the Surah name.',
    listenErr: 'An error occurred while listening.',
    ended: 'Listening ended. Tap the microphone to speak again.',
    startFail: 'Could not start the voice assistant.',
    runFail: 'Unable to run the voice assistant.',
    unsupported: 'Speech recognition is not supported in this browser.',
    noSpeech: 'No speech was detected. Please try again and mention a Surah name.',
    notAllowed: 'Please grant microphone permission to use the voice assistant.',
    micFail: 'Unable to start microphone.',
  },
  ur: {
    unrecognized: 'سورۃ کی شناخت نہیں ہو سکی، براہ کرم دوبارہ کوشش کریں اور سورۃ کا نام لیں۔',
    listenErr: 'سماعت کے دوران خرابی پیش آئی۔',
    ended: 'سماعت ختم ہو گئی، دوبارہ بولنے کے لیے مائیکروفون پر ٹیپ کریں۔',
    startFail: 'صوتی معاون شروع نہیں ہو سکا۔',
    runFail: 'صوتی معاون چلانے میں ناکامی ہوئی۔',
    unsupported: 'اس براؤزر میں صوتی شناخت کی سہولت دستیاب نہیں ہے۔',
    noSpeech: 'کوئی آواز سنائی نہیں دی، براہ کرم سورۃ کا نام بولیں۔',
    notAllowed: 'صوتی معاون استعمال کرنے کے لیے براہ کرم مائیکروفون کی اجازت دیں۔',
    micFail: 'مائیکروفون شروع کرنے میں ناکامی ہوئی۔',
  },
  tr: {
    unrecognized: 'Sure tanınamadı. Lütfen tekrar deneyip sure adını söyleyin.',
    listenErr: 'Dinleme sırasında bir hata oluştu.',
    ended: 'Dinleme sona erdi. Tekrar konuşmak için mikrofona dokunun.',
    startFail: 'Sesli asistan başlatılamadı.',
    runFail: 'Sesli asistan çalıştırılamadı.',
    unsupported: 'Bu tarayıcıda ses tanıma desteklenmiyor.',
    noSpeech: 'Ses algılanamadı. Lütfen bir sure adı söylemeyi deneyin.',
    notAllowed: 'Sesli asistanı kullanmak için lütfen mikrofon izni verin.',
    micFail: 'Mikrofon başlatılamadı.',
  },
  fr: {
    unrecognized: 'Sourate non reconnue. Veuillez réessayer en prononçant le nom de la sourate.',
    listenErr: 'Une erreur est survenue pendant l’écoute.',
    ended: 'Écoute terminée. Appuyez sur le micro pour parler à nouveau.',
    startFail: 'Impossible de démarrer l’assistant vocal.',
    runFail: 'Impossible d’exécuter l’assistant vocal.',
    unsupported: 'La reconnaissance vocale n’est pas prise en charge dans ce navigateur.',
    noSpeech: 'Aucune voix détectée. Veuillez réessayer en mentionnant une sourate.',
    notAllowed: 'Veuillez autoriser l’accès au microphone pour utiliser l’assistant vocal.',
    micFail: 'Impossible de démarrer le microphone.',
  },
};

export function startVoiceListening(options: VoiceListenerOptions): boolean {
  if (typeof window === 'undefined') return false;

  // إيقاف أي جلسة سابقة
  stopVoiceListening();

  const activeLang = getStoredLanguage();
  const errMsgs = VOICE_LISTENER_ERRORS[activeLang] || VOICE_LISTENER_ERRORS.ar;
  const speechLocale =
    activeLang === 'en'
      ? 'en-US'
      : activeLang === 'ur'
        ? 'ur-PK'
        : activeLang === 'tr'
          ? 'tr-TR'
          : activeLang === 'fr'
            ? 'fr-FR'
            : 'ar-SA';

  // 1. الأولوية المطلقة: محرك أندرويد الأصلي (Android Native SpeechRecognizer)
  // يحل مشكلة WebView نهائياً ويوفر وقتاً كافياً للتحدث دون انقطاع
  if (Capacitor.isNativePlatform()) {
    try {
      clearNativeSpeechListeners();

      const lStart = addNativeSpeechListener('onSpeechStart', () => {
        playAuditoryChime('listen_start');
        triggerHaptic('tap');
        options.onStart?.();
      });

      const lPartial = addNativeSpeechListener('onSpeechPartial', (data: { text?: string }) => {
        if (data?.text && options.onInterimResult) {
          options.onInterimResult(data.text);
        }
      });

      const lResult = addNativeSpeechListener('onSpeechResult', (data: { text?: string; matches?: string[] }) => {
        const candidates = [data?.text, ...(data?.matches || [])].filter(Boolean) as string[];
        if (candidates.length > 0) {
          playAuditoryChime('success');
          triggerHaptic('success');
          let bestResult: VoiceCommandResult | null = null;
          for (const cand of candidates) {
            const parsed = parseVoiceCommand(cand, activeLang);
            if (parsed.action !== 'unknown') {
              bestResult = parsed;
              break;
            }
          }
          if (!bestResult) {
            bestResult = parseVoiceCommand(candidates[0], activeLang);
          }
          options.onFinalResult?.(bestResult);
        } else {
          playAuditoryChime('listen_stop');
          options.onError?.(errMsgs.unrecognized);
        }
      });

      const lError = addNativeSpeechListener('onSpeechError', (data: { message?: string; error?: string }) => {
        playAuditoryChime('listen_stop');
        options.onError?.(data?.message || errMsgs.listenErr);
      });

      const lEnd = addNativeSpeechListener('onSpeechEnd', () => {
        options.onEnd?.();
      });

      activeNativeSpeechListeners = [lStart, lPartial, lResult, lError, lEnd];

      const starterPromise = options.forceDialog
        ? launchNativeVoiceDialog({ language: speechLocale })
        : startNativeSpeechRecognition({ language: speechLocale });

      starterPromise.then((started) => {
        if (!started) {
          options.onError?.(errMsgs.ended);
        }
      }).catch(() => {
        options.onError?.(errMsgs.startFail);
      });

      return true;
    } catch (e) {
      console.warn('Native speech listening failed:', e);
      options.onError?.(errMsgs.runFail);
      return false;
    }
  }

  // 2. البديل لبيئة المتصفح (Web Speech API)
  const SpeechRecognitionClass =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  if (!SpeechRecognitionClass) {
    options.onError?.(errMsgs.unsupported);
    speakAccessibility(errMsgs.unsupported, { force: true });
    return false;
  }

  try {
    const recognition = new SpeechRecognitionClass();
    recognition.lang = speechLocale;
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 5;

    recognition.onstart = () => {
      playAuditoryChime('listen_start');
      triggerHaptic('tap');
      options.onStart?.();
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }

      if (interim && options.onInterimResult) {
        options.onInterimResult(interim);
      }

      if (final) {
        playAuditoryChime('success');
        triggerHaptic('success');
        const parsed = parseVoiceCommand(final, activeLang);
        options.onFinalResult?.(parsed);
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      const err = event.error || 'error';
      let friendly = errMsgs.listenErr;
      if (err === 'no-speech') {
        friendly = errMsgs.noSpeech;
      } else if (err === 'not-allowed') {
        friendly = errMsgs.notAllowed;
      }
      playAuditoryChime('listen_stop');
      options.onError?.(friendly);
    };

    recognition.onend = () => {
      activeRecognition = null;
      options.onEnd?.();
    };

    activeRecognition = recognition;
    recognition.start();
    return true;
  } catch (e) {
    console.warn('Failed to start speech recognition:', e);
    options.onError?.(errMsgs.micFail);
    return false;
  }
}

export function stopVoiceListening() {
  if (Capacitor.isNativePlatform()) {
    stopNativeSpeechRecognition().catch(() => {});
    clearNativeSpeechListeners();
  }
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {}
    activeRecognition = null;
  }
}
