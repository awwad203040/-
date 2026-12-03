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
  const { t, isRtl, lang } = useTranslation();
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
        await downloadAndInstallNativeUpdate('https://awwad2030.vercel.app/Anis-AlMihrab.apk');
      } catch {
        window.open('https://awwad2030.vercel.app/Anis-AlMihrab.apk', '_system');
      } finally {
        setTimeout(() => setIsDownloadingApk(false), 3000);
      }
    } else {
      window.location.href = 'https://awwad2030.vercel.app/Anis-AlMihrab.apk';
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
              alt="أنيس المحراب"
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
                  {lang === 'en'
                    ? 'One-Click Instant Install (Official WebAPK)'
                    : lang === 'tr'
                    ? 'Tek Tıkla Anında Kurulum (Resmi WebAPK)'
                    : lang === 'ur'
                    ? 'ایک کلک میں فوری انسٹال (آفیشل WebAPK)'
                    : lang === 'fr'
                    ? 'Installation instantanée en un clic (WebAPK officiel)'
                    : 'التثبيت الفوري بنقرة واحدة (WebAPK الرسمي)'}
                </h3>
              </div>
              <p className="text-xs leading-relaxed opacity-85" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {lang === 'en'
                  ? 'Your mobile browser automatically installs Anis Al-Mihrab to your app drawer just like any official app, preserving all your reading progress and settings without needing APK downloads.'
                  : lang === 'tr'
                  ? 'Mobil tarayıcınız, Enîsü’l-Mihrâb uygulamasını cihazınızın uygulama çekmecesine otomatik olarak yükler; okuma ilerlemeniz ve ayarlarınız korunur, APK indirmenize gerek kalmaz.'
                  : lang === 'ur'
                  ? 'آپ کا موبائل براؤزر خودکار طور پر انیس المحراب کو آپ کے آلے میں باقاعدہ ایپ کی طرح انسٹال کر دیتا ہے، جس سے آپ کے تمام صفحات اور ترتیبات محفوظ رہتی ہیں۔'
                  : lang === 'fr'
                  ? 'Votre navigateur mobile installe automatiquement Anis Al-Mihrab sur votre téléphone comme une application officielle, en conservant toute votre progression et vos paramètres.'
                  : 'يقوم متصفح هاتفك تلقائياً بتثبيت تطبيق أنيس المحراب في قائمة التطبيقات على شاشة جهازك كأي تطبيق رسمي، مع حفظ كافة صفحاتك وإعداداتك وتحديثاتها التلقائية، وبدون الحاجة لتنزيل ملفات APK.'}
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
                      <span>{lang === 'en' ? 'Updating app and preserving your settings...' : lang === 'tr' ? 'Uygulama güncelleniyor ve ayarlarınız korunuyor...' : lang === 'ur' ? 'ایپ اپ ڈیٹ ہو رہی ہے اور سیٹنگز محفوظ کی جا رہی ہیں...' : lang === 'fr' ? 'Mise à jour et préservation de vos paramètres...' : 'جاري تحديث التطبيق وحفظ إعداداتك...'}</span>
                    </>
                  ) : updateSuccess ? (
                    <>
                      <span className="text-xl">✅</span>
                      <span>{lang === 'en' ? 'Updated successfully! Activating...' : lang === 'tr' ? 'Başarıyla güncellendi! Etkinleştiriliyor...' : lang === 'ur' ? 'کامیابی سے اپ ڈیٹ ہو گیا! فعال کیا جا رہا ہے...' : lang === 'fr' ? 'Mis à jour avec succès ! Activation...' : 'تم التحديث بنجاح! جاري التنشيط...'}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-xl">🔄</span>
                      <span>{lang === 'en' ? 'Update App Instantly Now (Latest Version)' : lang === 'tr' ? 'Uygulamayı Hemen Güncelle (Son Sürüm)' : lang === 'ur' ? 'ابھی فوری ایپ اپ ڈیٹ کریں (تازہ ترین ورژن)' : lang === 'fr' ? 'Mettre à jour maintenant (Dernière version)' : 'تحديث التطبيق الفوري الآن (آخر إصدار)'}</span>
                    </>
                  )}
                </button>

                {/* 100% Settings Preserved Reassurance */}
                <div className="p-3.5 rounded-2xl bg-[#C8A85B]/15 border border-[#C8A85B]/40 text-xs text-[#123B2A] space-y-1">
                  <p className="font-bold flex items-center gap-1.5 text-[#123B2A]">
                    <span>🛡️</span>
                    <span>{lang === 'en' ? '100% Data Preservation Guarantee:' : lang === 'tr' ? '%100 Veri Koruma Garantisi:' : lang === 'ur' ? 'ڈیٹا کے مکمل تحفظ کی ضمانت (100%):' : lang === 'fr' ? 'Garantie de conservation à 100 % :' : 'ضمان الحفاظ التام على بياناتك (100%):'}</span>
                  </p>
                  <p className="text-[11px] leading-relaxed opacity-90 pr-1">
                    {lang === 'en'
                      ? 'Your current reading position, Khatmah progress, audio repeat settings, selected reciter, prayer times, and accessibility features are completely preserved and never affected by updates.'
                      : lang === 'tr'
                      ? 'Mevcut okuma yeriniz, hatim işaretiniz, tekrar ayarlarınız, seçilen kâri, namaz vakitleri ve görme engelli özellikleri tamamen korunur ve güncellemelerden asla etkilenmez.'
                      : lang === 'ur'
                      ? 'آپ کا موجودہ تلاوت کا مقام، ختمِ قرآن کا نشان، تکرار کی ترتیبات، قاری کا انتخاب، نماز کے اوقات اور نابینا افراد کی خصوصیات مکمل طور پر محفوظ ہیں اور اپ ڈیٹ سے ہرگز متاثر نہیں ہوتیں۔'
                      : lang === 'fr'
                      ? 'Votre position de lecture, votre Khatmah, vos réglages audio, votre récitateur, les horaires de prière et l’accessibilité restent intacts après chaque mise à jour.'
                      : 'موضع قراءتك الحالي، علامة الختمة، إعدادات التكرار، واختيار القارئ ومواقيت الصلاة ومميزات المكفوفين محفوظة بالكامل ولا تتأثر بالتحديث مطلقاً.'}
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
                  <span>{lang === 'en' ? 'Install Anis Al-Mihrab Instantly on Phone' : lang === 'tr' ? 'Enîsü’l-Mihrâb’ı Telefona Anında Yükle' : lang === 'ur' ? 'فون پر انیس المحراب فوراً انسٹال کریں' : lang === 'fr' ? 'Installer Anis Al-Mihrab sur le téléphone' : 'تثبيت تطبيق أنيس المحراب فورياً على الجوال'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleUpdateApp}
                  disabled={isUpdating}
                  className="w-full py-3 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 border border-[#C8A85B]/60 text-[#123B2A] bg-white hover:bg-[#C8A85B]/10 cursor-pointer transition shadow-xs"
                >
                  <span className="text-sm">🔄</span>
                  <span>{lang === 'en' ? 'Or update app data now' : lang === 'tr' ? 'Veya uygulama verilerini şimdi güncelle' : lang === 'ur' ? 'یا ابھی ایپ کا ڈیٹا اپ ڈیٹ کریں' : lang === 'fr' ? 'Ou mettre à jour les données maintenant' : 'أو تحديث بيانات التطبيق الفوري الآن'}</span>
                </button>
              </div>
            )}

            {/* Illustrated Instant Guide for Chrome / Samsung Browser */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50/40 border border-amber-300/80 text-xs text-[#123B2A] space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-950 text-sm">
                <span>💡</span>
                <span>{lang === 'en' ? 'How to install directly from browser:' : lang === 'tr' ? 'Tarayıcıdan doğrudan nasıl yüklenir:' : lang === 'ur' ? 'براؤزر سے براہِ راست انسٹال کرنے کا طریقہ:' : lang === 'fr' ? 'Comment installer depuis le navigateur :' : 'طريقة التثبيت الفوري من المتصفح مباشرة:'}</span>
              </div>
              <div className="space-y-1.5 text-xs text-amber-950/90 leading-relaxed pr-1">
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">1.</span>
                  <span>{lang === 'en' ? 'Tap browser menu (the three dots ⋮ at top corner of screen).' : lang === 'tr' ? 'Tarayıcı menüsüne dokunun (ekranın üst köşesindeki üç nokta ⋮).' : lang === 'ur' ? 'براؤزر مینو پر ٹیپ کریں (اسکرین کے کونے میں تین نقطے ⋮)۔' : lang === 'fr' ? 'Appuyez sur le menu du navigateur (les trois points ⋮ en haut).' : 'اضغط على قائمة المتصفح (نقاط الخيارات الثلاث ⋮ في أعلى زاوية الشاشة).'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">2.</span>
                  <span>{lang === 'en' ? 'Select "Install app" or "Add to Home screen" from the menu.' : lang === 'tr' ? 'Menüden "Uygulamayı yükle" veya "Ana ekrana ekle"yi seçin.' : lang === 'ur' ? 'مینو سے "ایپ انسٹال کریں" یا "ہوم اسکرین میں شامل کریں" منتخب کریں۔' : lang === 'fr' ? 'Sélectionnez « Installer l’application » ou « Ajouter à l’écran d’accueil ».' : 'اختر من القائمة: «تثبيت التطبيق» (Install app) أو «إضافة إلى الشاشة الرئيسية».'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-bold text-[#123B2A]">3.</span>
                  <span>{lang === 'en' ? 'The official Anis Al-Mihrab icon will be added to your home screen, working offline with all settings intact!' : lang === 'tr' ? 'Resmi Enîsü’l-Mihrâb simgesi ana ekranınıza eklenecek ve tüm ayarlarınız korunarak çevrimdışı çalışacaktır!' : lang === 'ur' ? 'انیس المحراب کا آفیشل آئیکن آپ کی ہوم اسکرین پر شامل ہو جائے گا اور تمام سیٹنگز کے ساتھ ہمیشہ کام کرے گا!' : lang === 'fr' ? 'L’icône officielle Anis Al-Mihrab sera ajoutée à votre écran d’accueil et fonctionnera hors ligne avec tous vos paramètres !' : 'سيتم تثبيت أيقونة أنيس المحراب الرسمية فوراً على جوالك، وتعمل معك دائماً مع حفظ كامل الإعدادات!'}</span>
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
                <span>{lang === 'en' ? 'Scan QR Code with Phone Camera for Direct Download' : lang === 'tr' ? 'Doğrudan İndirmek İçin QR Kodunu Kamera ile Tarayın' : lang === 'ur' ? 'براہِ راست ڈاؤن لوڈ کے لیے کیمرے سے بارکوڈ اسکین کریں' : lang === 'fr' ? 'Scannez le QR code pour télécharger directement' : 'امسح الباركود بكاميرا الجوال للتحميل المباشر'}</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {lang === 'en'
                  ? 'Point any mobile camera at this barcode to open the download page and start downloading immediately.'
                  : lang === 'tr'
                  ? 'İndirme sayfasını açmak ve indirmeyi hemen başlatmak için herhangi bir telefon kamerasını bu koda doğrultun.'
                  : lang === 'ur'
                  ? 'ڈاؤن لوڈ پیج کھولنے اور فوری ڈاؤن لوڈ شروع کرنے کے لیے کسی بھی موبائل کا کیمرہ اس بارکوڈ پر رکھیں۔'
                  : lang === 'fr'
                  ? 'Pointez l’appareil photo d’un téléphone sur ce QR code pour ouvrir la page et lancer le téléchargement.'
                  : 'وجّه كاميرا أي جوال نحو هذا الباركود ليفتح لك صفحة التحميل ويبدأ تنزيل التطبيق فوراً.'}
              </p>
            </div>

            {/* QR Code Container */}
            <div className="bg-white p-4 rounded-3xl border-2 border-[#C8A85B] shadow-md inline-block mx-auto">
              <img
                src="/noor-download-qr.png"
                alt={lang === 'en' ? 'Anis Al-Mihrab download QR code' : lang === 'tr' ? 'Enîsü’l-Mihrâb indirme QR kodu' : lang === 'ur' ? 'انیس المحراب ڈاؤن لوڈ کیو آر کوڈ' : lang === 'fr' ? 'QR code de téléchargement Anis Al-Mihrab' : 'باركود تحميل تطبيق أنيس المحراب'}
                className="w-56 h-56 mx-auto object-contain rounded-xl"
              />
              <div className="mt-2 text-[11px] font-bold text-[#123B2A]">
                أنيس المحراب - نور وهدى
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
                <span>{lang === 'en' ? 'Save QR code image to your device to share' : lang === 'tr' ? 'Paylaşmak için QR kod resmini cihaza kaydet' : lang === 'ur' ? 'شیئر کرنے کے لیے بارکوڈ تصویر ڈیوائس میں محفوظ کریں' : lang === 'fr' ? 'Enregistrer l’image QR sur votre appareil' : 'حفظ صورة الباركود في جهازك لمشاركتها'}</span>
              </a>

              <a
                href="/download"
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 rounded-2xl font-bold text-xs bg-white text-[#123B2A] border border-[#C8A85B]/50 hover:bg-[#C8A85B]/15 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>🔗</span>
                <span>{lang === 'en' ? 'Open direct download page' : lang === 'tr' ? 'Doğrudan indirme sayfasını aç' : lang === 'ur' ? 'براہِ راست ڈاؤن لوڈ کا صفحہ کھولیں' : lang === 'fr' ? 'Ouvrir la page de téléchargement directe' : 'فتح صفحة التحميل المباشرة'}</span>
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
                <span>{lang === 'en' ? 'Download Direct Android APK (.apk)' : lang === 'tr' ? 'Doğrudan Android APK (.apk) İndir' : lang === 'ur' ? 'براہِ راست اینڈرائیڈ APK (.apk) ڈاؤن لوڈ کریں' : lang === 'fr' ? 'Télécharger l’APK Android direct (.apk)' : 'تحميل ملف APK المباشر للأندرويد (.apk)'}</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {lang === 'en'
                  ? 'Official Android APK with high efficiency and background Athkar engine (16.7 MB).'
                  : lang === 'tr'
                  ? 'Arka planda zikir motoruyla çalışan yüksek verimli resmi Android APK (16.7 MB).'
                  : lang === 'ur'
                  ? 'بیک گراؤنڈ اذکار انجن کے ساتھ اعلیٰ کارکردگی کی حامل آفیشل اینڈرائیڈ APK (16.7 MB)۔'
                  : lang === 'fr'
                  ? 'APK Android officiel haute performance avec moteur d’invocations en arrière-plan (16,7 Mo).'
                  : 'ملف APK رسمي مجهز بأعلى كفاءة ويعمل مع محرك الأذكار في الخلفية (بحجم 16.7 ميجابايت).'}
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
                  <span>{lang === 'en' ? 'Downloading update and installing automatically...' : lang === 'tr' ? 'Güncelleme indiriliyor ve otomatik kuruluyor...' : lang === 'ur' ? 'اپ ڈیٹ ڈاؤن لوڈ ہو رہی ہے اور خودکار انسٹالیشن جاری ہے...' : lang === 'fr' ? 'Téléchargement et installation en cours...' : 'جاري تنزيل التحديث والتثبيت التلقائي...'}</span>
                </>
              ) : (
                <>
                  <span>📥</span>
                  <span>{t('download_apk_direct')}</span>
                </>
              )}
            </button>

            <div className="p-4 rounded-2xl bg-[#C8A85B]/15 border border-[#C8A85B]/40 text-xs text-[#123B2A] space-y-2">
              <p className="font-bold">{lang === 'en' ? 'How to install the APK file:' : lang === 'tr' ? 'APK dosyası nasıl kurulur:' : lang === 'ur' ? 'APK فائل انسٹال کرنے کا طریقہ:' : lang === 'fr' ? 'Comment installer le fichier APK :' : 'طريقة تثبيت ملف الـ APK:'}</p>
              <p>{lang === 'en' ? '1. Tap the download button above.' : lang === 'tr' ? '1. Yukarıdaki indirme butonuna dokunun.' : lang === 'ur' ? '1. اوپر دیے گئے ڈاؤن لوڈ بٹن پر کلک کریں۔' : lang === 'fr' ? '1. Appuyez sur le bouton de téléchargement ci-dessus.' : '1. اضغط على زر التحميل أعلاه.'}</p>
              <p>{lang === 'en' ? '2. Once downloaded, open the file and tap "Install" (you may need to allow install from this source).' : lang === 'tr' ? '2. İndirme tamamlandığında dosyayı açın ve "Yükle"ye dokunun (bu kaynaktan yüklemeye izin vermeniz istenebilir).' : lang === 'ur' ? '2. ڈاؤن لوڈ مکمل ہونے کے بعد فائل کھولیں اور "انسٹال" پر کلک کریں (نامعلوم ذرائع کی اجازت درکار ہو سکتی ہے)۔' : lang === 'fr' ? '2. Une fois téléchargé, ouvrez le fichier et appuyez sur « Installer » (autorisez cette source si demandé).' : '2. بعد اكتمال التنزيل، افتح الملف واضغط على «تثبيت» (قد يطلب منك السماح بالتثبيت من هذا المصدر).'}</p>
              <p>{lang === 'en' ? '3. The app will be installed and ready to use while preserving all your reading progress and settings.' : lang === 'tr' ? '3. Uygulama yüklenecek ve tüm okuma ilerlemeniz ile ayarlarınız korunarak kullanıma hazır olacaktır.' : lang === 'ur' ? '3. ایپ انسٹال ہو جائے گی اور آپ کے تمام کوائف و ترتیبات کے ساتھ فوری کام شروع کر دے گی۔' : lang === 'fr' ? '3. L’application sera installée en conservant toute votre progression et vos paramètres.' : '3. سيتم تثبيت التطبيق ويعمل مباشرة مع الحفاظ التام على تقدمك وإعداداتك.'}</p>
            </div>
          </div>
        )}

        {/* Tab 3: Developer / Gradle Project */}
        {activeTab === 'developer' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-white border border-[#C8A85B]/30 shadow-xs space-y-2">
              <h3 className="font-bold text-sm text-[#123B2A] flex items-center gap-2" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                <span>⚙️</span>
                <span>{lang === 'en' ? 'Native Android Project (Android Studio & Gradle)' : lang === 'tr' ? 'Yerel Android Projesi (Android Studio & Gradle)' : lang === 'ur' ? 'اصلی اینڈرائیڈ پروجیکٹ (اینڈرائیڈ اسٹوڈیو اور گریڈل)' : lang === 'fr' ? 'Projet Android natif (Android Studio & Gradle)' : 'مشروع أندرويد الأصيل (Android Studio & Gradle)'}</span>
              </h3>
              <p className="text-xs leading-relaxed opacity-80" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {lang === 'en'
                  ? 'A complete Android native project is available inside the android/ directory, compatible with Android Studio.'
                  : lang === 'tr'
                  ? 'android/ dizini içinde Android Studio ile uyumlu tam bir yerel Android projesi mevcuttur.'
                  : lang === 'ur'
                  ? 'android/ فولڈر کے اندر اینڈرائیڈ اسٹوڈیو سے مکمل مطابقت رکھنے والا پروجیکٹ تیار ہے۔'
                  : lang === 'fr'
                  ? 'Un projet Android natif complet compatible avec Android Studio est disponible dans le dossier android/.'
                  : 'تم بالفعل إنشاء مشروع أندرويد كامل داخل مجلد android/ متوافق مع Android Studio ومع كافة الصلاحيات.'}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-900 text-gray-100 text-xs font-mono rounded-xl space-y-1.5" dir="ltr">
              <p className="text-gray-400"># 1. Open project in Android Studio:</p>
              <p className="text-emerald-400">File &gt; Open &gt; scratch/noor-alquran/android</p>
              <p className="text-gray-400 mt-2"># 2. Or build APK from command line:</p>
              <p className="text-emerald-400">cd android &amp;&amp; ./gradlew assembleRelease</p>
              <p className="text-yellow-400">Anis-AlMihrab.apk</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
