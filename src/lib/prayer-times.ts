// Prayer Times Calculation Engine for Noor-AlQuran
// محرك حساب مواقيت الصلاة الفلكي المدمج - يعمل بدقة تامة وبدون إنترنت
import type { SupportedLanguage } from '@/lib/i18n';
import { getLocalizedCityName, getLocalizedPrayerName } from '@/lib/localized-data';

export interface CityPreset {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  timezone?: number;
}

export const POPULAR_CITIES: CityPreset[] = [
  { id: 'makkah', name: 'مكة المكرمة', country: 'السعودية', lat: 21.4225, lng: 39.8262 },
  { id: 'madinah', name: 'المدينة المنورة', country: 'السعودية', lat: 24.4672, lng: 39.6111 },
  { id: 'riyadh', name: 'الرياض', country: 'السعودية', lat: 24.7136, lng: 46.6753 },
  { id: 'jeddah', name: 'جدة', country: 'السعودية', lat: 21.5433, lng: 39.1728 },
  { id: 'dammam', name: 'الدمام والخبر', country: 'السعودية', lat: 26.4207, lng: 50.0888 },
  { id: 'cairo', name: 'القاهرة', country: 'مصر', lat: 30.0444, lng: 31.2357 },
  { id: 'alex', name: 'الإسكندرية', country: 'مصر', lat: 31.2001, lng: 29.9187 },
  { id: 'jerusalem', name: 'القدس الشريف', country: 'فلسطين', lat: 31.7683, lng: 35.2137 },
  { id: 'dubai', name: 'دبي', country: 'الإمارات', lat: 25.2048, lng: 55.2708 },
  { id: 'abudhabi', name: 'أبوظبي', country: 'الإمارات', lat: 24.4539, lng: 54.3773 },
  { id: 'kuwait', name: 'الكويت', country: 'الكويت', lat: 29.3759, lng: 47.9774 },
  { id: 'doha', name: 'الدوحة', country: 'قطر', lat: 25.2854, lng: 51.531 },
  { id: 'manama', name: 'المنامة', country: 'البحرين', lat: 26.2285, lng: 50.586 },
  { id: 'muscat', name: 'مسقط', country: 'عُمان', lat: 23.588, lng: 58.3829 },
  { id: 'amman', name: 'عمّان', country: 'الأردن', lat: 31.9454, lng: 35.9284 },
  { id: 'beirut', name: 'بيروت', country: 'لبنان', lat: 33.8938, lng: 35.5018 },
  { id: 'damascus', name: 'دمشق', country: 'سوريا', lat: 33.5138, lng: 36.2765 },
  { id: 'baghdad', name: 'بغداد', country: 'العراق', lat: 33.3152, lng: 44.3661 },
  { id: 'sanaa', name: 'صنعاء', country: 'اليمن', lat: 15.3694, lng: 44.191 },
  { id: 'tripoli', name: 'طرابلس', country: 'ليبيا', lat: 32.8872, lng: 13.1913 },
  { id: 'tunis', name: 'تونس', country: 'تونس', lat: 36.8065, lng: 10.1815 },
  { id: 'algiers', name: 'الجزائر', country: 'الجزائر', lat: 36.7538, lng: 3.0588 },
  { id: 'rabat', name: 'الرباط', country: 'المغرب', lat: 34.0209, lng: -6.8416 },
  { id: 'khartoum', name: 'الخرطوم', country: 'السودان', lat: 15.5007, lng: 32.5599 },
  { id: 'istanbul', name: 'إسطنبول', country: 'تركيا', lat: 41.0082, lng: 28.9784 },
  { id: 'london', name: 'لندن', country: 'بريطانيا', lat: 51.5074, lng: -0.1278 },
  { id: 'paris', name: 'باريس', country: 'فرنسا', lat: 48.8566, lng: 2.3522 },
  { id: 'newyork', name: 'نيويورك', country: 'أمريكا', lat: 40.7128, lng: -74.006 },
];

export type CalculationMethod =
  | 'umm_al_qura'
  | 'egyptian'
  | 'morocco'
  | 'gulf'
  | 'kuwait'
  | 'qatar'
  | 'mwl'
  | 'karachi'
  | 'isna';

export interface MethodConfig {
  id: CalculationMethod;
  name: string;
  fajrAngle: number;
  ishaAngle?: number;
  ishaInterval?: number; // Minutes after Maghrib (e.g. 90 for Umm Al-Qura & Qatar)
}

