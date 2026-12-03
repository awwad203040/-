'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  PrayerTimesResult,
  UserPrayerSettings,
  getPrayerSettings,
  savePrayerSettings,
  getFullPrayerTimes,
  POPULAR_CITIES,
  CalculationMethod,
  getAutoCalculationMethod,
  formatTime12Clean,
} from '@/lib/prayer-times';
import { getStoredLanguage, type SupportedLanguage } from '@/lib/i18n';
import { getLocalizedCityName, getLocalizedPrayerName } from '@/lib/localized-data';
import { triggerHaptic, speakAccessibility, announceToScreenReader } from '@/lib/accessibility';
import {
  scheduleNativeAdhanAlarms,
  cancelNativeAdhanAlarms,
  playTestAdhanSound,
  stopAdhanSound,
  getNativeDeviceLocation,
  updateNativePrayerNotification,
} from '@/lib/adhan-native-bridge';

function getSalatukActivePrayer(
  prayers: Array<{ key: string; name: string; time: string; time12Clean: string }>,
  now: Date,
  lang: SupportedLanguage = 'ar'
) {
  const currentTotalSec = (now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds();

  const prayerSecs = prayers.map((p) => {
    const [h, m] = p.time.split(':').map((v) => parseInt(v, 10));
    return { ...p, totalSec: (h * 60 + m) * 60 };
  });

  let activeIdx = prayerSecs.length - 1; // Default to Isha if before Fajr
  let elapsedSec = currentTotalSec + (24 * 3600 - prayerSecs[activeIdx].totalSec);

  for (let i = prayerSecs.length - 1; i >= 0; i--) {
    if (currentTotalSec >= prayerSecs[i].totalSec) {
      activeIdx = i;
      elapsedSec = currentTotalSec - prayerSecs[i].totalSec;
      break;
    }
  }

  const active = prayerSecs[activeIdx];
  const nextIdx = (activeIdx + 1) % prayerSecs.length;
  const next = prayerSecs[nextIdx];

  const remainingSec = (next.totalSec >= currentTotalSec)
    ? (next.totalSec - currentTotalSec)
    : (next.totalSec + 24 * 3600 - currentTotalSec);

  let displayPrayerName: string;
  let displayPrayerTime12: string;
  let timerText: string;
  let subText: string;

  const nextPrefix =
    lang === 'en' ? 'Next Prayer:' : lang === 'ur' ? 'اگلی نماز:' : lang === 'tr' ? 'Sonraki Vakit:' : lang === 'fr' ? 'Prochaine prière :' : 'الصلاة القادمة:';
  const prevPrefix =
    lang === 'en' ? 'Previous Prayer:' : lang === 'ur' ? 'پچھلی نماز:' : lang === 'tr' ? 'Önceki Vakit:' : lang === 'fr' ? 'Prière précédente :' : 'الصلاة السابقة:';

  // For the first 1 hour after Adhan (elapsedSec < 3600):
  // Show elapsed time since Adhan with '+' in red
  // After 1 hour (elapsedSec >= 3600):
  // Switch to remaining time until next prayer with '-' in red
  if (elapsedSec < 3600) {
    displayPrayerName = active.name;
    displayPrayerTime12 = active.time12Clean;
    const m = Math.floor(elapsedSec / 60);
    const s = elapsedSec % 60;
    timerText = `+ ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    subText = `${nextPrefix} ${next.name} . ${next.time12Clean}`;
  } else {
    displayPrayerName = next.name;
    displayPrayerTime12 = next.time12Clean;
    if (remainingSec >= 3600) {
      const h = Math.floor(remainingSec / 3600);
      const m = Math.floor((remainingSec % 3600) / 60);
      timerText = `- ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    } else {
      const m = Math.floor(remainingSec / 60);
      const s = remainingSec % 60;
      timerText = `- ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }
    subText = `${prevPrefix} ${active.name} . ${active.time12Clean}`;
  }

  return {
    prayerName: displayPrayerName,
    prayerTime12: displayPrayerTime12,
    timerText,
    nextPrayerName: next.name,
    nextPrayerTime12: next.time12Clean,
    subText,
  };
}

const DEFAULT_PRAYER_RESULT: PrayerTimesResult = {
  fajr: '04:55',
  sunrise: '06:15',
  dhuhr: '12:05',
  asr: '15:25',
  maghrib: '17:55',
  isha: '19:25',
  fajr12: '4:55 ص',
  sunrise12: '6:15 ص',
  dhuhr12: '12:05 م',
  asr12: '3:25 م',
  maghrib12: '5:55 م',
  isha12: '7:25 م',
  nextPrayer: {
    key: 'fajr',
    name: 'الفجر',
    time12: '4:55 ص',
    remainingHours: 0,
    remainingMinutes: 0,
    remainingSeconds: 0,
    remainingTotalSeconds: 0,
    remainingFormatted: '0 س : 0 د : 0 ث',
  },
  hijriDate: '',
  gregorianDate: '',
  cityName: 'مكة المكرمة',
  isGps: true,
  qiblaDirection: 0,
  distanceToKaabaKm: 0,
  latitude: 21.4225,
  longitude: 39.8262,
};

// Fallback IP Geolocation to ensure 100% automatic city detection even if GPS is off
async function fetchIpLocation(): Promise<{ lat: number; lng: number; cityName: string } | null> {
  const endpoints = [
    'https://ipapi.co/json/',
    'https://freeipapi.com/api/json',
    'https://ipwhois.app/json/'
  ];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (res.ok) {
        const data = await res.json();
        const lat = parseFloat(data.latitude ?? data.lat);
        const lng = parseFloat(data.longitude ?? data.lon ?? data.lng);
        const city = data.city || data.region_name || data.country_name || '';
        if (!isNaN(lat) && !isNaN(lng)) {
          return { lat, lng, cityName: city };
        }
      }
    } catch {}
  }
  return null;
}

function matchLocationToCity(lat: number, lng: number, nativeCityName?: string): string {
  let closest = POPULAR_CITIES[0];
  let minDistance = Infinity;
  for (const city of POPULAR_CITIES) {
    const d = Math.hypot(city.lat - lat, city.lng - lng);
    if (d < minDistance) {
      minDistance = d;
      closest = city;
    }
  }

  // If within ~70 km of a major preset city, use the clean Arabic name
  if (minDistance < 0.7) {
    return closest.name;
  }

  if (nativeCityName && nativeCityName.trim().length > 1) {
    return nativeCityName.trim();
  }

  return `${closest.name} (موقعي)`;
}

const STATIC_PRERENDER_DATE = new Date('2026-01-01T12:00:00Z');

export function usePrayerTimes() {
  const [settings, setSettings] = useState<UserPrayerSettings>(getPrayerSettings);
  const [lang, setLang] = useState<SupportedLanguage>(getStoredLanguage);
  const [prayerData, setPrayerData] = useState<PrayerTimesResult>(() =>
    getFullPrayerTimes(getPrayerSettings(), STATIC_PRERENDER_DATE, getStoredLanguage())
  );
  const [isGpsLoading, setIsGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isTestAdhanPlaying, setIsTestAdhanPlaying] = useState(false);
  const lastAdhanTriggerRef = useRef<string>('');
  const lastOngoingUpdateRef = useRef<number>(0);

  // Sync hook language with user's active language setting
  useEffect(() => {
    setLang(getStoredLanguage());
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ lang?: SupportedLanguage }>;
      if (custom.detail?.lang) {
        setLang(custom.detail.lang);
      } else {
        setLang(getStoredLanguage());
      }
      lastOngoingUpdateRef.current = 0;
    };
    window.addEventListener('noor-language-changed', handler);
    return () => window.removeEventListener('noor-language-changed', handler);
  }, []);

  // Synchronize scheduled native alarms whenever prayer times or settings change
  useEffect(() => {
    if (typeof window !== 'undefined' && prayerData.fajr && prayerData.dhuhr) {
      scheduleNativeAdhanAlarms({
        fajr: prayerData.fajr,
        dhuhr: prayerData.dhuhr,
        asr: prayerData.asr,
        maghrib: prayerData.maghrib,
        isha: prayerData.isha,
        cityName: prayerData.cityName,
        masterEnabled: settings.adhanEnabled,
        enabledPrayers: settings.enabledPrayers,
        fajrTathweebEnabled: settings.fajrTathweebEnabled !== false,
        hijriDate: prayerData.hijriDate,
        fajr12: formatTime12Clean(prayerData.fajr),
        dhuhr12: formatTime12Clean(prayerData.dhuhr),
        asr12: formatTime12Clean(prayerData.asr),
        maghrib12: formatTime12Clean(prayerData.maghrib),
        isha12: formatTime12Clean(prayerData.isha),
      });
    }
  }, [
    prayerData.fajr,
    prayerData.dhuhr,
    prayerData.asr,
    prayerData.maghrib,
    prayerData.isha,
    prayerData.cityName,
    prayerData.hijriDate,
    settings.adhanEnabled,
    settings.enabledPrayers,
    settings.fajrTathweebEnabled,
  ]);

  // Update prayer times every second for live countdown & check for prayer arrival on Web / PWA
  useEffect(() => {
    const update = () => {
      const now = new Date();
      const updatedData = getFullPrayerTimes(settings, now, lang);
      setPrayerData(updatedData);

      // On Native Android: Keep Salatuk-style ongoing prayer notification card updated in notification bar
      if (Capacitor.isNativePlatform() && settings.notificationEnabled) {
        const nowMs = Date.now();
        if (nowMs - lastOngoingUpdateRef.current >= 30000) {
          lastOngoingUpdateRef.current = nowMs;

          const prayersForSalatuk = [
            { key: 'fajr', name: getLocalizedPrayerName('fajr', lang), time: updatedData.fajr, time12Clean: formatTime12Clean(updatedData.fajr) },
            { key: 'dhuhr', name: getLocalizedPrayerName('dhuhr', lang), time: updatedData.dhuhr, time12Clean: formatTime12Clean(updatedData.dhuhr) },
            { key: 'asr', name: getLocalizedPrayerName('asr', lang), time: updatedData.asr, time12Clean: formatTime12Clean(updatedData.asr) },
            { key: 'maghrib', name: getLocalizedPrayerName('maghrib', lang), time: updatedData.maghrib, time12Clean: formatTime12Clean(updatedData.maghrib) },
            { key: 'isha', name: getLocalizedPrayerName('isha', lang), time: updatedData.isha, time12Clean: formatTime12Clean(updatedData.isha) },
          ];

          const salatukInfo = getSalatukActivePrayer(prayersForSalatuk, now, lang);

          updateNativePrayerNotification({
            prayerName: salatukInfo.prayerName,
            prayerTime12: salatukInfo.prayerTime12,
            cityName: updatedData.cityName,
            hijriDate: updatedData.hijriDate,
            timerText: salatukInfo.timerText,
            nextPrayerName: salatukInfo.nextPrayerName,
            nextPrayerTime12: salatukInfo.nextPrayerTime12,
            subText: salatukInfo.subText,
            isAdhanAlert: false,
          }).catch(() => {});
        }
      }

      // On Web / PWA: Check if current minute matches any enabled prayer to sound the Adhan
      if (!Capacitor.isNativePlatform() && settings.adhanEnabled) {
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const currentHHMM = `${hours}:${minutes}`;
        const todayKey = now.toISOString().slice(0, 10);

        const prayers: Array<{
          key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
          name: string;
          time: string;
          time12: string;
        }> = [
          { key: 'fajr', name: getLocalizedPrayerName('fajr', lang), time: updatedData.fajr, time12: updatedData.fajr12 },
          { key: 'dhuhr', name: getLocalizedPrayerName('dhuhr', lang), time: updatedData.dhuhr, time12: updatedData.dhuhr12 },
          { key: 'asr', name: getLocalizedPrayerName('asr', lang), time: updatedData.asr, time12: updatedData.asr12 },
          { key: 'maghrib', name: getLocalizedPrayerName('maghrib', lang), time: updatedData.maghrib, time12: updatedData.maghrib12 },
          { key: 'isha', name: getLocalizedPrayerName('isha', lang), time: updatedData.isha, time12: updatedData.isha12 },
        ];

        for (const prayer of prayers) {
          if (settings.enabledPrayers[prayer.key] && currentHHMM === prayer.time) {
            const triggerKey = `${todayKey}_${prayer.key}`;
            if (lastAdhanTriggerRef.current !== triggerKey) {
              lastAdhanTriggerRef.current = triggerKey;

              // Play Adhan Audio (Sheikh Mohamed Jazi Azan)
              playTestAdhanSound().catch(() => {});

              // Show Web / Service Worker Notification if permitted (matching Salatuk format)
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                const webTitle = `${updatedData.cityName} | ${updatedData.hijriDate}`;
                const adhanDueText =
                  lang === 'en'
                    ? 'Time for Adhan (Recited by Sheikh Mohamed Jazi)'
                    : lang === 'ur'
                      ? 'اذان کا وقت ہو گیا ہے (بآوازِ شیخ محمد جازی)'
                      : lang === 'tr'
                        ? 'Ezan vakti geldi (Şeyh Muhammed Cazi)'
                        : lang === 'fr'
                          ? "C'est l'heure de l'Adhan (Récité par Cheikh Mohamed Jazi)"
                          : 'حان موعد الأذان بصوت الشيخ محمد جازي';
                const webBody = `${prayer.name} . ${formatTime12Clean(prayer.time)} • ${adhanDueText}`;

                if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
                  navigator.serviceWorker.ready
                    .then((reg) => {
                      reg.showNotification(webTitle, {
                        body: webBody,
                        icon: '/icon-192.png',
                        badge: '/icon-192.png',
                        vibrate: [300, 150, 300, 150, 600],
                        tag: `noor-adhan-${prayer.key}`,
                        renotify: true,
                        data: { url: '/' },
                      } as unknown as NotificationOptions);
                    })
                    .catch(() => {});
                } else {
                  try {
                    new Notification(webTitle, {
                      body: webBody,
                      icon: '/icon-192.png',
                    });
                  } catch {}
                }
              }

              const adhanSrText =
                lang === 'en'
                  ? `It is now time for ${prayer.name} Adhan`
                  : lang === 'ur'
                    ? `اب ${prayer.name} کی اذان کا وقت ہو گیا ہے`
                    : lang === 'tr'
                      ? `${prayer.name} ezan vakti geldi`
                      : lang === 'fr'
                        ? `C'est maintenant l'heure de l'Adhan de ${prayer.name}`
                        : `حان الآن موعد أذان صلاة ${prayer.name}`;
              announceToScreenReader(adhanSrText);
            }
            break;
          }
        }

        // Web / PWA: Check 15 minutes before Fajr for Tathweeb alert (Sheikh Muhammad Jazy)
        if (settings.fajrTathweebEnabled !== false && updatedData.fajr && updatedData.fajr.includes(':')) {
          const [fH, fM] = updatedData.fajr.split(':').map((v) => parseInt(v, 10));
          let tathweebMin = fH * 60 + fM - 15;
          if (tathweebMin < 0) tathweebMin += 24 * 60;
          const tH = String(Math.floor(tathweebMin / 60)).padStart(2, '0');
          const tM = String(tathweebMin % 60).padStart(2, '0');
          const tathweebTimeStr = `${tH}:${tM}`;

          if (currentHHMM === tathweebTimeStr) {
            const triggerKey = `${todayKey}_fajr_tathweeb`;
            if (lastAdhanTriggerRef.current !== triggerKey) {
              lastAdhanTriggerRef.current = triggerKey;

              try {
                const audio = new Audio('/audio/fajr_tathweeb.mp3');
                audio.volume = 1.0;
                audio.play().catch(() => {});
              } catch {}

              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                const notifTitle = `أنيس المحراب 🌙 • تنبيه صلاة الفجر`;
                const notifBody = `الصلاة خير من النوم • متبقي 15 دقيقة على أذان الفجر (بصوت الشيخ محمد الجازي)`;
                try {
                  new Notification(notifTitle, {
                    body: notifBody,
                    icon: '/icon-192.png',
                  });
                } catch {}
              }

              announceToScreenReader('الصلاة خير من النوم، متبقي 15 دقيقة على أذان الفجر');
            }
          }
        }
      }
    };

    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [settings, lang]);

  // Unified Intelligent & Automatic Location Resolver
  const requestGpsLocation = useCallback(async (isInteractive = true) => {
    const activeLang = getStoredLanguage();
    if (isInteractive) {
      setIsGpsLoading(true);
      setGpsError(null);
      triggerHaptic('tap');
      const gpsDetectingMsg =
        activeLang === 'en'
          ? 'Detecting your geographic location for accurate prayer times'
          : activeLang === 'ur'
            ? 'نماز کے درست اوقات کے لیے آپ کا مقام معلوم کیا جا رہا ہے'
            : activeLang === 'tr'
              ? 'Doğru namaz vakitleri için konumunuz belirleniyor'
              : activeLang === 'fr'
                ? 'Détection de votre position géographique pour des horaires précis'
                : 'جاري تحديد موقعك الجغرافي لحساب مواقيت الصلاة بدقة';
      speakAccessibility(gpsDetectingMsg);
    }

    const applyLocation = (lat: number, lng: number, rawCityName?: string, isAutoIp = false) => {
      const resolvedName = matchLocationToCity(lat, lng, rawCityName);
      const displayLabel = isAutoIp ? `${resolvedName} (تحديد تلقائي)` : resolvedName;
      const autoMethod = getAutoCalculationMethod(undefined, resolvedName);

      const updated = savePrayerSettings({
        useGps: true,
        customLat: lat,
        customLng: lng,
        customCityName: displayLabel,
        method: autoMethod,
      });

      setSettings(updated);
      setIsGpsLoading(false);
      setGpsError(null);

      if (isInteractive) {
        triggerHaptic('success');
        const locLocalized = getLocalizedCityName(resolvedName, getStoredLanguage());
        const locDoneMsg =
          activeLang === 'en'
            ? `Location detected: ${locLocalized}`
            : activeLang === 'ur'
              ? `آپ کا مقام متعین ہو گیا: ${locLocalized}`
              : activeLang === 'tr'
                ? `Konumunuz belirlendi: ${locLocalized}`
                : activeLang === 'fr'
                  ? `Position détectée : ${locLocalized}`
                  : `تم تحديد موقعك: ${locLocalized}`;
        speakAccessibility(locDoneMsg);
        announceToScreenReader(locDoneMsg);
      }
    };

    // 1. Try Native Android Location Manager (High Accuracy & Instant Cached GPS)
    try {
      const nativeLoc = await getNativeDeviceLocation();
      if (nativeLoc.success && typeof nativeLoc.latitude === 'number' && typeof nativeLoc.longitude === 'number') {
        applyLocation(nativeLoc.latitude, nativeLoc.longitude, nativeLoc.cityName, false);
        return;
      }
    } catch {}

    // 2. Try HTML5 Geolocation API (Browser / WebView)
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 6000,
            enableHighAccuracy: true,
          });
        });

        applyLocation(pos.coords.latitude, pos.coords.longitude, undefined, false);
        return;
      } catch (geoErr) {
        // Continue to IP fallback
      }
    }

    // 3. Fallback: Automatic Network IP Geolocation (Zero-touch fallback)
    try {
      const ipLoc = await fetchIpLocation();
      if (ipLoc) {
        applyLocation(ipLoc.lat, ipLoc.lng, ipLoc.cityName, true);
        return;
      }
    } catch {}

    // 4. If all fail (e.g. airplane mode / completely offline)
    setIsGpsLoading(false);
    if (isInteractive) {
      const fallbackCity = getLocalizedCityName(settings.customCityName || 'makkah', activeLang);
      const offlineMsg =
        activeLang === 'en'
          ? `Using saved times for ${fallbackCity} (no network)`
          : activeLang === 'ur'
            ? `انٹرنیٹ دستیاب نہ ہونے کی وجہ سے ${fallbackCity} کا وقت استعمال کیا جا رہا ہے`
            : activeLang === 'tr'
              ? `Ağ bağlantısı olmadığı için ${fallbackCity} vakitleri kullanılıyor`
              : activeLang === 'fr'
                ? `Utilisation des horaires enregistrés pour ${fallbackCity} (hors ligne)`
                : `تم الاعتماد على توقيت ${fallbackCity} لعدم توفر شبكة`;
      setGpsError(offlineMsg);
      triggerHaptic('alert');
      setTimeout(() => setGpsError(null), 5000);
    }
  }, [settings.customCityName]);

  // Select City Manually
  const selectCity = useCallback((cityId: string) => {
    const city = POPULAR_CITIES.find((c) => c.id === cityId);
    if (!city) return;

    const updated = savePrayerSettings({
      useGps: false,
      cityId: city.id,
      customLat: city.lat,
      customLng: city.lng,
      customCityName: city.name,
    });

    setSettings(updated);
    setGpsError(null);
    triggerHaptic('tap');
    const activeLang = getStoredLanguage();
    const localizedName = getLocalizedCityName(city.id, activeLang);
    const selectedMsg =
      activeLang === 'en'
        ? `Selected city: ${localizedName}`
        : activeLang === 'ur'
          ? `منتخب کردہ شہر: ${localizedName}`
          : activeLang === 'tr'
            ? `Seçilen şehir: ${localizedName}`
            : activeLang === 'fr'
              ? `Ville sélectionnée : ${localizedName}`
              : `تم اختيار مدينة ${localizedName}`;
    speakAccessibility(selectedMsg);
    announceToScreenReader(selectedMsg);
  }, []);

  // Update Calculation Method
  const setMethod = useCallback((method: CalculationMethod) => {
    const updated = savePrayerSettings({ method });
    setSettings(updated);
    triggerHaptic('tap');
  }, []);

  // Toggle Notifications
  const toggleNotification = useCallback(() => {
    const newVal = !settings.notificationEnabled;
    const updated = savePrayerSettings({ notificationEnabled: newVal });
    setSettings(updated);
    triggerHaptic('tap');
    if (newVal && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  }, [settings.notificationEnabled]);

  // Master Adhan Switch
  const toggleMasterAdhan = useCallback(() => {
    const newVal = !settings.adhanEnabled;
    const updated = savePrayerSettings({ adhanEnabled: newVal });
    setSettings(updated);
    triggerHaptic('tap');

    if (newVal && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    if (!newVal) {
      cancelNativeAdhanAlarms();
      stopAdhanSound();
    }
  }, [settings.adhanEnabled]);

  // Toggle specific prayer adhan
  const togglePrayerAdhan = useCallback((prayerKey: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => {
    const newPrayers = {
      ...settings.enabledPrayers,
      [prayerKey]: !settings.enabledPrayers[prayerKey],
    };
    const updated = savePrayerSettings({ enabledPrayers: newPrayers });
    setSettings(updated);
    triggerHaptic('tap');
  }, [settings.enabledPrayers]);

  // Toggle 15-Minute Pre-Fajr Alert (الصلاة خير من النوم)
  const toggleFajrTathweeb = useCallback(() => {
    const currentVal = settings.fajrTathweebEnabled !== false;
    const newVal = !currentVal;
    const updated = savePrayerSettings({ fajrTathweebEnabled: newVal });
    setSettings(updated);
    triggerHaptic('tap');
  }, [settings.fajrTathweebEnabled]);

  // Test Adhan Sound
  const testAdhan = useCallback(async () => {
    setIsTestAdhanPlaying(true);
    triggerHaptic('tap');
    await playTestAdhanSound(() => {
      setIsTestAdhanPlaying(false);
    });
  }, []);

  // Stop Adhan Sound
  const stopTestAdhan = useCallback(async () => {
    setIsTestAdhanPlaying(false);
    triggerHaptic('tap');
    await stopAdhanSound();
  }, []);

  // Automatic Background Location Determination on Launch
  const initialGpsDone = useRef(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && !initialGpsDone.current) {
      initialGpsDone.current = true;
      // Automatically detect and update user location silently in the background ONLY if user enabled GPS
      if (settings.useGps) {
        requestGpsLocation(false);
      }
    }
  }, [requestGpsLocation, settings.useGps]);

  return {
    prayerData,
    settings,
    isGpsLoading,
    gpsError,
    isTestAdhanPlaying,
    requestGpsLocation: () => requestGpsLocation(true),
    selectCity,
    setMethod,
    toggleNotification,
    toggleMasterAdhan,
    togglePrayerAdhan,
    toggleFajrTathweeb,
    testAdhan,
    stopTestAdhan,
  };
}
