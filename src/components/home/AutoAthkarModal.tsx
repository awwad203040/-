'use client';

import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import type { AutoAthkarSettings, VoiceThikr, ThikrCategory } from '@/types/athkar';
import { VOICE_ATHKAR_LIST, ATHKAR_CATEGORIES, ATHKAR_INTERVALS } from '@/lib/athkar-data';
import { requestNotificationPermission, showSingleThikrNotification } from '@/lib/athkar-notifications';
import {
  testNativeAthkar,
  openNativeAppSettings,
  openNativeBatterySettings,
  requestDirectBatteryExemption,
  openAutoStartSettings,
  requestNativePermissions,
  isNativeUnlockSalawatEnabled,
  setNativeUnlockSalawatEnabled,
  testNativeUnlockSalawat,
} from '@/lib/athkar-native-bridge';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedThikr, getLocalizedAthkarIntervalLabel } from '@/lib/localized-data';

interface AutoAthkarModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AutoAthkarSettings;
  onUpdateSettings: (settings: Partial<AutoAthkarSettings>) => void;
  onTestThikr: (thikr?: VoiceThikr) => void;
  isSpeaking?: boolean;
}

export default function AutoAthkarModal({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onTestThikr,
  isSpeaking = false,
}: AutoAthkarModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [activeTab, setActiveTab] = useState<'settings' | 'list'>('settings');
  const [testCountdown, setTestCountdown] = useState<number | null>(null);
  const [testActive, setTestActive] = useState<boolean>(false);
  const [btnFeedback, setBtnFeedback] = useState<string | null>(null);
  const [isUnlockSalawat, setIsUnlockSalawat] = useState<boolean>(true);
  const [isTestingUnlock, setIsTestingUnlock] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      isNativeUnlockSalawatEnabled().then((val) => setIsUnlockSalawat(val));
    }
  }, [isOpen]);

  const salawatThikr = VOICE_ATHKAR_LIST.find((t) => t.id === 'salawat-nabi') || VOICE_ATHKAR_LIST[3];
  const nonSalawatAthkar = VOICE_ATHKAR_LIST.filter((t) => t.id !== 'salawat-nabi');

  const handleBatteryClick = async () => {
    setBtnFeedback(
      lang === 'en'
        ? '⏳ Opening battery optimization settings...'
        : lang === 'tr'
        ? '⏳ Pil optimizasyonu ayarları açılıyor...'
        : lang === 'ur'
        ? '⏳ بیٹری آپٹیمائزیشن کی ترتیبات کھولی جا رہی ہیں...'
        : lang === 'fr'
        ? '⏳ Ouverture des paramètres d’optimisation de batterie...'
        : '⏳ جاري فتح إعدادات استثناء البطارية بالجوال...'
    );
    try {
      await requestDirectBatteryExemption();
      setTimeout(() => {
        setBtnFeedback(
          lang === 'en'
            ? '✅ Battery exemption prompt opened'
            : lang === 'tr'
            ? '✅ Pil muafiyeti penceresi açıldı'
            : lang === 'ur'
            ? '✅ بیٹری استثناء کی ونڈو کھول دی گئی'
            : lang === 'fr'
            ? '✅ Fenêtre d’exemption de batterie ouverte'
            : '✅ تم فتح نافذة استثناء البطارية بنجاح'
        );
      }, 700);
    } catch {
      setBtnFeedback(
        lang === 'en'
          ? '❌ Error opening settings'
          : lang === 'tr'
          ? '❌ Ayarlar açılırken hata oluştu'
          : lang === 'ur'
          ? '❌ ترتیبات کھولنے میں خرابی پیش آگئی'
          : lang === 'fr'
          ? '❌ Erreur lors de l’ouverture des paramètres'
          : '❌ حدث خطأ أثناء فتح الإعدادات'
      );
    }
  };

  const handleAutoStartClick = async () => {
    setBtnFeedback(
      lang === 'en'
        ? '⏳ Opening auto-start settings...'
        : lang === 'tr'
        ? '⏳ Otomatik başlatma ayarları açılıyor...'
        : lang === 'ur'
        ? '⏳ خودکار آغاز کی ترتیبات کھولی جا رہی ہیں...'
        : lang === 'fr'
        ? '⏳ Ouverture des paramètres de démarrage automatique...'
        : '⏳ جاري فتح إعدادات التشغيل التلقائي بالجوال...'
    );
    try {
      await openAutoStartSettings();
      setTimeout(() => {
        setBtnFeedback(
          lang === 'en'
            ? '✅ Redirected to auto-start settings'
            : lang === 'tr'
            ? '✅ Otomatik başlatma ayarlarına yönlendirildi'
            : lang === 'ur'
            ? '✅ خودکار آغاز کی ترتیبات پر بھیج دیا گیا'
            : lang === 'fr'
            ? '✅ Redirigé vers les paramètres de démarrage auto'
            : '✅ تم توجيهك إلى إعدادات التشغيل التلقائي بنجاح'
        );
      }, 700);
    } catch {
      setBtnFeedback(
        lang === 'en'
          ? '❌ Error opening settings'
          : lang === 'tr'
          ? '❌ Ayarlar açılırken hata oluştu'
          : lang === 'ur'
          ? '❌ ترتیبات کھولنے میں خرابی پیش آگئی'
          : lang === 'fr'
          ? '❌ Erreur lors de l’ouverture des paramètres'
          : '❌ حدث خطأ أثناء فتح الإعدادات'
      );
    }
  };

  const handleTriggerTest5Sec = async () => {
    try {
      await requestNotificationPermission();
      setTestActive(true);
      setTestCountdown(5);
      if (Capacitor.isNativePlatform()) {
        // Native Android: AthkarAlarmReceiver handles waking the phone and playing the authentic voice via MediaPlayer
        testNativeAthkar(5).catch(() => {});
      } else {
        // Web PWA: Show single notification
        const testThikr = VOICE_ATHKAR_LIST[0];
        showSingleThikrNotification(testThikr, 5, true).catch(() => {});
      }

      let remaining = 5;
      const timer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          clearInterval(timer);
          setTestCountdown(null);
          setTestActive(false);
        } else {
          setTestCountdown(remaining);
        }
      }, 1000);
    } catch {
      setTestActive(false);
      setTestCountdown(null);
    }
  };

  if (!isOpen) return null;

  const allThikrIds = VOICE_ATHKAR_LIST.map((t) => t.id);
  const activeThikrIds: string[] = Array.isArray(settings?.activeThikrIds) && settings.activeThikrIds.length > 0
    ? settings.activeThikrIds
    : allThikrIds;

  const handleToggleThikr = (thikrId: string) => {
    let nextIds: string[];
    if (activeThikrIds.includes(thikrId)) {
      if (activeThikrIds.length === 1) return; // Keep at least one active
      nextIds = activeThikrIds.filter((id) => id !== thikrId);
    } else {
      nextIds = [...activeThikrIds, thikrId];
    }
    const correspondingCategories = Array.from(
      new Set(
        VOICE_ATHKAR_LIST.filter((t) => nextIds.includes(t.id)).map((t) => t.category)
      )
    ) as ThikrCategory[];

    onUpdateSettings({
      activeThikrIds: nextIds,
      activeCategories: correspondingCategories,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('athkar_auto_voice', 'الأذكار (حدد أوقات الأذكار)')}
    >
      {/* Modal Dialog */}
      <div
        className="relative w-full max-w-3xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl border-2 border-[#C8A85B]/70 flash-modal-window"
        style={{ backgroundColor: '#FBF8EF', color: '#17231D' }}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header
          className="px-5 py-3.5 sm:px-6 sm:py-4 flex items-center justify-between shadow-xs shrink-0 flash-modal-header"
          style={{ backgroundColor: '#123B2A', color: 'white' }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#C8A85B]/20 flex items-center justify-center text-xl">
              🔔
            </div>
            <div>
              <h2 className="text-lg font-bold" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {t('athkar_auto_voice', 'الأذكار (حدد أوقات الأذكار)')}
              </h2>
              <p className="text-xs opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {t('athkar_auto_desc', 'تذكير صوتي ندي بالأذكار مع تكرار الصلاة على النبي ﷺ بين كل ذكر وآخر')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label={t('close', 'إغلاق')}
            className="p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#C8A85B]/30 bg-white/70 px-4 shrink-0">
          <button
            onClick={() => setActiveTab('settings')}
            className="flex-1 py-3 text-xs md:text-sm font-bold transition-all text-center border-b-2"
            style={{
              borderColor: activeTab === 'settings' ? '#123B2A' : 'transparent',
              color: activeTab === 'settings' ? '#123B2A' : '#17231D70',
              fontFamily: "'Tajawal', sans-serif",
            }}
          >
            ⚙️ {t('tab_intervals_settings', 'إعدادات التنبيه والفترات')}
          </button>
          <button
            onClick={() => setActiveTab('list')}
            className="flex-1 py-3 text-xs md:text-sm font-bold transition-all text-center border-b-2"
            style={{
              borderColor: activeTab === 'list' ? '#123B2A' : 'transparent',
              color: activeTab === 'list' ? '#123B2A' : '#17231D70',
              fontFamily: "'Tajawal', sans-serif",
            }}
          >
            📜 {t('tab_athkar_salawat', 'الأذكار وتكرار الصلاة على النبي ﷺ')}
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 md:p-6 space-y-4 sm:space-y-5">
          {/* Al-Shafi' feature: الصلاة على النبي عند فتح الجوال */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50/80 rounded-2xl p-4 border-2 border-[#C8A85B] shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">📱</span>
                <div>
                  <h3 className="font-extrabold text-sm text-[#123B2A] flex items-center gap-1.5" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                    <span>{t('salawat_unlock_title', 'الصلاة على النبي عند فتح الجوال')}</span>
                    <span className="text-[10px] bg-[#C8A85B]/20 text-[#8C6E28] px-2 py-0.5 rounded-full font-bold">
                      {lang === 'en' ? 'Al-Shafi feature' : lang === 'tr' ? 'Şafi özelliği' : lang === 'ur' ? 'شفیع جیسی خصوصیت' : lang === 'fr' ? 'Fonctionnalité Al-Chafi' : 'مثل تطبيق الشفيع'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-gray-700 mt-0.5">
                    {t('salawat_unlock_sub', 'ينطق بصوت ندي «صلي على النبي محمد» تلقائياً عند قفل وفتح شاشة الجوال')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  const next = !isUnlockSalawat;
                  setIsUnlockSalawat(next);
                  await setNativeUnlockSalawatEnabled(next);
                }}
                className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer shrink-0 ${
                  isUnlockSalawat ? 'bg-[#0B5B43]' : 'bg-gray-300'
                }`}
                role="switch"
                aria-checked={isUnlockSalawat}
              >
                <div
                  className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-all ${
                    isUnlockSalawat ? (isRtl ? 'right-7' : 'left-7') : (isRtl ? 'right-1' : 'left-1')
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-amber-200/70">
              <span className="text-[10px] text-gray-600">
                {lang === 'en' ? 'Works in background even when device is locked' : lang === 'tr' ? 'Cihaz kilitliyken bile arka planda çalışır' : lang === 'ur' ? 'موبائل مقفل ہونے پر بھی بیک گراؤنڈ میں کام کرتا ہے' : lang === 'fr' ? 'Fonctionne en arrière-plan même appareil verrouillé' : 'تعمل في الخلفية حتى عندما يكون الجوال مغلقاً والتطبيق مقفلاً'}
              </span>
              <button
                type="button"
                onClick={async () => {
                  setIsTestingUnlock(true);
                  await testNativeUnlockSalawat();
                  setTimeout(() => setIsTestingUnlock(false), 3000);
                }}
                disabled={isTestingUnlock}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-[#123B2A] hover:bg-[#0B5B43] text-white flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <span>🔊</span>
                <span>{isTestingUnlock ? t('voice_speaking', 'جاري النطق...') : t('test_voice', 'تجربة الصوت')}</span>
              </button>
            </div>
          </div>

          {/* Main Master Switch Card */}
          <div
            className={`p-4 rounded-2xl border transition-all ${
              settings.enabled
                ? 'bg-emerald-500/10 border-emerald-500/40'
                : 'bg-black/5 border-black/10'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{settings.enabled ? '🟢' : '⚪'}</span>
                <div>
                  <h3 className="font-bold text-sm text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                    {t('auto_athkar_enabled', 'تشغيل الأذكار التلقائية')}
                  </h3>
                  <p className="text-xs opacity-75 mt-0.5">
                    {settings.enabled
                      ? `${t('every_mins', 'كل')} ${settings.intervalMinutes} ${t('minute', 'دقيقة')}`
                      : (lang === 'en' ? 'Alerts paused' : lang === 'tr' ? 'Uyarılar duraklatıldı' : lang === 'ur' ? 'یاد دہانی رکی ہوئی ہے' : lang === 'fr' ? 'Alertes en pause' : 'المنبه متوقف')}
                  </p>
                </div>
              </div>

              {/* Switch button */}
              <button
                type="button"
                onClick={async () => {
                  const nextVal = !settings.enabled;
                  if (nextVal) {
                    await requestNotificationPermission();
                  }
                  onUpdateSettings({ enabled: nextVal });
                }}
                className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer ${
                  settings.enabled ? 'bg-[#0B5B43]' : 'bg-gray-300'
                }`}
                role="switch"
                aria-checked={settings.enabled}
              >
                <div
                  className={`absolute top-1 w-6 h-6 rounded-full bg-white shadow-md transition-all ${
                    settings.enabled ? (isRtl ? 'right-7' : 'left-7') : (isRtl ? 'right-1' : 'left-1')
                  }`}
                />
              </button>
            </div>

            {/* Background Notification Status Banner */}
            {settings.enabled && (
              <div className="mt-3 pt-2.5 border-t border-emerald-500/20 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[#0B5B43] font-bold">
                  <span className="flex items-center gap-1.5">
                    <span>🔔</span>
                    <span>{t('sound_alert', 'التنبيهات تعمل بالصوت في الخلفية')}</span>
                  </span>
                  <span className="bg-emerald-600/15 text-[#0B5B43] px-2 py-0.5 rounded-full text-[10px] font-extrabold">
                    ✓ {t('active', 'نشط')}
                  </span>
                </div>

                {/* Instant 5-sec Test Button with Countdown */}
                <button
                  type="button"
                  onClick={handleTriggerTest5Sec}
                  disabled={testActive}
                  className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 border cursor-pointer active:scale-98 ${
                    testActive
                      ? 'bg-amber-500 text-white border-amber-600 shadow-md animate-pulse'
                      : 'bg-emerald-600/15 hover:bg-emerald-600/25 text-[#0B5B43] border-emerald-500/40'
                  }`}
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  {testActive ? (
                    <span className="flex items-center gap-1.5">
                      <span>⏳</span>
                      <span><strong>{testCountdown}</strong> {t('second', 'ثوانٍ')}</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5">
                      <span>🔔</span>
                      <span>{t('test_5s', 'تجربة إشعار وصوت ذكر بعد 5 ثوانٍ')}</span>
                    </span>
                  )}
                </button>

                {/* Background & Auto-Start Helper Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleBatteryClick}
                    className="py-2 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 active:scale-95 active:bg-emerald-900 text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer touch-manipulation select-none"
                  >
                    🔋 {t('battery_exemption', 'استثناء البطارية')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoStartClick}
                    className="py-2 px-2.5 rounded-lg bg-[#123B2A] hover:bg-[#0e2c20] active:scale-95 active:bg-[#091e15] text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm transition-all cursor-pointer touch-manipulation select-none"
                  >
                    🚀 {t('autostart_perm', 'التشغيل التلقائي')}
                  </button>
                </div>

                {btnFeedback && (
                  <div className="mt-2 p-2 rounded-lg bg-white/90 border border-emerald-400 text-[#0B5B43] text-[11px] font-bold text-center animate-fade-in shadow-xs">
                    {btnFeedback}
                  </div>
                )}
              </div>
            )}
          </div>

          {activeTab === 'settings' && (
            <>
              {/* Interval Selection Card */}
              <div className="bg-white rounded-2xl p-4 border border-[#C8A85B]/30 shadow-xs space-y-3">
                <label className="block text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  ⏱️ {t('repeat_every', 'تكرار التنبيه كل:')}
                </label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {ATHKAR_INTERVALS.map((item) => {
                    const isSelected = settings.intervalMinutes === item.minutes;
                    return (
                      <button
                        key={item.minutes}
                        type="button"
                        onClick={() => onUpdateSettings({ intervalMinutes: item.minutes })}
                        className={`p-2.5 rounded-xl text-xs font-bold transition-all text-center border cursor-pointer ${
                          isSelected
                            ? 'bg-[#123B2A] text-[#C8A85B] border-[#123B2A] shadow-xs'
                            : 'bg-[#FBF8EF] text-[#123B2A] border-[#C8A85B]/30 hover:bg-[#C8A85B]/15'
                        }`}
                        style={{ fontFamily: "'Tajawal', sans-serif" }}
                      >
                        {getLocalizedAthkarIntervalLabel(item.minutes, lang)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Athkar Section */}
              <div className="bg-white rounded-2xl p-4 border border-[#C8A85B]/30 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                    📿 {t('tab_athkar_salawat', 'الأذكار وتكرار الصلاة على النبي ﷺ')}
                  </label>
                  <span className="text-[11px] text-[#0B5B43] font-bold">
                    {activeThikrIds.length} / {VOICE_ATHKAR_LIST.length} {lang === 'en' ? 'active' : lang === 'tr' ? 'etkin' : lang === 'ur' ? 'فعال' : lang === 'fr' ? 'actifs' : 'مفعلة'}
                  </span>
                </div>

                {/* Prominent Banner for Alternating Salawat */}
                <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-500/15 via-[#C8A85B]/15 to-emerald-500/15 border border-emerald-500/40 flex items-center justify-between gap-2.5 shadow-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">💚</span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                          {lang === 'en' ? 'Blessings on Prophet ﷺ:' : lang === 'tr' ? 'Peygamber Efendimize Salavat ﷺ:' : lang === 'ur' ? 'درود شریف ﷺ:' : lang === 'fr' ? 'Salawat sur le Prophète ﷺ :' : 'الصلاة على النبي ﷺ:'}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-700 text-white">
                          {lang === 'en' ? 'Repeats between every thikr ✓' : lang === 'tr' ? 'Her zikir arasında tekrarlanır ✓' : lang === 'ur' ? 'ہر ذکر کے درمیان دہرایا جاتا ہے ✓' : lang === 'fr' ? 'Répété entre chaque invocation ✓' : 'تتكرر بين كل ذكر والآخر ✓'}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#0B5B43] truncate mt-0.5" style={{ fontFamily: "'Amiri', serif" }}>
                        «صَلِّ عَلَى النَّبِيِّ مُحَمَّد ﷺ»
                      </p>
                      {lang !== 'ar' && (
                        <p className="text-[10px] text-gray-600 truncate">
                          {getLocalizedThikr(salawatThikr, lang).meaning}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTestThikr(salawatThikr)}
                    disabled={isSpeaking}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#123B2A] text-[#C8A85B] hover:bg-[#0B5B43] transition-colors flex items-center gap-1 cursor-pointer shrink-0 shadow-xs disabled:opacity-50"
                    title={lang === 'en' ? 'Listen to Salawat' : lang === 'tr' ? 'Salavatı dinle' : lang === 'ur' ? 'درود شریف سنیں' : lang === 'fr' ? 'Écouter les Salawat' : 'استمع لصوت الصلاة على النبي'}
                  >
                    <span>🔊</span>
                    <span>{lang === 'en' ? 'Listen' : lang === 'tr' ? 'Dinle' : lang === 'ur' ? 'سنیں' : lang === 'fr' ? 'Écouter' : 'استماع'}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {VOICE_ATHKAR_LIST.map((thikr) => {
                    const isActive = activeThikrIds.includes(thikr.id);
                    const loc = getLocalizedThikr(thikr, lang);
                    return (
                      <div
                        key={thikr.id}
                        className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-2.5 ${
                          isActive
                            ? 'bg-[#123B2A]/5 border-[#C8A85B] shadow-xs'
                            : 'bg-black/5 border-transparent opacity-60'
                        }`}
                      >
                        {/* Checkbox and Text */}
                        <button
                          type="button"
                          onClick={() => handleToggleThikr(thikr.id)}
                          className="flex items-center gap-2.5 flex-1 text-right cursor-pointer min-w-0"
                        >
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                              isActive
                                ? 'bg-[#123B2A] text-[#C8A85B]'
                                : 'bg-gray-200 text-transparent'
                            }`}
                          >
                            ✓
                          </span>
                          <div className="flex-1 min-w-0">
                            <span
                              className="font-bold text-sm text-[#123B2A] leading-relaxed block"
                              style={{ fontFamily: "'Amiri', serif" }}
                              dir="rtl"
                            >
                              • {thikr.textDisplay}
                            </span>
                            {lang !== 'ar' && (
                              <span className="text-[11px] text-gray-600 block mt-0.5 font-normal" dir={isRtl ? 'rtl' : 'ltr'}>
                                {loc.meaning}
                              </span>
                            )}
                            {thikr.id === 'salawat-nabi' && (
                              <span className="inline-block mt-0.5 text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-emerald-600/15 text-[#0B5B43]">
                                {lang === 'en' ? '💚 Periodically repeats between every thikr' : lang === 'tr' ? '💚 Her zikir arasında periyodik olarak tekrarlanır' : lang === 'ur' ? '💚 ہر ذکر کے درمیان باقاعدگی سے دہرایا جاتا ہے' : lang === 'fr' ? '💚 Répété périodiquement entre chaque invocation' : '💚 يتكرر دورياً بين كل ذكر وآخر'}
                              </span>
                            )}
                          </div>
                        </button>

                        {/* Test Male Voice Button */}
                        <button
                          type="button"
                          onClick={() => onTestThikr(thikr)}
                          disabled={isSpeaking}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#C8A85B]/20 text-[#123B2A] hover:bg-[#C8A85B]/35 transition-colors flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                          style={{ fontFamily: "'Tajawal', sans-serif" }}
                          title={lang === 'en' ? 'Listen to voice' : lang === 'tr' ? 'Sesi dinle' : lang === 'ur' ? 'آواز سنیں' : lang === 'fr' ? 'Écouter la voix' : 'استمع لصوت الرجل'}
                        >
                          <span>🔊</span>
                          <span>{lang === 'en' ? 'Listen' : lang === 'tr' ? 'Dinle' : lang === 'ur' ? 'سنیں' : lang === 'fr' ? 'Écouter' : 'استماع'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Volume & Chime Settings */}
              <div className="bg-white rounded-2xl p-4 border border-[#C8A85B]/30 shadow-xs space-y-4">
                {/* Voice Gender Info */}
                <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">🎙️</span>
                    <div>
                      <span className="text-xs font-bold text-[#123B2A] block" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                        {lang === 'en' ? 'Voice of Athkar:' : lang === 'tr' ? 'Zikir Sesi:' : lang === 'ur' ? 'اذکار کی آواز:' : lang === 'fr' ? 'Voix des invocations :' : 'صوت الأذكار:'}
                      </span>
                      <span className="text-[11px] text-[#0B5B43] font-bold">
                        {lang === 'en' ? 'Reverent male voice (clear, calm and uninterrupted)' : lang === 'tr' ? 'Vakur erkek sesi (akıcı, sakin ve kesintisiz)' : lang === 'ur' ? 'باوقار مردانہ آواز (فصیح، پرسکون اور مسلسل)' : lang === 'fr' ? 'Voix masculine apaisante (claire, calme et fluide)' : 'صوت رجل وقور (فصيح وهادئ بدون تقطيع)'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#123B2A]/10 text-[#123B2A]">
                    {lang === 'en' ? 'Male ✓' : lang === 'tr' ? 'Erkek ✓' : lang === 'ur' ? 'مرد ✓' : lang === 'fr' ? 'Homme ✓' : 'رجل ✓'}
                  </span>
                </div>

                {/* Volume Slider */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                      🔊 {lang === 'en' ? 'Athkar volume level:' : lang === 'tr' ? 'Zikir ses seviyesi:' : lang === 'ur' ? 'ذکر کی آواز کی سطح:' : lang === 'fr' ? 'Niveau sonore des invocations :' : 'مستوى صوت الذكر:'}
                    </span>
                    <span className="text-xs font-bold text-[#C8A85B]">
                      {Math.round(settings.volume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={settings.volume}
                    onChange={(e) => onUpdateSettings({ volume: parseFloat(e.target.value) })}
                    className="w-full accent-[#123B2A] cursor-pointer"
                  />
                </div>

                {/* Chime toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                  <div className="flex items-center gap-2">
                    <span>🎵</span>
                    <span className="text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                      {lang === 'en' ? 'Gentle chime before thikr' : lang === 'tr' ? 'Zikirden önce hafif uyarı sesi' : lang === 'ur' ? 'ذکر سے پہلے دھیمی گھنٹی' : lang === 'fr' ? 'Carillon doux avant l’invocation' : 'نغمة تنبيه هادئة قبل الذكر'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ playChime: !settings.playChime })}
                    className={`w-10 h-6 rounded-full transition-colors relative cursor-pointer ${
                      settings.playChime ? 'bg-[#0B5B43]' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-all absolute top-1 ${
                        settings.playChime ? (isRtl ? 'right-5' : 'left-5') : (isRtl ? 'right-1' : 'left-1')
                      }`}
                    />
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'list' && (
            <div className="space-y-3">
              {/* Highlight Informative Banner */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-[#C8A85B]/20 to-emerald-500/15 border border-emerald-500/40 text-center space-y-1 shadow-xs">
                <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  <span>💚</span>
                  <span>{lang === 'en' ? 'Blessed repetition: Salawat upon the Prophet ﷺ alternates between every thikr' : lang === 'tr' ? 'Mübarek tekrar: Peygamber Efendimize Salavat her zikir arasında tekrarlanır' : lang === 'ur' ? 'مبارک تکرار: ہر ذکر کے درمیان درود شریف ﷺ کا ورد' : lang === 'fr' ? 'Répétition bénie : Les Salawat sur le Prophète ﷺ alternent entre chaque invocation' : 'تكرار مبارك: الصلاة على النبي ﷺ تتكرر بين كل ذكر والآخر'}</span>
                  <span>💚</span>
                </div>
                <p className="text-[11px] text-[#0B5B43] font-semibold leading-relaxed">
                  {lang === 'en' ? 'The thikr is recited, then followed next time by: "Send blessings on Prophet Muhammad ﷺ" in a dignified male voice' : lang === 'tr' ? 'Zikir okunur, ardından vakur bir erkek sesiyle: "Peygamberimiz Hz. Muhammed’e salavat getir" takip eder' : lang === 'ur' ? 'ذکر تلاوت ہوتا ہے، پھر اگلی بار باوقار مردانہ آواز میں درود شریف کا ورد ہوتا ہے' : lang === 'fr' ? 'L’invocation est récitée, puis suivie la fois suivante par les Salawat sur le Prophète Muhammad ﷺ' : 'ينطق الذكر ثم يتبعه في المرة التالية نطق: «صَلِّ عَلَى النَّبِيِّ مُحَمَّد ﷺ» بصوت رجل وقور'}
                </p>
              </div>

              {nonSalawatAthkar.map((thikr, idx) => {
                const loc = getLocalizedThikr(thikr, lang);
                return (
                  <div key={thikr.id} className="space-y-2.5">
                    {/* Primary Thikr Card */}
                    <div className="bg-white p-4 rounded-2xl border border-[#C8A85B]/30 shadow-xs flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#123B2A]/10 text-[#123B2A]">
                            {loc.categoryName}
                          </span>
                          <span className="text-[10px] font-semibold text-gray-400">
                            {lang === 'en' ? `Thikr #${idx + 1}` : lang === 'tr' ? `Zikir #${idx + 1}` : lang === 'ur' ? `ذکر #${idx + 1}` : lang === 'fr' ? `Invocation #${idx + 1}` : `ذكر #${idx + 1}`}
                          </span>
                        </div>
                        <p
                          className="text-base font-bold text-[#123B2A] leading-relaxed"
                          style={{ fontFamily: "'Amiri', serif" }}
                          dir="rtl"
                        >
                          {thikr.textDisplay}
                        </p>
                        {lang !== 'ar' && (
                          <p className="text-xs text-gray-600 mt-1 font-medium" dir={isRtl ? 'rtl' : 'ltr'}>
                            {loc.meaning}
                          </p>
                        )}
                        <p className="text-[11px] opacity-70 mt-1" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                          {loc.virtue}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onTestThikr(thikr)}
                        className="p-3 rounded-xl bg-[#123B2A] text-[#C8A85B] hover:bg-[#0B5B43] transition-all flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 flex-shrink-0"
                        title={lang === 'en' ? 'Listen to this thikr' : lang === 'tr' ? 'Bu zikri dinle' : lang === 'ur' ? 'یہ ذکر سنیں' : lang === 'fr' ? 'Écouter cette invocation' : 'استمع لنطق هذا الذكر'}
                      >
                        <span>🔊</span>
                        <span className="text-xs font-bold hidden sm:inline" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                          {lang === 'en' ? 'Listen' : lang === 'tr' ? 'Dinle' : lang === 'ur' ? 'سنیں' : lang === 'fr' ? 'Écouter' : 'استمع'}
                        </span>
                      </button>
                    </div>

                    {/* Interleaved Repeating Salawat Card */}
                    <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-emerald-50/90 border border-emerald-400/50 shadow-xs">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <span className="text-xl shrink-0">💚</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-700 text-white">
                              {lang === 'en' ? 'Repeats between every thikr ✓' : lang === 'tr' ? 'Her zikir arasında tekrarlanır ✓' : lang === 'ur' ? 'ہر ذکر کے درمیان دہرایا جاتا ہے ✓' : lang === 'fr' ? 'Répété entre chaque invocation ✓' : 'تتكرر بين كل ذكر والآخر ✓'}
                            </span>
                          </div>
                          <p
                            className="text-sm font-bold text-emerald-950 truncate"
                            style={{ fontFamily: "'Amiri', serif" }}
                            dir="rtl"
                          >
                            {salawatThikr.textDisplay}
                          </p>
                          {lang !== 'ar' && (
                            <p className="text-[11px] text-gray-600 truncate">
                              {getLocalizedThikr(salawatThikr, lang).meaning}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onTestThikr(salawatThikr)}
                        className="p-2 px-3 rounded-xl bg-emerald-800 text-[#C8A85B] hover:bg-emerald-900 transition-all flex items-center gap-1 shadow-xs cursor-pointer active:scale-95 flex-shrink-0"
                        title={lang === 'en' ? 'Listen to Salawat' : lang === 'tr' ? 'Salavatı dinle' : lang === 'ur' ? 'درود شریف سنیں' : lang === 'fr' ? 'Écouter les Salawat' : 'استمع لنطق الصلاة على النبي'}
                      >
                        <span>🔊</span>
                        <span className="text-xs font-bold" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                          {lang === 'en' ? 'Listen' : lang === 'tr' ? 'Dinle' : lang === 'ur' ? 'سنیں' : lang === 'fr' ? 'Écouter' : 'استمع'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <footer
          className="p-4 border-t border-[#C8A85B]/30 flex items-center justify-between gap-3 bg-white shrink-0"
        >
          {/* Quick Test Pronunciation Button */}
          <button
            type="button"
            onClick={() => onTestThikr()}
            disabled={isSpeaking}
            className="flex-1 py-3 px-4 rounded-2xl font-bold text-xs md:text-sm flex items-center justify-center gap-2 bg-[#C8A85B] text-[#123B2A] hover:bg-[#d4b66d] disabled:opacity-50 transition-all shadow-md active:scale-95 cursor-pointer"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            <span>{isSpeaking ? `🔊 ${t('voice_speaking', 'جاري النطق...')}` : `🎙️ ${t('test_voice', 'تجربة نطق ذكر الآن')}`}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="py-3 px-6 rounded-2xl font-bold text-xs md:text-sm bg-[#123B2A] text-white hover:bg-[#0B5B43] transition-all shadow-xs cursor-pointer active:scale-95"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            {t('save', 'حفظ وإغلاق')}
          </button>
        </footer>
      </div>
    </div>
  );
}
