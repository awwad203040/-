'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  POPULAR_CITIES,
  CALCULATION_METHODS,
  CalculationMethod,
  getCompassCardinalName,
  getMagneticDeclination,
} from '@/lib/prayer-times';
import { usePrayerTimes } from '@/hooks/usePrayerTimes';
import { triggerHaptic } from '@/lib/accessibility';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedCityName, getLocalizedMethodName } from '@/lib/localized-data';
import {
  checkNativeNotificationPolicyAccess,
  openNativeNotificationPolicySettings,
} from '@/lib/adhan-native-bridge';

interface PrayerTimesModalProps {
  isOpen: boolean;
  onClose: () => void;
  prayerHook: ReturnType<typeof usePrayerTimes>;
}

export default function PrayerTimesModal({
  isOpen,
  onClose,
  prayerHook,
}: PrayerTimesModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [activeTab, setActiveTab] = useState<'times' | 'qibla'>('times');
  const [isDndGranted, setIsDndGranted] = useState<boolean | null>(null);

  // Compass state
  const [heading, setHeading] = useState<number>(0);
  const [hasSensor, setHasSensor] = useState<boolean>(false);
  const [isIosPermissionNeeded, setIsIosPermissionNeeded] = useState<boolean>(false);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const smoothedHeadingRef = useRef<number>(0);
  const lastAlignedHapticRef = useRef<boolean>(false);

  // Qibla calibration & fine-tuning offset state (in degrees)
  // Preserves existing user settings and compensates leftward deviation by default (+3.5°)
  const STORAGE_KEY_QIBLA_OFFSET = 'noor_qibla_calibration_offset';
  const [calibrationOffset, setCalibrationOffset] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_QIBLA_OFFSET);
        if (saved !== null) {
          const parsed = parseFloat(saved);
          if (!isNaN(parsed)) return parsed;
        }
      } catch {}
    }
    return 3.5;
  });

  const handleAdjustOffset = (delta: number) => {
    triggerHaptic('tap');
    setCalibrationOffset((prev) => {
      const next = Math.round((prev + delta) * 10) / 10;
      const clamped = Math.max(-15, Math.min(15, next));
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY_QIBLA_OFFSET, clamped.toString());
        } catch {}
      }
      return clamped;
    });
  };

  const handleResetOffset = () => {
    triggerHaptic('tap');
    const autoOffset = getMagneticDeclination(prayerHook.prayerData.latitude, prayerHook.prayerData.longitude) || 3.5;
    const rounded = Math.round(autoOffset * 10) / 10;
    setCalibrationOffset(rounded);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_QIBLA_OFFSET, rounded.toString());
      } catch {}
    }
  };

  const checkDnd = useCallback(async () => {
    const granted = await checkNativeNotificationPolicyAccess();
    setIsDndGranted(granted);
  }, []);

  useEffect(() => {
    if (isOpen) {
      checkDnd();
      const onFocus = () => {
        checkDnd();
      };
      window.addEventListener('focus', onFocus);
      return () => window.removeEventListener('focus', onFocus);
    }
  }, [isOpen, checkDnd]);

  // Compass Device Orientation listener with tilt & screen angle compensation
  useEffect(() => {
    if (!isOpen || activeTab !== 'qibla') return;

    if (
      typeof window !== 'undefined' &&
      typeof (window as any).DeviceOrientationEvent !== 'undefined' &&
      typeof (DeviceOrientationEvent as any).requestPermission === 'function'
    ) {
      setIsIosPermissionNeeded(true);
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      let rawHeading: number | null = null;

      // 1. iOS Safari with webkitCompassHeading (True North clockwise: 0-360)
      if ((e as any).webkitCompassHeading !== undefined && (e as any).webkitCompassHeading !== null) {
        rawHeading = Number((e as any).webkitCompassHeading);
      }
      // 2. Modern Android / Chrome deviceorientationabsolute (alpha is counter-clockwise from True North)
      else if (e.alpha !== null && e.alpha !== undefined) {
        let alpha = e.alpha;
        let beta = e.beta;
        let gamma = e.gamma;

        // Apply tilt compensation when phone is held angled in hand
        if (beta !== null && gamma !== null && Math.abs(beta) < 80) {
          const tiltCompensation = (beta * gamma) / 90;
          rawHeading = (360 - (alpha + tiltCompensation)) % 360;
        } else {
          rawHeading = (360 - alpha) % 360;
        }
      }

      if (rawHeading !== null && !isNaN(rawHeading)) {
        // Adjust for screen orientation (portrait vs landscape)
        const screenAngle =
          typeof window !== 'undefined' && window.screen?.orientation?.angle !== undefined
            ? window.screen.orientation.angle
            : typeof window !== 'undefined' && (window as any).orientation !== undefined
            ? Number((window as any).orientation)
            : 0;

        rawHeading = (rawHeading + screenAngle) % 360;

        setHasSensor(true);
        setIsIosPermissionNeeded(false);

        // Shortest angular distance interpolation to prevent 360-degree needle flips
        const currentNorm = ((smoothedHeadingRef.current % 360) + 360) % 360;
        let diff = (rawHeading - currentNorm + 540) % 360 - 180;
        smoothedHeadingRef.current += diff;
        setHeading(smoothedHeadingRef.current);
      }
    };

    const win = typeof window !== 'undefined' ? (window as any) : null;
    if (win) {
      if ('ondeviceorientationabsolute' in win) {
        win.addEventListener('deviceorientationabsolute', handleOrientation, true);
      } else {
        win.addEventListener('deviceorientation', handleOrientation, true);
      }
    }

    return () => {
      if (win) {
        win.removeEventListener('deviceorientationabsolute', handleOrientation, true);
        win.removeEventListener('deviceorientation', handleOrientation, true);
      }
    };
  }, [isOpen, activeTab]);

  const requestIosPermission = async () => {
    if (
      typeof (DeviceOrientationEvent as any) !== 'undefined' &&
      typeof (DeviceOrientationEvent as any).requestPermission === 'function'
    ) {
      try {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        if (response === 'granted') {
          setIsIosPermissionNeeded(false);
          setHasSensor(true);
        }
      } catch (err) {
        console.warn('iOS orientation permission request failed:', err);
      }
    }
  };

  const handleEnableDnd = async () => {
    triggerHaptic('tap');
    await openNativeNotificationPolicySettings();
    setTimeout(checkDnd, 1500);
  };

  // Tathweeb Audio Preview state (Sheikh Muhammad Jazy - الصلاة خير من النوم)
  const [isTathweebPlaying, setIsTathweebPlaying] = useState(false);
  const tathweebAudioRef = useRef<HTMLAudioElement | null>(null);

  const toggleTathweebPreview = useCallback(() => {
    triggerHaptic('tap');
    if (isTathweebPlaying) {
      if (tathweebAudioRef.current) {
        tathweebAudioRef.current.pause();
        tathweebAudioRef.current.currentTime = 0;
      }
      setIsTathweebPlaying(false);
    } else {
      if (!tathweebAudioRef.current) {
        tathweebAudioRef.current = new Audio('/audio/fajr_tathweeb.mp3');
        tathweebAudioRef.current.onended = () => setIsTathweebPlaying(false);
        tathweebAudioRef.current.onerror = () => setIsTathweebPlaying(false);
      }
      tathweebAudioRef.current.currentTime = 0;
      tathweebAudioRef.current.play().then(() => {
        setIsTathweebPlaying(true);
      }).catch((err) => {
        console.warn('Audio play failed:', err);
        setIsTathweebPlaying(false);
      });
    }
  }, [isTathweebPlaying]);

  useEffect(() => {
    if (!isOpen && tathweebAudioRef.current) {
      tathweebAudioRef.current.pause();
      tathweebAudioRef.current.currentTime = 0;
      setIsTathweebPlaying(false);
    }
    return () => {
      if (tathweebAudioRef.current) {
        tathweebAudioRef.current.pause();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const {
    prayerData,
    settings,
    isGpsLoading,
    gpsError,
    isTestAdhanPlaying,
    requestGpsLocation,
    selectCity,
    setMethod,
    toggleMasterAdhan,
    togglePrayerAdhan,
    toggleFajrTathweeb,
    testAdhan,
    stopTestAdhan,
  } = prayerHook;

  const fajrTathweebEnabled = settings.fajrTathweebEnabled !== false;

  const prayers = [
    { key: 'fajr' as const, name: t('fajr', 'الفجر'), icon: '🌌', time: prayerData.fajr12, hasAdhan: true },
    { key: 'sunrise' as const, name: t('sunrise', 'الشروق'), icon: '🌅', time: prayerData.sunrise12, hasAdhan: false },
    { key: 'dhuhr' as const, name: t('dhuhr', 'الظهر'), icon: '☀️', time: prayerData.dhuhr12, hasAdhan: true },
    { key: 'asr' as const, name: t('asr', 'العصر'), icon: '🌤️', time: prayerData.asr12, hasAdhan: true },
    { key: 'maghrib' as const, name: t('maghrib', 'المغرب'), icon: '🌇', time: prayerData.maghrib12, hasAdhan: true },
    { key: 'isha' as const, name: t('isha', 'العشاء'), icon: '🌙', time: prayerData.isha12, hasAdhan: true },
  ];

  // Active heading: use hardware sensor if available, else manual test slider
  const activeHeadingValue = hasSensor ? heading : manualHeading;
  const currentHeadingNormalized = ((activeHeadingValue % 360) + 360) % 360;
  
  // Calibrated Qibla bearing: applies user calibration offset to eliminate any leftward deviation
  const effectiveQiblaBearing = ((prayerData.qiblaDirection + calibrationOffset) % 360 + 360) % 360;

  // Angular difference between phone's forward direction (12 o'clock) and the Kaaba
  // diffToQibla > 0 -> Kaaba is to the right of the phone
  // diffToQibla < 0 -> Kaaba is to the left of the phone
  const diffToQibla = (effectiveQiblaBearing - currentHeadingNormalized + 540) % 360 - 180;
  const isAligned = Math.abs(diffToQibla) <= 3;

  // Trigger haptic once upon alignment
  if (isAligned && !lastAlignedHapticRef.current) {
    lastAlignedHapticRef.current = true;
    triggerHaptic('success');
  } else if (!isAligned && Math.abs(diffToQibla) > 4) {
    lastAlignedHapticRef.current = false;
  }

  // Generate 72 degree tick marks (every 5 degrees)
  const compassTicks = Array.from({ length: 72 }, (_, i) => {
    const deg = i * 5;
    const isMajor = deg % 30 === 0;
    const isCardinal = deg % 90 === 0;
    return {
      deg,
      isMajor,
      isCardinal,
      r1: isMajor ? 112 : 118,
      r2: 124,
      strokeWidth: isMajor ? 2 : 1,
      opacity: isMajor ? 0.9 : 0.35,
    };
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prayer-times-title"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-1 sm:p-2 md:p-4 overflow-y-auto animate-in fade-in"
      onClick={onClose}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className="relative bg-[#123B2A] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl w-full max-w-2xl max-h-[96vh] my-auto p-2.5 sm:p-4 pb-6 sm:pb-6 text-white shadow-2xl flex flex-col gap-2 sm:gap-2.5 overflow-y-auto overscroll-contain flash-modal-window"
        onClick={(e) => e.stopPropagation()}
        style={{ fontFamily: "'Tajawal', sans-serif", WebkitOverflowScrolling: 'touch' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C8A85B]/30 pb-1.5 sm:pb-2 shrink-0 flash-modal-header">
          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl">{activeTab === 'times' ? '🕌' : '🧭'}</span>
            <div className="flex items-baseline gap-1.5 sm:gap-2">
              <h2 id="prayer-times-title" className="text-sm sm:text-lg font-bold text-[#F7EED8]" style={{ fontFamily: "'Amiri', serif" }}>
                {activeTab === 'times' ? t('prayer_modal_title', 'أوقات الصلوات (وتحديد القبلة)') : t('qibla_compass_title', 'بوصلة القبلة المشرفة')}
              </h2>
              <span className="text-[10px] sm:text-xs text-[#C8A85B]">
                {prayerData.cityName} • {prayerData.hijriDate}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close', 'إغلاق')}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer text-xs sm:text-sm transition active:scale-95"
          >
            ✕
          </button>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex items-center gap-1 p-0.5 sm:p-1 bg-black/40 rounded-xl border border-[#C8A85B]/35 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setActiveTab('times');
            }}
            className={`flex-1 py-1 sm:py-1.5 px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'times'
                ? 'bg-[#C8A85B] text-[#123B2A] shadow-md'
                : 'text-white/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>🕌</span>
            <span>{t('prayer_times_tab', 'مواقيت الصلاة')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap');
              setActiveTab('qibla');
            }}
            className={`flex-1 py-1 sm:py-1.5 px-2 sm:px-3 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'qibla'
                ? 'bg-[#C8A85B] text-[#123B2A] shadow-md'
                : 'text-white/70 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>🧭</span>
            <span>{t('qibla_tab', 'قبلة الصلاة')}</span>
          </button>
        </div>

        {/* TAB 1: PRAYER TIMES */}
        {activeTab === 'times' && (
          <>
            {/* Location & GPS Bar */}
            <div className="bg-[#0D281C] px-2.5 py-1.5 sm:py-2 rounded-xl border border-[#C8A85B]/40 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="text-sm sm:text-base shrink-0">📍</span>
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  {prayerData.cityName}
                </span>
                <span className="text-[10px] text-white/60 shrink-0">
                  ({settings.useGps ? t('auto_gps', 'GPS تلقائي') : t('manual', 'يدوي')})
                </span>
              </div>

              <button
                type="button"
                onClick={requestGpsLocation}
                disabled={isGpsLoading}
                className="px-2.5 py-1 sm:py-1.5 rounded-lg bg-gradient-to-r from-[#C8A85B] to-[#dfc278] text-[#123B2A] text-xs font-bold flex items-center gap-1 hover:brightness-105 active:scale-95 transition cursor-pointer shadow-xs shrink-0"
              >
                {isGpsLoading ? (
                  <>
                    <div className="w-3 h-3 border-2 border-[#123B2A] border-t-transparent rounded-full animate-spin" />
                    <span>{t('detecting_location', 'تحديد...')}</span>
                  </>
                ) : (
                  <>
                    <span>🎯</span>
                    <span>{t('update_gps', 'تحديث موقعي (GPS)')}</span>
                  </>
                )}
              </button>
            </div>

            {gpsError && (
              <div className="bg-red-950/70 border border-red-500/40 text-red-200 text-xs py-1 px-2.5 rounded-xl text-center shrink-0">
                {gpsError}
              </div>
            )}

            {/* Next Prayer Live Highlight Card */}
            <div className="bg-gradient-to-br from-[#184E38] via-[#0E3827] to-[#0A261B] px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl border border-[#C8A85B]/70 sm:border-2 shadow-sm flex flex-col gap-1 shrink-0">
              <div className="flex items-center justify-between w-full border-b border-[#C8A85B]/20 pb-1">
                <div className="text-xs sm:text-sm text-white/95 font-medium flex items-center gap-1.5">
                  <span>⏳</span>
                  <span>
                    {t('next_prayer_in', 'متبقي على صلاة')} <span className="font-extrabold text-[#C8A85B] text-xs sm:text-base">{prayerData.nextPrayer.name}</span>:
                  </span>
                </div>
                <span className="text-[9px] sm:text-[11px] bg-[#C8A85B]/25 text-[#F5D88A] px-2 py-0.5 rounded-full border border-[#C8A85B]/40 font-bold whitespace-nowrap shadow-xs">
                  {t('next_prayer', 'الصلاة القادمة')}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1.5 pt-0.5 flex-wrap sm:flex-nowrap">
                {(prayerData.nextPrayer.remainingTotalSeconds ?? 1) <= 0 && prayerData.nextPrayer.remainingFormatted === 'حان الآن' ? (
                  <div className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-2.5 py-1 rounded-xl font-bold text-xs sm:text-base animate-pulse">
                    🕌 {t('adhan_now_alert', 'حان الآن موعد أذان')} {prayerData.nextPrayer.name}
                  </div>
                ) : (
                  <div className="flex flex-col items-start gap-1">
                    <div className="flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0" dir="ltr">
                      <div className="flex items-center gap-1 bg-black/45 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border border-[#C8A85B]/40 shadow-inner">
                        <span className="text-base sm:text-2xl font-black font-mono text-[#F7EED8]" dir="ltr">
                          {String(prayerData.nextPrayer.remainingHours ?? Math.floor((prayerData.nextPrayer.remainingTotalSeconds ?? 0) / 3600)).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] sm:text-xs text-[#C8A85B] font-bold">
                          {t('hour', 'ساعة')}
                        </span>
                      </div>

                      <span className="text-xs sm:text-base font-bold text-[#C8A85B] select-none">:</span>

                      <div className="flex items-center gap-1 bg-black/45 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border border-[#C8A85B]/40 shadow-inner">
                        <span className="text-base sm:text-2xl font-black font-mono text-[#F7EED8]" dir="ltr">
                          {String(prayerData.nextPrayer.remainingMinutes).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] sm:text-xs text-[#C8A85B] font-bold">
                          {t('minute', 'دقيقة')}
                        </span>
                      </div>

                      <span className="text-xs sm:text-base font-bold text-[#C8A85B] select-none">:</span>

                      <div className="flex items-center gap-1 bg-black/45 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border border-[#C8A85B]/40 shadow-inner">
                        <span className="text-base sm:text-2xl font-black font-mono text-emerald-400" dir="ltr">
                          {String(prayerData.nextPrayer.remainingSeconds).padStart(2, '0')}
                        </span>
                        <span className="text-[9px] sm:text-xs text-emerald-400 font-bold">
                          {t('second', 'ثانية')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-300 font-bold bg-black/40 px-2 sm:px-3 py-0.5 rounded-lg border border-emerald-500/30 shrink-0 whitespace-nowrap">
                      <span>⏰ {t('adhan_time', 'موعد الأذان:')}</span>
                      <span className="font-extrabold text-white text-xs sm:text-sm font-mono" dir="ltr">{prayerData.nextPrayer.time12}</span>
                    </div>
                  </div>
                )}

                {/* Left Side (المكان المحدد في الصورة): زر تنبيه الصلاة خير من النوم قبل الفجر بـ 15 دقيقة */}
                <div className="flex flex-col items-center sm:items-start bg-black/50 border border-[#C8A85B]/60 hover:border-[#C8A85B] rounded-xl px-2.5 py-1 sm:py-1.5 gap-1 shadow-inner shrink-0 transition-all">
                  <div className="flex items-center justify-between w-full gap-2">
                    <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#F5D88A]">
                      <span className="text-sm">🌙</span>
                      <span className="whitespace-nowrap">الصلاة خير من النوم</span>
                    </div>

                    {/* زر التشغيل والإيقاف (ON/OFF Toggle Switch) */}
                    <button
                      onClick={() => toggleFajrTathweeb?.()}
                      type="button"
                      dir="ltr"
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        fajrTathweebEnabled ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-gray-600'
                      }`}
                      title={fajrTathweebEnabled ? 'تنبيه الفجر مفعل (تشغيل)' : 'تنبيه الفجر معطل (إيقاف)'}
                      aria-label="تبديل تنبيه الصلاة خير من النوم"
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          fajrTathweebEnabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between w-full gap-2 text-[9px] sm:text-[10px]">
                    <span className="text-gray-300 font-medium whitespace-nowrap">
                      قبل الفجر بـ 15 دقيقة
                    </span>

                    {/* زر الاستماع لمقطع المؤذن محمد الجازي */}
                    <button
                      onClick={toggleTathweebPreview}
                      type="button"
                      className={`px-2 py-0.5 rounded-md font-bold flex items-center gap-1 transition-all ${
                        isTathweebPlaying
                          ? 'bg-amber-500 text-black shadow-md animate-pulse'
                          : 'bg-[#C8A85B]/25 text-[#F5D88A] hover:bg-[#C8A85B]/40 border border-[#C8A85B]/40'
                      }`}
                      title="استماع لمقطع المؤذن محمد الجازي"
                    >
                      <span>{isTathweebPlaying ? '⏹' : '🔊'}</span>
                      <span>{isTathweebPlaying ? 'إيقاف' : 'استماع'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Prayer Times Grid */}
            <div className="grid grid-cols-6 gap-1 sm:gap-2 shrink-0">
              {prayers.map((p) => {
                const isNext = prayerData.nextPrayer.key === p.key;
                const isAdhanActive = p.hasAdhan && settings.adhanEnabled && settings.enabledPrayers[p.key as keyof typeof settings.enabledPrayers];
                return (
                  <div
                    key={p.key}
                    className={`flex flex-col items-center py-1 sm:py-1.5 px-0.5 rounded-lg sm:rounded-xl transition-all border text-center relative ${
                      isNext
                        ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B] shadow-md ring-1 ring-[#C8A85B]/50 font-bold'
                        : 'bg-black/25 text-white/90 border-white/10 hover:bg-black/35'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-0.5 px-0.5">
                      <span className="text-xs sm:text-base">{p.icon}</span>
                      {p.hasAdhan ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            togglePrayerAdhan(p.key as any);
                          }}
                          className="cursor-pointer text-[10px] sm:text-xs p-0.5 hover:scale-110 transition active:scale-95"
                          title={
                            isAdhanActive
                              ? (lang === 'en' ? `${p.name} Adhan active` : lang === 'ur' ? `${p.name} اذان فعال` : lang === 'tr' ? `${p.name} ezanı aktif` : lang === 'fr' ? `Adhan de ${p.name} activé` : `أذان ${p.name} مفعل`)
                              : (lang === 'en' ? `${p.name} Adhan disabled` : lang === 'ur' ? `${p.name} اذان بند` : lang === 'tr' ? `${p.name} ezanı kapalı` : lang === 'fr' ? `Adhan de ${p.name} désactivé` : `أذان ${p.name} معطل`)
                          }
                          aria-label={`Toggle ${p.name} Adhan`}
                        >
                          {isAdhanActive ? '🔔' : '🔕'}
                        </button>
                      ) : (
                        <span className="text-[9px] opacity-30">─</span>
                      )}
                    </div>

                    <span className="text-[11px] sm:text-xs font-bold leading-tight">{p.name}</span>
                    <span
                      className={`text-[9px] sm:text-xs font-mono font-extrabold mt-0.5 ${
                        isNext ? 'text-[#123B2A]' : 'text-[#C8A85B]'
                      }`}
                      dir="ltr"
                    >
                      {p.time}
                    </span>

                    {isNext && (
                      <span className="text-[7px] sm:text-[9px] mt-0.5 bg-[#123B2A] text-[#C8A85B] px-1 py-0.2 rounded-full font-bold">
                        {t('next_prayer', 'القادمة')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Adhan Sound Alert Card */}
            <div className="bg-[#0D281C] p-2 sm:p-2.5 rounded-xl border border-[#C8A85B]/50 flex flex-col gap-1.5 shadow-sm shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg sm:text-xl shrink-0">🕌</span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs sm:text-sm font-bold text-[#F7EED8] truncate">
                      {t('adhan_sound_title', 'صوت الأذان (المؤذن محمد جازي)')}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-white/70 truncate">
                      {t('adhan_sound_sub', 'يرتفع تلقائياً عند دخول الوقت حتى والتطبيق مغلق')}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={toggleMasterAdhan}
                  role="switch"
                  aria-checked={settings.adhanEnabled}
                  aria-label="تفعيل أو إيقاف صوت الأذان"
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
                    settings.adhanEnabled ? 'bg-emerald-500 justify-end' : 'bg-white/20 justify-start'
                  }`}
                >
                  <div className="w-5 h-5 rounded-full bg-white shadow-md" />
                </button>
              </div>

              {/* Test Adhan Sound Button */}
              <div className="pt-1.5 border-t border-white/10 flex items-center gap-2">
                {isTestAdhanPlaying ? (
                  <button
                    type="button"
                    onClick={stopTestAdhan}
                    className="flex-1 py-1 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs animate-pulse"
                  >
                    <span>⏹</span>
                    <span>{t('stop_adhan_btn', 'إيقاف صوت الأذان')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={testAdhan}
                    className="flex-1 py-1 px-2.5 rounded-lg bg-[#C8A85B]/20 hover:bg-[#C8A85B]/30 text-[#C8A85B] border border-[#C8A85B]/40 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs"
                  >
                    <span>🔊</span>
                    <span>{t('test_adhan_btn', 'تجربة وسماع صوت الأذان (المؤذن محمد جازي)')}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Silent Mode Status & Activation Card */}
            <div className="bg-[#0D281C] p-2 sm:p-2.5 rounded-xl border border-[#C8A85B]/50 flex flex-col gap-1.5 shadow-sm shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-lg sm:text-xl shrink-0">🔕</span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs sm:text-sm font-bold text-[#F7EED8] truncate">
                      {t('silent_20m_title', 'الوضع الصامت بعد الأذان (20 دقيقة)')}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-white/70 truncate">
                      {t('silent_20m_sub', 'يتحول الجوال تلقائياً للصامت فور انتهاء الأذان لوقت الصلاة')}
                    </span>
                  </div>
                </div>

                {/* Status Badge */}
                {isDndGranted === null ? (
                  <span className="text-[9px] sm:text-[10px] bg-white/10 text-white/60 px-2 py-0.5 rounded-lg shrink-0">
                    {t('loading', 'فحص...')}
                  </span>
                ) : isDndGranted ? (
                  <span className="text-[9px] sm:text-[10px] bg-emerald-500/25 text-emerald-300 border border-emerald-500/50 px-2 py-0.5 rounded-lg font-bold shrink-0 flex items-center gap-1 shadow-xs">
                    <span>✓</span>
                    <span>{t('silent_ready', 'مفعّل')}</span>
                  </span>
                ) : (
                  <span className="text-[9px] sm:text-[10px] bg-amber-500/25 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded-lg font-bold shrink-0 flex items-center gap-1 shadow-xs animate-pulse">
                    <span>⚠️</span>
                    <span>{t('silent_needs_perm', 'يتطلب إذن')}</span>
                  </span>
                )}
              </div>

              {isDndGranted === false && (
                <div className="pt-1.5 border-t border-white/10 flex flex-col gap-1">
                  <p className="text-[10px] sm:text-[11px] text-amber-200/90 leading-tight">
                    {t('dnd_permission_needed', 'يحتاج التطبيق لصلاحية (الوصول لعدم الإزعاج) ليتمكن نظام أندرويد من كتم صوت الهاتف تلقائياً أثناء الصلاة.')}
                  </p>
                  <button
                    type="button"
                    onClick={handleEnableDnd}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-gradient-to-r from-[#C8A85B] to-[#dfc278] text-[#123B2A] text-xs font-bold flex items-center justify-center gap-1 hover:brightness-105 active:scale-95 transition cursor-pointer shadow-sm"
                  >
                    <span>⚙️</span>
                    <span>{t('grant_silent_perm', 'تفعيل صلاحية الصامت (عدم الإزعاج) بنقرة واحدة')}</span>
                  </button>
                </div>
              )}
            </div>

            {/* City & Method Selectors in 2 Columns */}
            <div className="grid grid-cols-2 gap-2 shrink-0">
              <div className="bg-[#0D281C] p-2 sm:p-2.5 rounded-xl border border-[#C8A85B]/40 flex flex-col gap-1 min-w-0 shadow-xs">
                <label className="text-[11px] sm:text-xs font-bold text-[#C8A85B] flex items-center gap-1 truncate">
                  <span>🌍</span>
                  <span>{t('city_label', 'المدينة يدوياً:')}</span>
                </label>
                <select
                  value={settings.cityId}
                  onChange={(e) => selectCity(e.target.value)}
                  className="w-full bg-black/45 text-white font-bold text-xs p-1.5 sm:p-2 rounded-lg border border-[#C8A85B]/40 focus:outline-none focus:ring-1 focus:ring-[#C8A85B] cursor-pointer truncate"
                >
                  {POPULAR_CITIES.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#123B2A] text-white">
                      {getLocalizedCityName(c.id, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-[#0D281C] p-2 sm:p-2.5 rounded-xl border border-[#C8A85B]/40 flex flex-col gap-1 min-w-0 shadow-xs">
                <label className="text-[11px] sm:text-xs font-bold text-white/90 flex items-center gap-1 truncate">
                  <span>⚙️</span>
                  <span>{t('method_label', 'طريقة الحساب:')}</span>
                </label>
                <select
                  value={settings.method}
                  onChange={(e) => setMethod(e.target.value as CalculationMethod)}
                  className="w-full bg-black/45 text-[#C8A85B] font-bold text-xs p-1.5 sm:p-2 rounded-lg border border-[#C8A85B]/40 focus:outline-none focus:ring-1 focus:ring-[#C8A85B] cursor-pointer truncate"
                >
                  {Object.values(CALCULATION_METHODS).map((m) => (
                    <option key={m.id} value={m.id} className="bg-[#123B2A] text-white">
                      {getLocalizedMethodName(m.id, lang)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Generous bottom spacing for comfortable scrolling and Android navigation bar */}
            <div className="h-3 shrink-0" />
          </>
        )}

        {/* TAB 2: HIGH-PRECISION QIBLA COMPASS */}
        {activeTab === 'qibla' && (
          <div className="flex flex-col gap-3 py-1 items-center w-full">
            {/* Location & GPS Info Bar */}
            <div className="w-full bg-[#0D281C] px-3.5 py-2 rounded-xl border border-[#C8A85B]/40 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-base shrink-0">📍</span>
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  {prayerData.cityName}
                </span>
                <span className="text-[10px] text-white/60 shrink-0 font-mono" dir="ltr">
                  ({prayerData.latitude?.toFixed(2)}°, {prayerData.longitude?.toFixed(2)}°)
                </span>
              </div>

              <button
                type="button"
                onClick={requestGpsLocation}
                disabled={isGpsLoading}
                className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-[#C8A85B] to-[#dfc278] text-[#123B2A] text-xs font-bold flex items-center gap-1 hover:brightness-105 active:scale-95 transition cursor-pointer shadow-xs shrink-0"
              >
                {isGpsLoading ? (
                  <div className="w-3 h-3 border-2 border-[#123B2A] border-t-transparent rounded-full animate-spin" />
                ) : (
                  <span>🎯</span>
                )}
                <span>GPS</span>
              </button>
            </div>

            {/* Alignment / Turn Guidance Banner */}
            {isAligned ? (
              <div className="w-full bg-gradient-to-r from-emerald-600/35 via-emerald-500/50 to-emerald-600/35 border-2 border-emerald-400 text-emerald-100 px-4 py-2.5 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 animate-pulse text-center">
                <span className="text-2xl animate-bounce">🕋</span>
                <span className="text-sm sm:text-base font-extrabold text-white">
                  {t('qibla_aligned', 'أنت باتجاه القبلة تماماً 🕋')}
                </span>
              </div>
            ) : (
              <div className="w-full bg-[#0D281C] border border-[#C8A85B]/50 px-3.5 py-2 rounded-2xl flex items-center justify-between gap-2 shadow-xs">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
                  <span className="text-base">🧭</span>
                  <span>
                    {diffToQibla > 0
                      ? `${t('turn_right', 'انعطف يميناً')} ${Math.abs(Math.round(diffToQibla))}°`
                      : `${t('turn_left', 'انعطف يساراً')} ${Math.abs(Math.round(diffToQibla))}°`}
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-[#C8A85B] bg-black/45 px-2.5 py-0.5 rounded-xl border border-[#C8A85B]/30" dir="ltr">
                  {diffToQibla > 0 ? `+${Math.round(diffToQibla)}°` : `${Math.round(diffToQibla)}°`}
                </span>
              </div>
            )}

            {/* SVG Interactive Compass Dial */}
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 my-1 flex items-center justify-center select-none">
              {/* Outer Alignment Aura Ring */}
              <div
                className={`absolute inset-0 rounded-full transition-all duration-300 pointer-events-none ${
                  isAligned
                    ? 'ring-4 ring-emerald-400/80 shadow-[0_0_35px_rgba(16,185,129,0.5)] scale-102'
                    : 'ring-1 ring-[#C8A85B]/30'
                }`}
              />

              <svg
                viewBox="0 0 280 280"
                className="w-full h-full drop-shadow-2xl overflow-visible"
              >
                <defs>
                  {/* Compass Background Gradient */}
                  <radialGradient id="compass-bg" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#0B3A26" />
                    <stop offset="70%" stopColor="#072418" />
                    <stop offset="100%" stopColor="#03140D" />
                  </radialGradient>

                  {/* Golden Beam Gradient */}
                  <linearGradient id="kaaba-beam" x1="0%" y1="100%" x2="0%" y2="0%">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.1" />
                    <stop offset="80%" stopColor="#F59E0B" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#FDE68A" stopOpacity="1" />
                  </linearGradient>

                  {/* Shadow Filter */}
                  <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="0" stdDeviation="3" floodColor="#F59E0B" floodOpacity="0.6" />
                  </filter>

                  <filter id="emerald-glow" x="-30%" y="-30%" width="160%" height="160%">
                    <feDropShadow dx="0" dy="0" stdDeviation="4" floodColor="#10B981" floodOpacity="0.8" />
                  </filter>
                </defs>

                {/* ROTATING COMPASS DIAL (rotates by -heading so dial matches true orientation) */}
                <g
                  style={{
                    transformOrigin: '140px 140px',
                    transform: `rotate(${-activeHeadingValue}deg)`,
                    transition: hasSensor ? 'transform 0.12s ease-out' : 'none',
                  }}
                >
                  {/* Dial Base Circle */}
                  <circle
                    cx="140"
                    cy="140"
                    r="125"
                    fill="url(#compass-bg)"
                    stroke="#C8A85B"
                    strokeWidth="2.5"
                  />

                  {/* Inner Concentric Rings */}
                  <circle
                    cx="140"
                    cy="140"
                    r="105"
                    fill="none"
                    stroke="#C8A85B"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                    opacity="0.35"
                  />
                  <circle
                    cx="140"
                    cy="140"
                    r="60"
                    fill="none"
                    stroke="#C8A85B"
                    strokeWidth="0.8"
                    opacity="0.25"
                  />

                  {/* Degree Ticks */}
                  {compassTicks.map((t) => (
                    <line
                      key={t.deg}
                      x1="140"
                      y1={140 - t.r1}
                      x2="140"
                      y2={140 - t.r2}
                      stroke="#C8A85B"
                      strokeWidth={t.strokeWidth}
                      opacity={t.opacity}
                      transform={`rotate(${t.deg}, 140, 140)`}
                    />
                  ))}

                  {/* Degree Numbers for every 30 degrees (except cardinal points) */}
                  {[30, 60, 120, 150, 210, 240, 300, 330].map((d) => (
                    <text
                      key={d}
                      x="140"
                      y="45"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="8"
                      fontFamily="monospace"
                      fontWeight="bold"
                      fill="#C8A85B"
                      opacity="0.65"
                      transform={`rotate(${d}, 140, 140)`}
                    >
                      {d}°
                    </text>
                  ))}

                  {/* Cardinal Directions */}
                  {/* North (0°) */}
                  <g transform="rotate(0, 140, 140)">
                    <polygon points="137,140 143,140 140,55" fill="#EF4444" />
                    <text
                      x="140"
                      y="42"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="13"
                      fontWeight="bold"
                      fill="#EF4444"
                    >
                      {lang === 'en' ? 'N' : lang === 'tr' ? 'K' : lang === 'fr' ? 'N' : 'ش'}
                    </text>
                  </g>

                  {/* East (90°) */}
                  <g transform="rotate(90, 140, 140)">
                    <text
                      x="140"
                      y="42"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="12"
                      fontWeight="bold"
                      fill="#C8A85B"
                    >
                      {lang === 'en' ? 'E' : lang === 'tr' ? 'D' : lang === 'ur' ? 'م' : lang === 'fr' ? 'E' : 'ق'}
                    </text>
                  </g>

                  {/* South (180°) */}
                  <g transform="rotate(180, 140, 140)">
                    <polygon points="138,140 142,140 140,65" fill="#64748B" opacity="0.45" />
                    <text
                      x="140"
                      y="42"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="12"
                      fontWeight="bold"
                      fill="#94A3B8"
                    >
                      {lang === 'en' ? 'S' : lang === 'tr' ? 'G' : lang === 'fr' ? 'S' : 'ج'}
                    </text>
                  </g>

                  {/* West (270°) */}
                  <g transform="rotate(270, 140, 140)">
                    <text
                      x="140"
                      y="42"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="12"
                      fontWeight="bold"
                      fill="#C8A85B"
                    >
                      {lang === 'en' ? 'W' : lang === 'tr' ? 'B' : lang === 'ur' ? 'م' : lang === 'fr' ? 'O' : 'غ'}
                    </text>
                  </g>

                  {/* KAABA BEACON NEEDLE (rotates on dial to exact effectiveQiblaBearing) */}
                  <g transform={`rotate(${effectiveQiblaBearing}, 140, 140)`}>
                    {/* Golden ray beam */}
                    <line
                      x1="140"
                      y1="140"
                      x2="140"
                      y2="34"
                      stroke="url(#kaaba-beam)"
                      strokeWidth="3"
                    />

                    {/* Laser needle triangle */}
                    <polygon
                      points="136,140 144,140 141,36 139,36"
                      fill="#F59E0B"
                      opacity="0.85"
                      filter="url(#gold-glow)"
                    />

                    {/* Kaaba Marker Pin at the tip */}
                    <circle
                      cx="140"
                      cy="24"
                      r="15"
                      fill="#123B2A"
                      stroke="#F59E0B"
                      strokeWidth="2.5"
                      filter={isAligned ? 'url(#emerald-glow)' : 'url(#gold-glow)'}
                    />

                    {/* Kaaba Icon at the tip */}
                    <text
                      x="140"
                      y="26"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="14"
                    >
                      🕋
                    </text>

                    {/* Pulsing Emerald Rings when aligned */}
                    {isAligned && (
                      <circle
                        cx="140"
                        cy="24"
                        r="18"
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="2"
                        opacity="0.9"
                      />
                    )}
                  </g>

                  {/* Center Pivot */}
                  <circle cx="140" cy="140" r="7" fill="#C8A85B" stroke="#0D281C" strokeWidth="2" />
                  <circle cx="140" cy="140" r="3" fill="#123B2A" />
                </g>

                {/* FIXED FORWARD RETICLE (at 12 o'clock / phone forward direction) */}
                <g>
                  {/* Glow circle behind reticle */}
                  {isAligned && (
                    <circle
                      cx="140"
                      cy="8"
                      r="10"
                      fill="#10B981"
                      opacity="0.3"
                      className="animate-ping"
                    />
                  )}
                  {/* Reticle Triangle */}
                  <polygon
                    points="133,3 147,3 140,16"
                    fill={isAligned ? '#10B981' : '#F59E0B'}
                    filter={isAligned ? 'url(#emerald-glow)' : 'url(#gold-glow)'}
                  />
                  <circle
                    cx="140"
                    cy="3"
                    r={isAligned ? '3.5' : '2.5'}
                    fill={isAligned ? '#10B981' : '#F59E0B'}
                  />
                </g>
              </svg>
            </div>

            {/* Telemetry Cards Grid (3 Columns) */}
            <div className="grid grid-cols-3 gap-2 w-full shrink-0">
              {/* Qibla Direction */}
              <div className="bg-[#0D281C] p-2.5 rounded-xl border border-[#C8A85B]/40 flex flex-col items-center text-center">
                <span className="text-[10px] text-white/70 font-medium">
                  {t('qibla_angle', 'زاوية القبلة')}
                </span>
                <span className="text-sm sm:text-base font-extrabold font-mono text-[#F7EED8] mt-0.5" dir="ltr">
                  {Math.round(effectiveQiblaBearing * 10) / 10}°
                </span>
                <span className="text-[10px] text-[#C8A85B] font-bold">
                  {getCompassCardinalName(effectiveQiblaBearing, lang)}
                </span>
              </div>

              {/* Distance to Mecca */}
              <div className="bg-[#0D281C] p-2.5 rounded-xl border border-[#C8A85B]/40 flex flex-col items-center text-center">
                <span className="text-[10px] text-white/70 font-medium">
                  {t('distance_to_kaaba', 'المسافة للكعبة')}
                </span>
                <span className="text-sm sm:text-base font-extrabold font-mono text-emerald-400 mt-0.5" dir="ltr">
                  {prayerData.distanceToKaabaKm.toLocaleString()}
                </span>
                <span className="text-[10px] text-emerald-300 font-bold">
                  {lang === 'en' ? 'km' : lang === 'tr' ? 'km' : lang === 'fr' ? 'km' : 'كم'}
                </span>
              </div>

              {/* Current Heading */}
              <div className="bg-[#0D281C] p-2.5 rounded-xl border border-[#C8A85B]/40 flex flex-col items-center text-center">
                <span className="text-[10px] text-white/70 font-medium">
                  {t('device_heading', 'اتجاه الهاتف')}
                </span>
                <span className="text-sm sm:text-base font-extrabold font-mono text-[#C8A85B] mt-0.5" dir="ltr">
                  {Math.round(currentHeadingNormalized)}°
                </span>
                <span className="text-[10px] text-white/80 font-bold">
                  {getCompassCardinalName(currentHeadingNormalized, lang)}
                </span>
              </div>
            </div>

            {/* Qibla Direction Calibration & Fine-Tuning Bar */}
            <div className="bg-[#0D281C] border border-[#C8A85B]/40 p-2 sm:p-2.5 rounded-xl w-full flex flex-col gap-1.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-1.5 font-bold text-white">
                  <span>⚙️</span>
                  <span>{t('qibla_calibration_title', 'معايرة وضبط زاوية القبلة')}</span>
                </div>
                <span className="font-mono text-xs font-bold text-[#C8A85B]" dir="ltr">
                  {calibrationOffset > 0 ? `+${calibrationOffset}°` : `${calibrationOffset}°`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 sm:gap-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleAdjustOffset(-1)}
                    className="w-7 h-7 rounded-lg bg-black/40 hover:bg-black/60 border border-[#C8A85B]/30 flex items-center justify-center font-bold text-xs text-[#C8A85B] active:scale-95 transition cursor-pointer"
                    title="إمالة لليسار -1°"
                  >
                    -1°
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustOffset(-0.5)}
                    className="px-1.5 sm:px-2 py-1 rounded-lg bg-black/30 hover:bg-black/50 border border-[#C8A85B]/20 text-[10px] font-bold text-[#C8A85B] active:scale-95 transition cursor-pointer"
                    title="إمالة لليسار -0.5°"
                  >
                    -0.5°
                  </button>
                </div>
                <div className="flex-1 text-center text-[10px] sm:text-[11px] text-white/80 font-medium px-1">
                  {calibrationOffset > 0
                    ? `إزاحة (+${calibrationOffset}°) جهة اليمين`
                    : calibrationOffset < 0
                    ? `إزاحة (${calibrationOffset}°) جهة اليسار`
                    : 'مطابق للشمال الحقيقي (0°)'}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleAdjustOffset(+0.5)}
                    className="px-1.5 sm:px-2 py-1 rounded-lg bg-black/30 hover:bg-black/50 border border-[#C8A85B]/20 text-[10px] font-bold text-[#C8A85B] active:scale-95 transition cursor-pointer"
                    title="إمالة لليمين +0.5°"
                  >
                    +0.5°
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustOffset(+1)}
                    className="w-7 h-7 rounded-lg bg-black/40 hover:bg-black/60 border border-[#C8A85B]/30 flex items-center justify-center font-bold text-xs text-[#C8A85B] active:scale-95 transition cursor-pointer"
                    title="إمالة لليمين +1°"
                  >
                    +1°
                  </button>
                  <button
                    type="button"
                    onClick={handleResetOffset}
                    className="px-2 py-1 rounded-lg bg-[#C8A85B]/20 hover:bg-[#C8A85B]/30 border border-[#C8A85B]/40 text-[10px] font-bold text-[#C8A85B] active:scale-95 transition cursor-pointer shrink-0"
                  >
                    {t('qibla_reset_btn', 'إعادة ضبط')}
                  </button>
                </div>
              </div>
            </div>

            {/* iOS Permission button if required */}
            {isIosPermissionNeeded && (
              <button
                type="button"
                onClick={requestIosPermission}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#C8A85B] to-[#dfc278] text-[#123B2A] text-xs font-bold flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-95 transition cursor-pointer shadow-sm shrink-0"
              >
                <span>🧭</span>
                <span>{t('compass_permission_btn', 'السماح بالوصول لمستشعر البوصلة')}</span>
              </button>
            )}

            {/* Calibration Hint */}
            <div className="bg-black/30 border border-white/10 px-3 py-1.5 rounded-xl text-center w-full shrink-0">
              <span className="text-[10px] sm:text-[11px] text-white/75 leading-tight">
                🔄 {t('compass_calibration_hint', 'أمل الهاتف يميناً ويساراً أو دوّره أفقياً (عند الحاجة للمعايرة فقط)')}
              </span>
            </div>

            {/* Desktop / Non-Sensor Simulation Slider */}
            {!hasSensor && (
              <div className="w-full bg-[#0D281C]/90 p-2.5 rounded-xl border border-white/10 flex flex-col gap-1 shrink-0">
                <div className="flex justify-between items-center text-[10px] text-white/70 font-medium">
                  <span>📱 تجربة تدوير البوصلة يدوياً:</span>
                  <span className="font-mono text-[#C8A85B] font-bold" dir="ltr">{manualHeading}°</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="359"
                  value={manualHeading}
                  onChange={(e) => setManualHeading(parseInt(e.target.value, 10))}
                  className="w-full accent-[#C8A85B] cursor-pointer"
                  dir="ltr"
                />
              </div>
            )}
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            onClose();
          }}
          className="w-full py-2 sm:py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#C8A85B] text-[#123B2A] hover:bg-[#dfc278] active:scale-98 transition cursor-pointer shadow-md text-center shrink-0 mt-1 mb-1"
        >
          {t('done', 'تم وإغلاق')}
        </button>
      </div>
    </div>
  );
}
