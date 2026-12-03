'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/i18n';

export default function PrivacyPolicyPage() {
  const { lang, isRtl, setLanguage } = useTranslation();

  const content = {
    ar: {
      title: 'سياسة الخصوصية — تطبيق أنيس المحراب - نور وهدى',
      subtitle: 'Privacy Policy — Anis Al-Mihrab Application',
      lastUpdated: 'آخر تحديث: نوفمبر 2026',
      introTitle: 'مقدمة والتزامنا بالخصوصية',
      introText:
        'تطبيق «أنيس المحراب - نور وهدى» (Anis Al-Mihrab) هو تطبيق إسلامي مجاني بالكامل خالي من الإعلانات، تم تطويره كـ صدقة جارية لخدمة كتاب الله عز وجل والمسلمين حول العالم. نؤكد التزامنا التام بحماية خصوصية وأمان مستخدمينا، وتوضيح كيفية التعامل مع أي بيانات.',
      dataTitle: 'جمع واستخدام البيانات (Data Collection)',
      dataHighlight: 'نحن لا نجمع أو نشارك أو نبيع أي بيانات شخصية أو معلومات تعريفية بالمستخدم نهائياً.',
      dataItems: [
        'تقدم القراءة والعلامات المرجعية: يتم تخزين موضع التوقف والعلامات المرجعية والأذكار محلياً فقط على جهاز المستخدم (Local Storage / IndexedDB) ولا تُرفع لأي خوادم خارجية.',
        'التلاوات بدون إنترنت: عند تحميل سور أو صفحات المصحف للقراءة بدون نت، تُحفظ الملفات على جهاز المستخدم فقط.',
      ],
      permsTitle: 'الأذونات المطلوبة والغرض منها (Permissions)',
      perms: [
        {
          name: '1. الاتصال بالإنترنت (INTERNET & ACCESS_NETWORK_STATE):',
          desc: 'يُستخدم حصراً لتحميل تلاوات القرآن الكريم من المصادر الرسمية المعتمدة، وبث إذاعات القرآن الكريم، وتنزيل صفحات المصحف.',
        },
        {
          name: '2. التشغيل في الخلفية (FOREGROUND_SERVICE & WAKE_LOCK):',
          desc: 'يُستخدم للسماح باستمرار الاستماع للتلاوة العطرة وإذاعات القرآن الكريم وأذكار الصباح والمساء عند قفل شاشة الهاتف أو الخروج من التطبيق.',
        },
        {
          name: '3. الإشعارات والمنبهات الدقيقة (POST_NOTIFICATIONS & SCHEDULE_EXACT_ALARM):',
          desc: 'يُستخدم لتنبيهات مواقيت الصلاة والأذان، وأذكار الصباح والمساء، والتذكير بالورد اليومي وقراءة سورة الكهف يوم الجمعة.',
        },
        {
          name: '4. الميكروفون (RECORD_AUDIO - اختياري):',
          desc: 'يُستخدم فقط عند تفعيل المساعد الصوتي للمكفوفين لنطق اسم السورة لتشغيلها بصوتك، أو في ميزة تصحيح التلاوة. لا يتم حفظ أو تسجيل أي صوت، وتتم المعالجة فورياً ولا تُخزن المقاطع الصوتية على أي خادم.',
        },
      ],
      childrenTitle: 'خصوصية الأطفال (Children’s Privacy)',
      childrenText:
        'تطبيق أنيس المحراب - نور وهدى آمن ومناسب لجميع الأعمار بما في ذلك الأطفال وجميع أفراد الأسرة، حيث لا يحتوي على أي إعلانات، ولا يجمع أي معلومات، ومتوافق تماماً مع سياسات حماية الأطفال (COPPA).',
      securityTitle: 'خدمات الطرف الثالث والأمان',
      securityText:
        'يعتمد التطبيق على خوادم ومصادر موثوقة ومفتوحة مثل خوادم مجمع الملك فهد لطباعة المصحف الشريف وQuran Foundation وEveryAyah لجلب التلاوات القرآنية وبيانات السور. جميع الاتصالات مشفرة ببروتوكول الأمان العالي (HTTPS).',
      contactTitle: 'التواصل والاستفسارات',
      contactText:
        'إذا كان لديك أي سؤال أو استفسار حول سياسة الخصوصية أو تطبيق أنيس المحراب، يسعدنا تواصلكم عبر البريد الإلكتروني:',
      backHome: 'العودة للصفحة الرئيسية للتطبيق',
    },
    en: {
      title: 'Privacy Policy — Anis Al-Mihrab App',
      subtitle: 'Privacy Policy & User Data Protection',
      lastUpdated: 'Last Updated: November 2026',
      introTitle: 'Introduction & Our Privacy Commitment',
      introText:
        'Anis Al-Mihrab is a 100% free Islamic app with absolutely no advertisements, developed as an ongoing charity (Sadaqah Jariyah) to serve the Holy Quran and Muslims worldwide. We are completely committed to protecting the privacy and security of our users and being fully transparent about data handling.',
      dataTitle: 'Data Collection & Usage',
      dataHighlight: 'We do not collect, share, track, or sell any personal data or personally identifiable information whatsoever.',
      dataItems: [
        'Reading Progress & Bookmarks: Your reading position, khatmah bookmark, and custom notes are stored locally only on your device (LocalStorage / IndexedDB) and are never uploaded to any external server.',
        'Offline Audio & Pages: When downloading Quran pages or audio recitations for offline usage, files are stored locally on your device only.',
      ],
      permsTitle: 'Requested Permissions & Purpose',
      perms: [
        {
          name: '1. Internet Access (INTERNET & ACCESS_NETWORK_STATE):',
          desc: 'Used solely to stream Holy Quran recitations from verified official sources, stream live Quran radio stations, and fetch Mushaf pages.',
        },
        {
          name: '2. Foreground Service & Background Audio (FOREGROUND_SERVICE & WAKE_LOCK):',
          desc: 'Used to enable continuous audio playback of Quran recitations, radio stations, and morning/evening Athkar when your screen is locked or while multitasking.',
        },
        {
          name: '3. Notifications & Exact Alarms (POST_NOTIFICATIONS & SCHEDULE_EXACT_ALARM):',
          desc: 'Used to schedule accurate Adhan prayer time notifications, morning and evening Athkar alerts, and Friday Surah Al-Kahf reminders.',
        },
        {
          name: '4. Microphone (RECORD_AUDIO - Optional):',
          desc: 'Used only when enabling the Blind Voice Assistant to search for Surahs with your voice or for recitation practice. Audio is processed on-device in real time; no recordings are stored or sent to remote servers.',
        },
      ],
      childrenTitle: 'Children’s Privacy (COPPA Compliant)',
      childrenText:
        'Noor Al-Quran is completely safe and suitable for all ages, including children and families. It contains no ads, collects no personal data, and complies fully with children’s online privacy standards.',
      securityTitle: 'Third-Party Services & Security',
      securityText:
        'The application relies on trusted, verified Islamic non-profit sources including King Fahd Complex for Printing the Holy Quran, Quran Foundation, and EveryAyah. All network communications are encrypted via secure HTTPS protocols.',
      contactTitle: 'Contact & Inquiries',
      contactText:
        'If you have any questions or feedback regarding this Privacy Policy or Noor Al-Quran, please contact us via email:',
      backHome: 'Return to Home Page',
    },
    ur: {
      title: 'رازداری کی پالیسی — انیس المحراب ایپ',
      subtitle: 'Privacy Policy — Anis Al-Mihrab Application',
      lastUpdated: 'آخری اپ ڈیٹ: نومبر 2026',
      introTitle: 'تعارف اور رازداری کا عزم',
      introText:
        '«انیس المحراب - نور و ہدیٰ» ایک مکمل طور پر مفت، اشتہارات سے پاک اسلامی ایپ ہے جو قرآن مجید اور دنیا بھر کے مسلمانوں کی خدمت کے لیے بطور صدقہ جاریہ بنائی گئی ہے۔ ہم اپنے صارفین کے ڈیٹا اور رازداری کے مکمل تحفظ کے پابند ہیں۔',
      dataTitle: 'ڈیٹا کا جمع اور استعمال',
      dataHighlight: 'ہم صارفین کا کوئی بھی ذاتی ڈیٹا، شناختی معلومات یا سرگرمی نہ تو جمع کرتے ہیں، نہ شیئر کرتے ہیں اور نہ ہی فروخت کرتے ہیں۔',
      dataItems: [
        'تلاوت کی پیشرفت اور نشانات: آپ کا تلاوت کا مقام، ختمِ قرآن کا نشان اور نوٹس صرف آپ کے موبائل کے اندر (Local Storage) محفوظ رہتے ہیں اور کسی بیرونی سرور پر نہیں بھیجے جاتے۔',
        'آف لائن تلاوت: بغیر انٹرنیٹ کے تلاوت کے لیے ڈاؤن لوڈ کی گئی فائلیں صرف آپ کے آلے میں محفوظ رہتی ہیں۔',
      ],
      permsTitle: 'مطلوبہ اجازتیں اور ان کا مقصد',
      perms: [
        {
          name: '1. انٹرنیٹ کنکشن (INTERNET & ACCESS_NETWORK_STATE):',
          desc: 'صرف معتمد ذرائع سے تلاوتِ قرآن ڈاؤن لوڈ کرنے، قرآن ریڈیو سننے اور صفحات لانے کے لیے استعمال ہوتا ہے۔',
        },
        {
          name: '2. بیک گراؤنڈ سروس (FOREGROUND_SERVICE & WAKE_LOCK):',
          desc: 'موبائل اسکرین مقفل ہونے پر بھی تلاوت، ریڈیو نشریات اور اذکار جاری رکھنے کے لیے ضروری ہے۔',
        },
        {
          name: '3. نوٹیفیکیشنز اور درست الارم (POST_NOTIFICATIONS & SCHEDULE_EXACT_ALARM):',
          desc: 'نماز کے اوقات، اذان کے الرٹس، صبح و شام کے اذکار اور جمعہ کے روز سورۃ الکہف کی یاد دہانی کے لیے۔',
        },
        {
          name: '4. مائیکروفون (RECORD_AUDIO - اختیاری):',
          desc: 'صرف نابینا افراد کے وائس اسسٹنٹ اور تلاوت کی مشق میں آواز پہچاننے کے لیے۔ کوئی بھی آڈیو ریکارڈ نہیں کی جاتی اور نہ ہی کسی سرور پر محفوظ ہوتی ہے۔',
        },
      ],
      childrenTitle: 'بچوں کی رازداری (Children’s Privacy)',
      childrenText:
        'أنيس المحراب ایپ ہر عمر کے افراد بشمول بچوں کے لیے محفوظ ہے، اس میں کوئی اشتہار نہیں اور یہ مکمل طور پر خاندانی اقدار اور بچوں کے تحفظ کے معیار کے مطابق ہے۔',
      securityTitle: 'تھرڈ پارٹی سروسز اور سیکیورٹی',
      securityText:
        'ایپ معتبر و مستند اسلامی اداروں جیسے مجمع الملک فہد لطباعۃ المصحف، قرآن فاؤنڈیشن اور EveryAyah کے اوپن سرورز سے استفادہ کرتی ہے۔ تمام تر مواصلات HTTPS کے ذریعے محفوظ ہیں۔',
      contactTitle: 'رابطہ اور استفسارات',
      contactText:
        'اگر آپ کا کوئی سوال یا رائے ہو تو بلا جھجھک ہمارے ای میل پر رابطہ فرمائیں:',
      backHome: 'مرکزی صفحہ پر واپس جائیں',
    },
    tr: {
      title: 'Gizlilik Politikası — Enîsü’l-Mihrâb Uygulaması',
      subtitle: 'Privacy Policy — Anis Al-Mihrab Application',
      lastUpdated: 'Son Güncelleme: Kasım 2026',
      introTitle: 'Giriş ve Gizlilik Taahhüdümüz',
      introText:
        '«Enîsü’l-Mihrâb», Kur’an-ı Kerim’e ve dünya Müslümanlarına hizmet amacıyla sadaka-i cariye olarak geliştirilmiş, tamamen ücretsiz ve reklamsız bir İslami uygulamadır. Kullanıcılarımızın gizliliğini ve güvenliğini korumayı en üst düzeyde taahhüt ediyoruz.',
      dataTitle: 'Veri Toplama ve Kullanımı',
      dataHighlight: 'Kullanıcılara ait hiçbir kişisel veri veya kimlik bilgisi kesinlikle toplanmaz, paylaşılmaz veya satılmaz.',
      dataItems: [
        'Okuma İlerlemesi ve Yer İmleri: Kaldığınız sayfa, hatim işareti ve notlarınız yalnızca cihazınızda (Local Storage / IndexedDB) saklanır ve hiçbir dış sunucuya yüklenmez.',
        'Çevrimdışı Tilavetler: Çevrimdışı okuma için indirilen Kur’an sayfaları ve ses dosyaları sadece kendi cihazınızda depolanır.',
      ],
      permsTitle: 'Gerekli İzinler ve Amaçları',
      perms: [
        {
          name: '1. İnternet Erişimi (INTERNET & ACCESS_NETWORK_STATE):',
          desc: 'Yalnızca resmi ve güvenilir kaynaklardan Kur’an tilavetlerini, canlı Kur’an radyolarını ve Mushaf sayfalarını indirmek için kullanılır.',
        },
        {
          name: '2. Arka Plan Hizmeti (FOREGROUND_SERVICE & WAKE_LOCK):',
          desc: 'Ekran kilitlendiğinde veya uygulamadan çıkıldığında Kur’an tilavetinin, radyo yayınlarının ve sabah-akşam zikirlerinin kesintisiz devam etmesini sağlar.',
        },
        {
          name: '3. Bildirimler ve Hassas Alarmlar (POST_NOTIFICATIONS & SCHEDULE_EXACT_ALARM):',
          desc: 'Namaz vakitleri ve ezan bildirimleri, sabah-akşam zikirleri ve Cuma günü Kehf Suresi hatırlatmaları için kullanılır.',
        },
        {
          name: '4. Mikrofon (RECORD_AUDIO - İsteğe Bağlı):',
          desc: 'Yalnızca Görme Engelli Sesli Asistan ve tilavet pratiği sırasında sesli komut algılama için kullanılır. Hiçbir ses kaydedilmez ve sunucularda saklanmaz.',
        },
      ],
      childrenTitle: 'Çocukların Gizliliği (COPPA Uyumlu)',
      childrenText:
        'Noor Al-Quran çocuk dahil tüm aile bireyleri için tamamen güvenli ve uygundur. Hiçbir reklam içermez, veri toplamaz ve çocuk gizliliği standartlarına uygundur.',
      securityTitle: 'Üçüncü Taraf Hizmetleri ve Güvenlik',
      securityText:
        'Uygulama, Kral Fehd Mushaf Basım Kompleksi, Quran Foundation ve EveryAyah gibi doğrulanmış güvenilir kaynakları kullanır. Tüm iletişim yüksek güvenlikli HTTPS ile şifrelenmiştir.',
      contactTitle: 'İletişim ve Sorular',
      contactText:
        'Gizlilik politikası veya Noor Al-Quran hakkında herhangi bir sorunuz varsa bizimle iletişime geçebilirsiniz:',
      backHome: 'Ana Sayfaya Geri Dön',
    },
    fr: {
      title: 'Politique de confidentialité — Application Anis Al-Mihrab',
      subtitle: 'Politique de confidentialité et protection des données',
      lastUpdated: 'Dernière mise à jour : Novembre 2026',
      introTitle: 'Introduction et engagement de confidentialité',
      introText:
        '« Anis Al-Mihrab - Noor & Huda » est une application islamique 100 % gratuite et sans aucune publicité, développée comme aumône continue (Sadaqah Jariyah) au service du Saint Coran et des musulmans du monde entier. Nous nous engageons pleinement à protéger la vie privée et la sécurité de nos utilisateurs.',
      dataTitle: 'Collecte et utilisation des données',
      dataHighlight: 'Nous ne collectons, ne partageons, ne suivons ni ne vendons aucune donnée personnelle.',
      dataItems: [
        'Progression de lecture et signets : votre position de lecture, marque-page de Khatmah et notes personnelles sont enregistrés uniquement en local sur votre appareil (LocalStorage / IndexedDB) et ne sont jamais envoyés à un serveur externe.',
        'Lecture et audio hors ligne : lorsque vous téléchargez des pages du Coran ou des récitations pour un usage hors ligne, les fichiers restent stockés uniquement sur votre appareil.',
      ],
      permsTitle: 'Autorisations demandées et utilisation',
      perms: [
        {
          name: '1. Accès Internet (INTERNET & ACCESS_NETWORK_STATE) :',
          desc: 'Utilisé uniquement pour lire les récitations du Saint Coran depuis des sources officielles vérifiées, diffuser les radios coraniques et télécharger les pages du Mushaf.',
        },
        {
          name: '2. Service en arrière-plan (FOREGROUND_SERVICE & WAKE_LOCK) :',
          desc: 'Utilisé pour assurer la lecture continue des récitations, radios et invocations du matin et du soir même lorsque l’écran est verrouillé.',
        },
        {
          name: '3. Notifications et alarmes exactes (POST_NOTIFICATIONS & SCHEDULE_EXACT_ALARM) :',
          desc: 'Utilisé pour les notifications précises d’Adhan et horaires de prière, les rappels d’invocations et le rappel de sourate Al-Kahf le vendredi.',
        },
        {
          name: '4. Microphone (RECORD_AUDIO - Optionnel) :',
          desc: 'Utilisé uniquement lors de l’activation de l’assistant vocal pour non-voyants ou de la correction de récitation. Aucun enregistrement audio n’est stocké ni envoyé à des serveurs distants.',
        },
      ],
      childrenTitle: 'Confidentialité des enfants (Conforme COPPA)',
      childrenText:
        'Anis Al-Mihrab convient à tous les âges, y compris aux enfants et aux familles. Il ne contient aucune publicité, ne collecte aucune donnée et respecte les normes de protection des mineurs.',
      securityTitle: 'Services tiers et sécurité',
      securityText:
        'L’application s’appuie sur des sources islamiques fiables telles que le Complexe du Roi Fahd, Quran Foundation et EveryAyah. Toutes les communications réseau sont chiffrées via HTTPS.',
      contactTitle: 'Contact et questions',
      contactText:
        'Si vous avez des questions concernant cette politique de confidentialité ou l’application Anis Al-Mihrab, veuillez nous contacter par e-mail :',
      backHome: 'Retour à la page d’accueil',
    },
  };

  const current = content[lang] || content.ar;

  const languages = [
    { code: 'ar' as const, label: 'العربية' },
    { code: 'en' as const, label: 'English' },
    { code: 'ur' as const, label: 'اردو' },
    { code: 'tr' as const, label: 'Türkçe' },
    { code: 'fr' as const, label: 'Français' },
  ];

  return (
    <div
      className="min-h-screen bg-[#FBF8EF] text-[#17231D] py-10 px-4 sm:px-6 md:px-12"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div className="max-w-3xl mx-auto bg-white rounded-3xl p-6 sm:p-10 shadow-xl border-2 border-[#C8A85B]/40 space-y-6">
        {/* Language Quick Switcher */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-2xl bg-[#123B2A]/5 border border-[#C8A85B]/30 max-w-md mx-auto">
          {languages.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => setLanguage(l.code)}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                lang === l.code
                  ? 'bg-[#123B2A] text-[#C8A85B] shadow-xs'
                  : 'text-[#123B2A] opacity-70 hover:opacity-100'
              }`}
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              {l.label}
            </button>
          ))}
        </div>

        {/* Header */}
        <div className="text-center pb-6 border-b border-[#C8A85B]/30">
          <div className="w-16 h-16 rounded-2xl bg-[#123B2A] text-[#C8A85B] flex items-center justify-center text-3xl mx-auto mb-3 shadow-md">
            📖
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#123B2A]" style={{ fontFamily: "'Amiri', serif" }}>
            {current.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#C8A85B] font-bold mt-1">
            {current.subtitle}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            {current.lastUpdated}
          </p>
        </div>

        {/* Introduction */}
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>🛡️</span>
            <span>{current.introTitle}</span>
          </h2>
          <p className="text-sm leading-relaxed text-gray-700">
            {current.introText}
          </p>
        </section>

        {/* Data Collection */}
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>🔒</span>
            <span>{current.dataTitle}</span>
          </h2>
          <p className="text-sm leading-relaxed text-gray-700 font-bold">
            {current.dataHighlight}
          </p>
          <ul className={`list-disc list-inside text-xs sm:text-sm text-gray-700 space-y-1.5 ${isRtl ? 'pr-2' : 'pl-2'}`}>
            {current.dataItems.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Permissions */}
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>📱</span>
            <span>{current.permsTitle}</span>
          </h2>
          <div className="space-y-2 text-xs sm:text-sm text-gray-700">
            {current.perms.map((p, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                <p className="font-bold text-[#123B2A]">{p.name}</p>
                <p className="text-xs text-gray-600 mt-0.5">{p.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Children's Privacy */}
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>👶</span>
            <span>{current.childrenTitle}</span>
          </h2>
          <p className="text-sm leading-relaxed text-gray-700">
            {current.childrenText}
          </p>
        </section>

        {/* Security & Third-Party */}
        <section className="space-y-2">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>🌐</span>
            <span>{current.securityTitle}</span>
          </h2>
          <p className="text-sm leading-relaxed text-gray-700">
            {current.securityText}
          </p>
        </section>

        {/* Contact */}
        <section className="space-y-2 pt-4 border-t border-[#C8A85B]/30">
          <h2 className="text-lg font-bold text-[#123B2A] flex items-center gap-2">
            <span>📬</span>
            <span>{current.contactTitle}</span>
          </h2>
          <p className="text-sm leading-relaxed text-gray-700">
            {current.contactText}
          </p>
          <div className="p-3 rounded-xl bg-[#123B2A]/10 border border-[#123B2A]/20 text-center font-bold text-sm text-[#123B2A]">
            support@nooralquran.app
          </div>
        </section>

        {/* Back Link */}
        <div className="text-center pt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm bg-[#123B2A] text-white hover:bg-[#0B5B43] transition shadow-md"
          >
            <span>{isRtl ? '←' : '→'}</span>
            <span>{current.backHome}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