export const CALCULATION_METHODS: Record<CalculationMethod, MethodConfig> = {
  umm_al_qura: {
    id: 'umm_al_qura',
    name: 'تقويم أم القرى (السعودية والخليج)',
    fajrAngle: 18.5,
    ishaInterval: 90,
  },
  egyptian: {
    id: 'egyptian',
    name: 'الهيئة المصرية العامة للمساحة (مصر والعالم العربي)',
    fajrAngle: 19.5,
    ishaAngle: 17.5,
  },
  morocco: {
    id: 'morocco',
    name: 'وزارة الأوقاف والشؤون الإسلامية (المغرب العربي)',
    fajrAngle: 19.0,
    ishaAngle: 17.0,
  },
  gulf: {
    id: 'gulf',
    name: 'دائرة الشؤون الإسلامية بدبي والإمارات',
    fajrAngle: 18.2,
    ishaAngle: 18.2,
  },
  kuwait: {
    id: 'kuwait',
    name: 'وزارة الأوقاف بدولة الكويت',
    fajrAngle: 18.0,
    ishaAngle: 17.5,
  },
  qatar: {
    id: 'qatar',
    name: 'وزارة الأوقاف والشؤون الإسلامية بقطر',
    fajrAngle: 18.0,
    ishaInterval: 90,
  },
  mwl: {
    id: 'mwl',
    name: 'رابطة العالم الإسلامي (أوروبا وأمريكا والعالم)',
    fajrAngle: 18.0,
    ishaAngle: 17.0,
  },
  karachi: {
    id: 'karachi',
    name: 'جامعة العلوم الإسلامية بكراتشي (شبه القارة)',
    fajrAngle: 18.0,
    ishaAngle: 18.0,
  },
  isna: {
    id: 'isna',
    name: 'الجمعية الإسلامية لأمريكا الشمالية (ISNA)',
    fajrAngle: 15.0,
    ishaAngle: 15.0,
  },
};

/**
 * Automatically determine the official calculation method based on location (like Salatuk app)
 */
export function getAutoCalculationMethod(country?: string, cityName?: string): CalculationMethod {
  if (!country && !cityName) return 'umm_al_qura';
  const str = `${country || ''} ${cityName || ''}`.toLowerCase();
  if (str.includes('مصر') || str.includes('egypt') || str.includes('cairo') || str.includes('alex')) return 'egyptian';
  if (str.includes('المغرب') || str.includes('morocco') || str.includes('rabat') || str.includes('algeria') || str.includes('tunis')) return 'morocco';
  if (str.includes('الكويت') || str.includes('kuwait')) return 'kuwait';
  if (str.includes('قطر') || str.includes('qatar') || str.includes('doha')) return 'qatar';
  if (str.includes('الإمارات') || str.includes('uae') || str.includes('dubai') || str.includes('abudhabi')) return 'gulf';
  if (str.includes('باكستان') || str.includes('pakistan') || str.includes('karachi') || str.includes('india') || str.includes('bangladesh')) return 'karachi';
  if (str.includes('أمريكا') || str.includes('usa') || str.includes('كندا') || str.includes('canada')) return 'isna';
  if (str.includes('السعودية') || str.includes('saudi') || str.includes('makkah') || str.includes('riyadh') || str.includes('dammam')) return 'umm_al_qura';
  return 'umm_al_qura';
}

export interface PrayerTimesResult {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  fajr12: string;
  sunrise12: string;
  dhuhr12: string;
  asr12: string;
  maghrib12: string;
  isha12: string;
  nextPrayer: {
    name: string;
    key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    time12: string;
    remainingHours?: number;
    remainingMinutes: number;
    remainingSeconds: number;
    remainingTotalSeconds?: number;
    remainingFormatted: string;
    isPastToday?: boolean;
  };
  hijriDate: string;
  gregorianDate: string;
  cityName: string;
  isGps: boolean;
  qiblaDirection: number;
  distanceToKaabaKm: number;
  latitude: number;
  longitude: number;
}

export interface UserPrayerSettings {
  useGps: boolean;
  cityId: string;
  customLat: number;
  customLng: number;
  customCityName: string;
  method: CalculationMethod;
  notificationEnabled: boolean;
  adhanEnabled: boolean;
  fajrTathweebEnabled?: boolean;
  enabledPrayers: {
    fajr: boolean;
    dhuhr: boolean;
    asr: boolean;
    maghrib: boolean;
    isha: boolean;
  };
}

