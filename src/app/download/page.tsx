'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n';

export default function DownloadPage() {
  const { lang, isRtl } = useTranslation();
  const [downloadStarted, setDownloadStarted] = useState(false);
  const [countdown, setCountdown] = useState(2);

  const APK_DOWNLOAD_URL = 'https://github.com/awwad203040/awwad2030/raw/main/public/Anis-AlMihrab.apk';

  useEffect(() => {
    // Automatically trigger APK download after 1.5 seconds
    const timer = setTimeout(() => {
      setDownloadStarted(true);
      window.location.href = APK_DOWNLOAD_URL;
    }, 1500);

    const interval = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    // Hardware Back Button returns to Home page
    window.__handleHardwareBack = () => {
      window.location.href = '/';
      return true;
    };

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
      window.__handleHardwareBack = undefined;
    };
  }, []);

  const handleManualDownload = () => {
    setDownloadStarted(true);
    window.location.href = APK_DOWNLOAD_URL;
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 text-center select-none"
      style={{
        backgroundColor: '#0D281C',
        color: '#FBF8EF',
        fontFamily: "'Tajawal', sans-serif",
      }}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-md bg-[#123B2A] border-2 border-[#C8A85B] rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col items-center gap-5">
        {/* App Logo */}
        <div className="relative">
          <img
            src="/logo.png"
            alt={lang === 'en' ? 'Anis Al-Mihrab logo' : lang === 'tr' ? 'Enîsü’l-Mihrâb logosu' : lang === 'ur' ? 'لوگو انیس المحراب' : lang === 'fr' ? 'Logo Anis Al-Mihrab' : 'شعار أنيس المحراب - نور وهدى'}
            className="w-24 h-24 rounded-3xl border-3 border-[#C8A85B] shadow-xl object-cover"
          />
          <div className="absolute -bottom-2 -right-2 bg-[#C8A85B] text-[#123B2A] rounded-full p-1.5 shadow-md">
            <span className="text-sm">✨</span>
          </div>
        </div>

        {/* Title */}
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-[#F7EED8]" style={{ fontFamily: "'Amiri', serif" }}>
            {lang === 'en'
              ? 'Anis Al-Mihrab App'
              : lang === 'tr'
              ? 'Enîsü’l-Mihrâb Uygulaması'
              : lang === 'ur'
              ? 'تطبيق أَنِيس المِحْرَاب'
              : lang === 'fr'
              ? 'Application Anis Al-Mihrab'
              : 'تطبيق أَنِيس المِحْرَاب - نور وهدى'}
          </h1>
          <p className="text-xs text-[#C8A85B] font-medium">
            {lang === 'en'
              ? 'Holy Quran • Renowned Reciters • Background Voice Athkar'
              : lang === 'tr'
              ? 'Kur’an-ı Kerim • Meşhur Kâriler • Arka Planda Sesli Zikirler'
              : lang === 'ur'
              ? 'مصحف شریف • قراء کی تلاوت • بیک گراؤنڈ صوتی اذکار'
              : lang === 'fr'
              ? 'Saint Coran • Grands Récitateurs • Invocations vocales en arrière-plan'
              : 'المصحف الشريف • تلاوات المشايخ • الأذكار الصوتية في الخلفية'}
          </p>
        </div>

        {/* Download Status Alert */}
        <div className="w-full bg-black/30 border border-[#C8A85B]/30 rounded-2xl p-4 flex flex-col items-center gap-2">
          {downloadStarted ? (
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <span className="text-xl">✅</span>
              <span>
                {lang === 'en'
                  ? 'App download started now on your device!'
                  : lang === 'tr'
                  ? 'Uygulama indirmesi cihazınızda başladı!'
                  : lang === 'ur'
                  ? 'آپ کے موبائل پر ایپ کا ڈاؤن لوڈ شروع ہو چکا ہے!'
                  : lang === 'fr'
                  ? 'Le téléchargement de l’application a commencé sur votre appareil !'
                  : 'بدأ تنزيل التطبيق الآن على جوالك!'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[#C8A85B] font-bold text-sm animate-pulse">
              <div className="w-4 h-4 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin" />
              <span>
                {lang === 'en'
                  ? `Automatic download starting in (${countdown}) seconds...`
                  : lang === 'tr'
                  ? `Otomatik indirme (${countdown}) saniye içinde başlıyor...`
                  : lang === 'ur'
                  ? `خودکار ڈاؤن لوڈ (${countdown}) سیکنڈ میں شروع ہو رہا ہے...`
                  : lang === 'fr'
                  ? `Téléchargement automatique dans (${countdown}) secondes...`
                  : `جاري بدء التنزيل التلقائي خلال (${countdown}) ثوانٍ...`}
              </span>
            </div>
          )}
          <p className="text-[11px] text-white/70">
            {lang === 'en'
              ? 'Official updated APK file for Android devices'
              : lang === 'tr'
              ? 'Android cihazlar için güncel resmi APK dosyası'
              : lang === 'ur'
              ? 'اینڈرائیڈ آلات کے لیے آفیشل اپ ڈیٹ شدہ APK فائل'
              : lang === 'fr'
              ? 'Fichier APK officiel mis à jour pour les appareils Android'
              : 'ملف APK الرسمي المحدث لأجهزة الأندرويد'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="w-full space-y-3">
          <button
            type="button"
            onClick={handleManualDownload}
            className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-gradient-to-r from-[#C8A85B] via-[#dfc278] to-[#C8A85B] text-[#123B2A] hover:brightness-105 active:scale-98 transition shadow-lg cursor-pointer flex items-center justify-center gap-2"
          >
            <span className="text-lg">📥</span>
            <span>
              {lang === 'en'
                ? 'Click here if download does not start automatically'
                : lang === 'tr'
                ? 'İndirme otomatik başlamadıysa buraya tıklayın'
                : lang === 'ur'
                ? 'اگر خودکار ڈاؤن لوڈ شروع نہ ہو تو یہاں کلک کریں'
                : lang === 'fr'
                ? 'Cliquez ici si le téléchargement ne démarre pas automatiquement'
                : 'اضغط هنا إذا لم يبدأ التنزيل تلقائياً'}
            </span>
          </button>

          <Link
            href="/"
            className="w-full py-3 px-4 rounded-xl font-bold text-xs bg-white/10 hover:bg-white/15 text-white/90 border border-white/15 transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>📖</span>
            <span>
              {lang === 'en'
                ? 'Or browse app directly via browser'
                : lang === 'tr'
                ? 'Veya uygulamayı doğrudan tarayıcıda açın'
                : lang === 'ur'
                ? 'یا براؤزر کے ذریعے براہِ راست ایپ کھولیں'
                : lang === 'fr'
                ? 'Ou parcourir directement dans le navigateur'
                : 'أو تصفح التطبيق مباشرة عبر المتصفح'}
            </span>
          </Link>
        </div>

        {/* Easy 3-Step Guide */}
        <div className={`w-full bg-[#0D281C] p-4 rounded-2xl border border-white/10 ${isRtl ? 'text-right' : 'text-left'} space-y-2 text-xs`}>
          <p className="font-bold text-[#C8A85B] flex items-center gap-1.5">
            <span>📲</span>
            <span>
              {lang === 'en'
                ? 'Installation steps after download completes:'
                : lang === 'tr'
                ? 'İndirme tamamlandıktan sonra kurulum adımları:'
                : lang === 'ur'
                ? 'ڈاؤن لوڈ مکمل ہونے کے بعد انسٹالیشن کے مراحل:'
                : lang === 'fr'
                ? 'Étapes d’installation après le téléchargement :'
                : 'خطوات التثبيت بعد انتهاء التحميل:'}
            </span>
          </p>
          <div className="space-y-1.5 text-white/80 pr-1 text-[11px] leading-relaxed">
            <div className="flex items-start gap-2">
              <span className="font-bold text-[#C8A85B]">1.</span>
              <span>
                {lang === 'en'
                  ? 'Pull down notification bar and tap completed file: Anis-AlMihrab.apk.'
                  : lang === 'tr'
                  ? 'Bildirim çubuğunu aşağı kaydırın ve inen dosyaya dokunun: Anis-AlMihrab.apk.'
                  : lang === 'ur'
                  ? 'نوٹیفکیشن بار نیچے کھینچیں اور مکمل فائل پر کلک کریں: Anis-AlMihrab.apk۔'
                  : lang === 'fr'
                  ? 'Faites glisser la barre de notifications et appuyez sur : Anis-AlMihrab.apk.'
                  : 'اسحب شريط الإشعارات واضغط على الملف المكتمل: Anis-AlMihrab.apk.'}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold text-[#C8A85B]">2.</span>
              <span>
                {lang === 'en'
                  ? 'Tap "Install" then "Open".'
                  : lang === 'tr'
                  ? '"Yükle" ardından "Aç"a dokunun.'
                  : lang === 'ur'
                  ? '"انسٹال" اور پھر "اوپن" پر کلک کریں۔'
                  : lang === 'fr'
                  ? 'Appuyez sur « Installer » puis « Ouvrir ».'
                  : 'اضغط على «تثبيت» (Install) ثم «فتح» (Open).'}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="font-bold text-[#C8A85B]">3.</span>
              <span>
                {lang === 'en'
                  ? 'All your Quran reading progress is saved and background voice Athkar works automatically!'
                  : lang === 'tr'
                  ? 'Kur’an okuma ilerlemeniz korunacak ve arka planda sesli zikirler otomatik çalışacaktır!'
                  : lang === 'ur'
                  ? 'قرآن کریم میں آپ کی تمام پیشرفت محفوظ رہے گی اور بیک گراؤنڈ صوتی اذکار خودکار کام کریں گے!'
                  : lang === 'fr'
                  ? 'Votre progression de lecture est enregistrée et les invocations en arrière-plan fonctionnent automatiquement !'
                  : 'سيتم حفظ كل تقدمك في المصحف وتعمل الأذكار الصوتية في الخلفية تلقائياً!'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer Dedication */}
        <div className="text-[10px] text-white/40 pt-2 border-t border-white/10 w-full">
          {lang === 'en'
            ? 'Ongoing charity for my parents (may Allah have mercy on them) and for all Muslims'
            : lang === 'tr'
            ? 'Merhum anne-babam ve tüm Müslümanlar için sadaka-i cariyedir'
            : lang === 'ur'
            ? 'میرے والدین (اللہ ان پر رحم فرمائے) اور تمام مسلمانوں کے لیے صدقہ جاریہ'
            : lang === 'fr'
            ? 'Aumône continue pour mes parents (qu’Allah leur fasse miséricorde) et pour tous les musulmans'
            : 'صدقة جارية لوالديَّ رحمهما الله ولجميع المسلمين'}
        </div>
      </div>
    </div>
  );
}
