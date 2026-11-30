'use client';

import { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { forcePwaUpdate } from '@/components/PwaRegister';
import { downloadAndInstallNativeUpdate } from '@/lib/adhan-native-bridge';
import { useTranslation } from '@/lib/i18n';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallAppModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const { t, isRtl } = useTranslation();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [activeTab, setActiveTab] = useState<'pwa' | 'apk' | 'qr' | 'developer'>('pwa');
  const [showManualGuide, setShowManualGuide] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const [isDownloadingApk, setIsDownloadingApk] = useState(false);

  const handleDownloadApk = async () => {
    if (Capacitor.isNativePlatform()) {
      setIsDownloadingApk(true);
      try {
        await downloadAndInstallNativeUpdate('https://awwad2030.vercel.app/Noor-AlQuran.apk');
      } catch {
        window.open('https://awwad2030.vercel.app/Noor-AlQuran.apk', '_system');
      } finally {
        setTimeout(() => setIsDownloadingApk(false), 3000);
      }
    } else {
      window.location.href = 'https://awwad2030.vercel.app/Noor-AlQuran.apk';
    }
  };

  const handleUpdateApp = async () => {
    setIsUpdating(true);
    setUpdateSuccess(false);
    try {
      await forcePwaUpdate();
      setUpdateSuccess(true);
      setTimeout(() => {
        window.location.reload();
      }, 700);
    } catch {
      window.location.reload();
    }
  };

  useEffect(() => {
    // Detect if already running as standalone PWA
    if (typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choiceResult = await deferredPrompt.userChoice;
        if (choiceResult.outcome === 'accepted') {
          setIsInstalled(true);
        }
        setDeferredPrompt(null);
      } catch {
        setShowManualGuide(true);
      }
    } else {
      setShowManualGuide(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      style={{ backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(5px)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-lg my-auto rounded-3xl p-6 shadow-2xl overflow-y-auto border-2 border-[#C8A85B]/60 max-h-[88vh] sm:max-h-[90vh] flash-modal-window"
        style={{ backgroundColor: '#FBF8EF', color: '#17231D' }}
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#123B2A]/10 flash-modal-header">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="نور القرآن"
              className="w-14 h-14 rounded-2xl border-2 border-[#C8A85B]/50 shadow-md object-cover"
            />
            <div>
              <h2 className="text-xl font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {t('install_app_title')}
              </h2>
              <p className="text-xs opacity-70" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {t('install_app_sub')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full flex items-center justify-center text-lg hover:bg-black/5 text-[#17231D]/60 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tabs */}
        <div className="flex bg-[#123B2A]/8 p-1 rounded-2xl mt-4 mb-5 text-xs font-bold" style={{ fontFamily: "'Tajawal', sans-serif" }}>
          <button
            onClick={() => setActiveTab('pwa')}
            className={`flex-1 py-2 rounded-xl transition-all text-center cursor-pointer ${
              activeTab === 'pwa'
                ? 'bg-[#123B2A] text-[#C8A85B] shadow-sm'
                : 'text-[#123B2A] opacity-70 hover:opacity-100'
            }`}
          >
            {t('instant_install_tab')}
          </button>
          <button
            onClick={() => setActiveTab('qr')}
            className={`flex-1 py-2 rounded-xl transition-all text-center cursor-pointer ${
              activeTab === 'qr'
                ? 'bg-[#123B2A] text-[#C8A85B] shadow-sm'
                : 'text-[#123B2A] opacity-70 hover:opacity-100'
            }`}
          >
            {t('tab_qr_barcode')}
          </button>
          <button
            onClick={() => setActiveTab('apk')}
            className={`flex-1 py-2 rounded-xl transition-all text-center cursor-pointer ${
              activeTab === 'apk'
                ? 'bg-[#123B2A] text-[#C8A85B] shadow-sm'
                : 'text-[#123B2A] opacity-70 hover:opacity-100'
            }`}
          >
            {t('download_apk_tab_label')}
          </button>
          <button
            onClick={() => setActiveTab('developer')}
            className={`flex-1 py-2 rounded-xl transition-all text-center cursor-pointer ${
              activeTab === 'developer'
                ? 'bg-[#123B2A] text-[#C8A85B] shadow-sm'
                : 'text-[#123B2A] opacity-70 hover:opacity-100'
            }`}
          >
            {t('tab_developers')}
          </button>
        </div>

        {/* Tab 1: PWA / WebAPK (التثبيت الفوري) */}
        {activeTab === 'pwa' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#C8A85B]/30 shadow-xs">
              <div className="flex items-center gap-3 mb-2">
                <span className="text-2xl">⚡</span>
                <h3 className="font-bold text-sm text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  التثبيت الفوري بنقرة واحدة (WebAPK الرسمي)
                </h3>
              </div>
              <p className="text-xs leading-relaxed opacity-85" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                يقوم متصفح هاتفك تلقائياً بتثبيت تطبيق <strong>نور القرآن</strong> في قائمة التطبيقات على شاشة جهازك كأي تطبيق رسمي، مع حفظ كافة صفحاتك وإعداداتك وتحديثاتها التلقائية، وبدون الحاجة لتنزيل ملفات APK.
              </p>
            </div>

            {isInstalled ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl bg-emerald-50 text-emerald-850 border border-emerald-300 text-xs font-bold flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <span className="text-base text-emerald-600">✓</span>
                    <span className="text-emerald-900">{t('app_installed_status')}</span>
                  </span>
                  <span className="bg-emerald-600 text-white text-[10px] px-2.5 py-0.5 rounded-full font-normal">
                    {t('active_working_badge')}
                  </span>
                </div>

                {/* Instant Update Button */}
                <button
                  type="button"
                  onClick={handleUpdateApp}
                  disabled={isUpdating}
                  className="w-full py-4 px-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2.5 shadow-lg transition-transform active:scale-98 cursor-pointer bg-gradient-to-r from-[#123B2A] via-[#0E4933] to-[#123B2A] text-[#C8A85B] border-2 border-[#C8A85B] hover:brightness-110"
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  {isUpdating ? (
                    <>
                      <div className="w-5 h-5 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin" />
                      <span>جاري تحديث التطبيق وحفظ إعداداتك...</span>
                    </>
                  ) : updateSuccess ? (
                    <>
                      <span className="text-xl">✅</span>
                      <span>تم التحديث بنجاح! جاري التنشيط...</span>
                    </>
                  ) : (
                    <>
                      <span className="text-xl">🔄</span>
                      <span>تحديث التطبيق الفوري الآن (آخر إصدار)</span>
                    </>
                  )}
                </button>

                {/* 100% Settings Preserved Reassurance */}
                <div className="p-3.5 rounded-2xl bg-[#C8A85B]/15 border border-[#C8A85B]/40 text-xs text-[#123B2A] space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-[#123B2A]">
                    <span>🛡️</span>
                    <span>ضمان الحفاظ التام على بياناتك (100%):</span>
                  </p>
                  <p className="text-[11px] leading-relaxed opacity-90 pr-1">
                    موضع قراءتك الحالي، علامة الختمة، إعدادات التكرار، واختيار القارئ ومواقيت الصلاة ومميزات المكفوفين <strong>محفوظة بالكامل ولا تتأثر بالتحديث مطلقاً</strong>.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-98 cursor-pointer bg-gradient-to-r from-[#123B2A] via-[#0E4933] to-[#123B2A] text-[#C8A85B] border border-[#C8A85B]/50 hover:brightness-110"
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  <span className="text-xl">📲</span>
                  <span>تثبيت تطبيق نور القرآن فورياً على الجوال</span>
                </button>

                <button
                  type="button"
                  onClick={handleUpdateApp}
                  disabled={isUpdating}
                  className="w-full py-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 border border-[#C8A85B]/60 text-[#123B2A] bg-white hover:bg-[#C8A85B]/10 cursor-pointer transition shadow-xs"
                >
                  <span className="text-sm">🔄</span>
                  <span>أو تحديث بيانات التطبيق الفوري الآن</span>
                </button>
              </div>
            )}

            {/* Illustrated Instant Guide for Chrome / Samsung Browser */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/40 border border-amber-300/80 text-xs text-[#123B2A] space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-950 text-sm">
                <span>💡</span>
                <span>طريقة التثبيت الفوري من المتصفح مباشرة:</span>
              </div>
              <div className="space-y-1.5 text-xs text-amber-950/90 leading-relaxed pr-1">
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">1.</span>
                  <span>اضغط على قائمة المتصفح (نقاط الخيارات الثلاث <strong>⋮</strong> في أعلى زاوية الشاشة).</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">2.</span>
                  <span>اختر من القائمة: <strong>«تثبيت التطبيق» (Install app)</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">3.</span>
                  <span>سيتم تثبيت أيقونة نور القرآن الرسمية فوراً على جوالك، وتعمل معك دائماً مع حفظ كامل الإعدادات!</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: QR Code (باركود التحميل السريع بالكاميرا) */}
        {activeTab === 'qr' && (
          <div className="space-y-4 text-center">
            <div className="p-4 rounded-2xl bg-white border border-[#C8A85B]/30 shadow-xs space-y-1">
              <h3 className="font-bold text-sm text-[#123B2A] flex items-center justify-center gap-2" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                <span>📷</span>
                <span>امسح الباركود بكاميرا الجوال للتحميل المباشر</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                وجّه كاميرا أي جوال نحو هذا الباركود ليفتح لك صفحة التحميل ويبدأ تنزيل التطبيق فوراً.
              </p>
            </div>

            {/* QR Code Container */}
            <div className="bg-white p-4 rounded-3xl border-2 border-[#C8A85B] shadow-md inline-block mx-auto">
              <img
                src="/noor-download-qr.png"
                alt="باركود تحميل تطبيق نور القرآن"
                className="w-56 h-56 mx-auto object-contain rounded-xl"
              />
              <div className="mt-2 text-[11px] font-bold text-[#123B2A]">
                نور القرآن • Noor-AlQuran.apk
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col gap-2">
              <a
                href="/noor-download-qr.png"
                download="باركود_تطبيق_نور_القرآن.png"
                className="w-full py-3 rounded-2xl font-bold text-xs bg-[#123B2A] text-[#C8A85B] hover:bg-[#184e38] transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <span>💾</span>
                <span>حفظ صورة الباركود في جهازك لمشاركتها</span>
              </a>

              <a
                href="/download"
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-2xl font-bold text-xs bg-white text-[#123B2A] border border-[#C8A85B]/50 hover:bg-[#C8A85B]/15 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>🔗</span>
                <span>فتح صفحة التحميل المباشرة</span>
              </a>
            </div>
          </div>
        )}

        {/* Tab 3: Standalone APK */}
        {activeTab === 'apk' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#C8A85B]/30 shadow-xs space-y-2">
              <h3 className="font-bold text-sm text-[#123B2A] flex items-center gap-2" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                <span>📦</span>
                <span>تحميل ملف APK المباشر للأندرويد (.apk)</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                ملف APK رسمي مجهز بأعلى كفاءة ويعمل مع محرك الأذكار في الخلفية (بحجم 16.7 ميجابايت).
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadApk}
              disabled={isDownloadingApk}
              className="w-full py-4 rounded-2xl font-bold text-base flex items-center justify-center gap-2 shadow-md transition-transform active:scale-98 cursor-pointer text-center block"
              style={{
                backgroundColor: '#123B2A',
                color: '#C8A85B',
                fontFamily: "'Tajawal', sans-serif",
              }}
            >
              {isDownloadingApk ? (
                <>
                  <div className="w-5 h-5 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin" />
                  <span>جاري تنزيل التحديث والتثبيت التلقائي...</span>
                </>
              ) : (
                <>
                  <span>📥</span>
                  <span>{t('download_apk_direct')}</span>
                </>
              )}
            </button>

            <div className="p-4 rounded-2xl bg-[#C8A85B]/15 border border-[#C8A85B]/40 text-xs text-[#123B2A] space-y-2">
              <p className="font-bold">طريقة تثبيت ملف الـ APK:</p>
              <p>1. اضغط على زر التحميل أعلاه.</p>
              <p>2. بعد اكتمال التنزيل، افتح الملف واضغط على «تثبيت» (قد يطلب منك السماح بالتثبيت من هذا المصدر).</p>
              <p>3. سيتم تثبيت التطبيق ويعمل مباشرة مع الحفاظ التام على تقدمك وإعداداتك.</p>
            </div>
          </div>
        )}

        {/* Tab 3: Developer / Gradle Project */}
        {activeTab === 'developer' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#C8A85B]/30 shadow-xs space-y-2">
              <h3 className="font-bold text-sm text-[#123B2A] flex items-center gap-2" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                <span>⚙️</span>
                <span>مشروع أندرويد الأصيل (Android Studio & Gradle)</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                تم بالفعل إنشاء مشروع أندرويد كامل داخل مجلد <code>android/</code> متوافق مع Android Studio ومع كافة الصلاحيات.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-900 text-gray-100 text-xs font-mono rounded-xl space-y-1.5" dir="ltr">
              <p className="text-gray-400"># 1. Open project in Android Studio:</p>
              <p className="text-emerald-400">File &gt; Open &gt; scratch/noor-alquran/android</p>
              <p className="text-gray-400 mt-2"># 2. Or build APK from command line:</p>
              <p className="text-emerald-400">cd android &amp;&amp; ./gradlew assembleRelease</p>
              <p className="text-yellow-400">Noor-AlQuran.apk</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