const DEFAULT_PRAYER_SETTINGS: UserPrayerSettings = {
  useGps: true,
  cityId: 'makkah',
  customLat: 21.4225,
  customLng: 39.8262,
  customCityName: 'مكة المكرمة',
  method: 'umm_al_qura',
  notificationEnabled: true,
  adhanEnabled: true,
  fajrTathweebEnabled: true,
  enabledPrayers: {
    fajr: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
};

const STORAGE_KEY = 'noor_prayer_settings';

export function getPrayerSettings(): UserPrayerSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_PRAYER_SETTINGS;
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PRAYER_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {}

  return DEFAULT_PRAYER_SETTINGS;
}

export function savePrayerSettings(settings: Partial<UserPrayerSettings>): UserPrayerSettings {
  if (typeof window === 'undefined') return getPrayerSettings();
  try {
    const current = getPrayerSettings();
    const updated = { ...current, ...settings };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return getPrayerSettings();
  }
}

// ============================================================================
// Math & Astronomical Formulas
// ============================================================================
const degToRad = (d: number) => (d * Math.PI) / 180.0;
const radToDeg = (r: number) => (r * 180.0) / Math.PI;

function sinD(d: number) {
  return Math.sin(degToRad(d));
}
function cosD(d: number) {
  return Math.cos(degToRad(d));
}
function tanD(d: number) {
  return Math.tan(degToRad(d));
}
function arcsinD(x: number) {
  return radToDeg(Math.asin(x));
}
function arccosD(x: number) {
  return radToDeg(Math.acos(x));
}
function arctan2D(y: number, x: number) {
  return radToDeg(Math.atan2(y, x));
}
function fixAngle(a: number) {
  let b = a - 360.0 * Math.floor(a / 360.0);
  return b < 0 ? b + 360.0 : b;
}
function fixHour(h: number) {
  let a = h - 24.0 * Math.floor(h / 24.0);
  return a < 0 ? a + 24.0 : a;
}

// ============================================================================
// High-Precision Qibla Compass & Kaaba Spherical Trigonometry
// ============================================================================
export const KAABA_LATITUDE = 21.422487;
export const KAABA_LONGITUDE = 39.826206;

/**
 * Calculates high-precision Qibla direction (true bearing in degrees clockwise from True North: 0° - 360°)
 * using exact spherical trigonometry.
 */
export function calculateQiblaDirection(lat: number, lng: number): number {
  const phiK = degToRad(KAABA_LATITUDE);
  const lambdaK = degToRad(KAABA_LONGITUDE);
  const phi = degToRad(lat);
  const lambda = degToRad(lng);

  const deltaLambda = lambdaK - lambda;
  const y = Math.sin(deltaLambda) * Math.cos(phiK);
  const x = Math.cos(phi) * Math.sin(phiK) - Math.sin(phi) * Math.cos(phiK) * Math.cos(deltaLambda);

  let qibla = radToDeg(Math.atan2(y, x));
  qibla = (qibla + 360) % 360;
  return Math.round(qibla * 10) / 10;
}

/**
 * Calculates great-circle distance to the Kaaba in kilometers using the Haversine formula
 */
export function calculateDistanceToKaaba(lat: number, lng: number): number {
  const R = 6371; // Earth mean radius in km
  const dLat = degToRad(KAABA_LATITUDE - lat);
  const dLng = degToRad(KAABA_LONGITUDE - lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(degToRad(lat)) * Math.cos(degToRad(KAABA_LATITUDE)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Calculates approximate magnetic declination in degrees (positive = East)
 * based on World Magnetic Model (WMM) approximation for Middle East and worldwide coordinates.
 * In the Arab world, Magnetic North is ~3° to 5° East of True North.
 */
export function getMagneticDeclination(lat: number, lng: number): number {
  if (isNaN(lat) || isNaN(lng)) return 3.5;
  // Regional polynomial approximation calibrated to NOAA WMM:
  // Base anchor at Makkah (21.42° N, 39.83° E) = +3.3° East
  const dLat = lat - 21.42;
  const dLng = lng - 39.83;
  const declination = 3.3 + (dLat * 0.11) - (dLng * 0.08);
  return Math.max(-25, Math.min(25, Math.round(declination * 10) / 10));
}

/**
 * Returns localized compass cardinal direction (e.g. N, NE, E, SE, S, SW, W, NW)
 */
export function getCompassCardinalName(bearing: number, lang: SupportedLanguage = 'ar'): string {
  const normalized = (bearing % 360 + 360) % 360;
  const index = Math.round(normalized / 45) % 8;

  const names: Record<SupportedLanguage, string[]> = {
    ar: ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'],
    en: ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'],
    tr: ['Kuzey', 'Kuzeydoğu', 'Doğu', 'Güneydoğu', 'Güney', 'Güneybatı', 'Batı', 'Kuzeybatı'],
    ur: ['شمال', 'شمال مشرق', 'مشرق', 'جنوب مشرق', 'جنوب', 'جنوب مغرب', 'مغرب', 'شمال مغرب'],
    fr: ['Nord', 'Nord-Est', 'Est', 'Sud-Est', 'Sud', 'Sud-Ouest', 'Ouest', 'Nord-Ouest'],
  };

  const list = names[lang] || names.ar;
  return list[index];
}

// Convert Julian Day from Date
function getJulianDay(year: number, month: number, day: number): number {
  if (month <= 2) {
    year -= 1;
    month += 12;
  }
  const A = Math.floor(year / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
}

// Sun Position: returns { declination, equationOfTime }
function getSunPosition(jd: number) {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * sinD(g) + 0.02 * sinD(2 * g));

  const e = 23.439 - 0.00000036 * D;
  const d = arcsinD(sinD(e) * sinD(L));
  let RA = arctan2D(cosD(e) * sinD(L), cosD(L)) / 15.0;
  RA = fixHour(RA);

  const EqT = q / 15.0 - RA;
  return { declination: d, equationOfTime: EqT };
}

// Time diff helper for given sun altitude
function computeHourAngle(altitude: number, lat: number, dec: number): number | null {
  const val = (sinD(altitude) - sinD(lat) * sinD(dec)) / (cosD(lat) * cosD(dec));
  if (val > 1 || val < -1) return null; // Extreme latitude fallback
  return arccosD(val) / 15.0;
}

// Format fractional hours (e.g. 15.5) to "15:30" and "03:30 م"
function formatTime24(h: number): string {
  const fixed = fixHour(h);
  const hours = Math.floor(fixed);
  const minutes = Math.floor((fixed - hours) * 60 + 0.5);
  let adjHours = hours;
  let adjMinutes = minutes;
  if (adjMinutes >= 60) {
    adjMinutes = 0;
    adjHours = (adjHours + 1) % 24;
  }
  return `${String(adjHours).padStart(2, '0')}:${String(adjMinutes).padStart(2, '0')}`;
}

export function formatTime12(time24: string, lang: SupportedLanguage = 'ar'): string {
  const [hStr, mStr] = time24.split(':');
  const h24 = parseInt(hStr, 10);
  if (lang === 'tr' || lang === 'fr') {
    return `${String(h24).padStart(2, '0')}:${mStr}`;
  }
  const suffix =
    lang === 'en'
      ? (h24 >= 12 ? 'PM' : 'AM')
      : lang === 'ur'
        ? (h24 >= 12 ? 'شام' : 'صبح')
        : (h24 >= 12 ? 'م' : 'ص');
  let h = h24 % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${suffix}`;
}

/**
 * Formats 24h time to 12h without AM/PM suffix, e.g. "02:36" (Salatuk style)
 */
export function formatTime12Clean(time24: string): string {
  if (!time24 || !time24.includes(':')) return '00:00';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  h = h % 12;
  if (h === 0) h = 12;
  return `${String(h).padStart(2, '0')}:${mStr}`;
}

const LOCALE_MAP: Record<SupportedLanguage, { islamic: string; islamicFallback: string; gregorian: string }> = {
  ar: { islamic: 'ar-SA-u-ca-islamic-umalqura', islamicFallback: 'ar-SA-u-ca-islamic', gregorian: 'ar-SA' },
  en: { islamic: 'en-US-u-ca-islamic-umalqura', islamicFallback: 'en-US-u-ca-islamic', gregorian: 'en-US' },
  ur: { islamic: 'ur-PK-u-ca-islamic-umalqura', islamicFallback: 'ur-PK-u-ca-islamic', gregorian: 'ur-PK' },
  tr: { islamic: 'tr-TR-u-ca-islamic-umalqura', islamicFallback: 'tr-TR-u-ca-islamic', gregorian: 'tr-TR' },
  fr: { islamic: 'fr-FR-u-ca-islamic-umalqura', islamicFallback: 'fr-FR-u-ca-islamic', gregorian: 'fr-FR' },
};

export function getHijriDate(date?: Date, lang: SupportedLanguage = 'ar'): string {
  const loc = LOCALE_MAP[lang] || LOCALE_MAP.ar;
  try {
    const d = date || new Date();
    const str = new Intl.DateTimeFormat(loc.islamic, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
    return str.replace(/\s*(هـ?|AH|H)\s*$/i, '').trim();
  } catch {
    try {
      const d = date || new Date();
      const str = new Intl.DateTimeFormat(loc.islamicFallback, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(d);
      return str.replace(/\s*(هـ?|AH|H)\s*$/i, '').trim();
    } catch {
      return '';
    }
  }
}

export function getGregorianDate(date?: Date, lang: SupportedLanguage = 'ar'): string {
  const loc = LOCALE_MAP[lang] || LOCALE_MAP.ar;
  try {
    const d = date || new Date();
    return new Intl.DateTimeFormat(loc.gregorian, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(d);
  } catch {
    const d = date || new Date();
    return d.toLocaleDateString(loc.gregorian);
  }
}

// Calculate All Prayer Times for given coords and date (Salatuk calculation precision)
export function calculatePrayerTimes(
  lat: number,
  lng: number,
  date?: Date,
  method: CalculationMethod = 'umm_al_qura'
): {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
} {
  const targetDate = date || new Date();
  const timezone = -targetDate.getTimezoneOffset() / 60.0;
  const jd = getJulianDay(targetDate.getFullYear(), targetDate.getMonth() + 1, targetDate.getDate());
  const { declination, equationOfTime } = getSunPosition(jd);

  // Astronomical solar noon (zenith)
  const solarNoon = fixHour(12 + timezone - lng / 15.0 - equationOfTime);

  // Dhuhr (solar noon + 1.2 minutes safety margin past zenith as standard in Salatuk / PrayTimes)
  const dhuhrTime = solarNoon + 1.2 / 60.0;

  // Sunrise & Sunset (altitude = -0.833° accounting for sun radius and atmospheric refraction)
  const sunAngle = -0.833;
  const sunHA = computeHourAngle(sunAngle, lat, declination) || 6.0;
  const sunriseTime = solarNoon - sunHA;
  const sunsetTime = solarNoon + sunHA;

  // Maghrib (sunset + 1.0 minute safety margin for complete disc disappearance)
  const maghribTime = sunsetTime + 1.0 / 60.0;

  // Fajr
  const methodConfig = CALCULATION_METHODS[method] || CALCULATION_METHODS.umm_al_qura;
  const fajrHA = computeHourAngle(-methodConfig.fajrAngle, lat, declination) || 6.2;
  const fajrTime = solarNoon - fajrHA;

  // Asr (Shafi'i/Standard: shadow ratio = 1, altitude is above horizon)
  const asrAltitude = arccotD(1 + tanD(Math.abs(lat - declination)));
  const asrHA = computeHourAngle(asrAltitude, lat, declination) || 3.1;
  const asrTime = solarNoon + asrHA;

  // Isha
  let ishaTime: number;
  if (methodConfig.ishaInterval) {
    const isRamadan = getHijriDate(targetDate, 'ar').includes('رمضان');
    const intervalMinutes = (method === 'umm_al_qura' && isRamadan) ? 120 : methodConfig.ishaInterval;
    ishaTime = maghribTime + intervalMinutes / 60.0;
  } else if (methodConfig.ishaAngle) {
    const ishaHA = computeHourAngle(-methodConfig.ishaAngle, lat, declination) || 6.0;
    ishaTime = solarNoon + ishaHA;
  } else {
    ishaTime = maghribTime + 1.5;
  }

  return {
    fajr: formatTime24(fajrTime),
    sunrise: formatTime24(sunriseTime),
    dhuhr: formatTime24(dhuhrTime),
    asr: formatTime24(asrTime),
    maghrib: formatTime24(maghribTime),
    isha: formatTime24(ishaTime),
  };
}

function arccotD(x: number) {
  return radToDeg(Math.atan(1 / x));
}

// Compute Complete Detailed State with Next Prayer & Countdown
export function getFullPrayerTimes(
  settings: UserPrayerSettings,
  now?: Date,
  lang: SupportedLanguage = 'ar'
): PrayerTimesResult {
  const currentDate = now || new Date();
  const times = calculatePrayerTimes(settings.customLat, settings.customLng, currentDate, settings.method);

  const prayersList: Array<{
    key: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    name: string;
    time24: string;
  }> = [
    { key: 'fajr', name: getLocalizedPrayerName('fajr', lang), time24: times.fajr },
    { key: 'sunrise', name: getLocalizedPrayerName('sunrise', lang), time24: times.sunrise },
    { key: 'dhuhr', name: getLocalizedPrayerName('dhuhr', lang), time24: times.dhuhr },
    { key: 'asr', name: getLocalizedPrayerName('asr', lang), time24: times.asr },
    { key: 'maghrib', name: getLocalizedPrayerName('maghrib', lang), time24: times.maghrib },
    { key: 'isha', name: getLocalizedPrayerName('isha', lang), time24: times.isha },
  ];

  const nowMinutes = currentDate.getHours() * 60 + currentDate.getMinutes();
  const nowSeconds = currentDate.getSeconds();
  const nowTotalSec = nowMinutes * 60 + nowSeconds;

  let nextP = prayersList.find((p) => {
    const [h, m] = p.time24.split(':').map((v) => parseInt(v, 10));
    const pTotalSec = (h * 60 + m) * 60;
    return pTotalSec > nowTotalSec;
  });

  let remainingSec = 0;
  if (nextP) {
    const [h, m] = nextP.time24.split(':').map((v) => parseInt(v, 10));
    const pTotalSec = (h * 60 + m) * 60;
    remainingSec = pTotalSec - nowTotalSec;
  } else {
    // Tomorrow's Fajr
    nextP = prayersList[0];
    const [h, m] = nextP.time24.split(':').map((v) => parseInt(v, 10));
    const pTotalSec = (h * 60 + m) * 60;
    remainingSec = 24 * 3600 - nowTotalSec + pTotalSec;
  }

  const remHours = Math.floor(remainingSec / 3600);
  const remMinutes = Math.floor((remainingSec % 3600) / 60);
  const remSec = remainingSec % 60;

  const dueNowLabel =
    lang === 'en'
      ? 'Due Now'
      : lang === 'ur'
        ? 'ابھی وقت ہے'
        : lang === 'tr'
          ? 'Vakit Girdi'
          : lang === 'fr'
            ? "C'est l'heure"
            : 'حان الآن';

  const formattedRem =
    remainingSec <= 0
      ? dueNowLabel
      : lang === 'en'
        ? `${remHours}h : ${remMinutes}m : ${remSec}s`
        : lang === 'ur'
          ? `${remHours} گھ : ${remMinutes} م : ${remSec} س`
          : lang === 'tr'
            ? `${remHours} sa : ${remMinutes} dk : ${remSec} sn`
            : lang === 'fr'
              ? `${remHours}h : ${remMinutes}min : ${remSec}s`
              : `${remHours} س : ${remMinutes} د : ${remSec} ث`;

  const resolvedCity = !settings.useGps && settings.cityId
    ? getLocalizedCityName(settings.cityId, lang)
    : getLocalizedCityName(settings.customCityName || settings.cityId || 'makkah', lang);

  return {
    ...times,
    fajr12: formatTime12(times.fajr, lang),
    sunrise12: formatTime12(times.sunrise, lang),
    dhuhr12: formatTime12(times.dhuhr, lang),
    asr12: formatTime12(times.asr, lang),
    maghrib12: formatTime12(times.maghrib, lang),
    isha12: formatTime12(times.isha, lang),
    nextPrayer: {
      key: nextP.key,
      name: nextP.name,
      time12: formatTime12(nextP.time24, lang),
      remainingHours: remHours,
      remainingMinutes: remMinutes,
      remainingSeconds: remSec,
      remainingTotalSeconds: remainingSec,
      remainingFormatted: formattedRem,
    },
    hijriDate: getHijriDate(currentDate, lang),
    gregorianDate: getGregorianDate(currentDate, lang),
    cityName: resolvedCity,
    isGps: settings.useGps,
    qiblaDirection: calculateQiblaDirection(settings.customLat, settings.customLng),
    distanceToKaabaKm: calculateDistanceToKaaba(settings.customLat, settings.customLng),
    latitude: settings.customLat,
    longitude: settings.customLng,
  };
}
