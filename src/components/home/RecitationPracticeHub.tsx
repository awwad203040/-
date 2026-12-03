'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { Verse } from '@/types/quran';
import { SURAH_METADATA, POPULAR_RECITERS } from '@/lib/quran-meta';
import RecitationCorrectionModal from '@/components/mushaf/RecitationCorrectionModal';
import { normalizeVerse } from '@/hooks/useMushafPage';
import { useTranslation, SupportedLanguage } from '@/lib/i18n';
import { getLocalizedSurahName, formatSurahLabel, getLocalizedReciterName } from '@/lib/localized-data';

// Quick practice selections for popular verses
const POPULAR_PRACTICE_VERSES = [
  {
    label: { ar: 'سورة الفاتحة', en: 'Surah Al-Fatihah', ur: 'سورۃ الفاتحہ', tr: 'Fâtiha Sûresi', fr: 'Sourate Al-Fatiha' },
    verseKey: '1:1',
    surahNumber: 1,
    ayahNumber: 1,
  },
  {
    label: { ar: 'آية الكرسي', en: 'Ayat Al-Kursi', ur: 'آیۃ الکرسی', tr: 'Âyetü’l-Kürsî', fr: 'Ayat Al-Kursi' },
    verseKey: '2:255',
    surahNumber: 2,
    ayahNumber: 255,
  },
  {
    label: { ar: 'سورة الإخلاص', en: 'Surah Al-Ikhlas', ur: 'سورۃ الاخلاص', tr: 'İhlâs Sûresi', fr: 'Sourate Al-Ikhlas' },
    verseKey: '112:1',
    surahNumber: 112,
    ayahNumber: 1,
  },
  {
    label: { ar: 'سورة الفلق', en: 'Surah Al-Falaq', ur: 'سورۃ الفلق', tr: 'Felak Sûresi', fr: 'Sourate Al-Falaq' },
    verseKey: '113:1',
    surahNumber: 113,
    ayahNumber: 1,
  },
  {
    label: { ar: 'سورة الناس', en: 'Surah An-Nas', ur: 'سورۃ الناس', tr: 'Nâs Sûresi', fr: 'Sourate An-Nas' },
    verseKey: '114:1',
    surahNumber: 114,
    ayahNumber: 1,
  },
  {
    label: { ar: 'أول سورة الملك', en: 'Beginning of Al-Mulk', ur: 'سورۃ الملک کی ابتدا', tr: 'Mülk Sûresi Başı', fr: 'Début d’Al-Mulk' },
    verseKey: '67:1',
    surahNumber: 67,
    ayahNumber: 1,
  },
  {
    label: { ar: 'أول سورة يس', en: 'Beginning of Ya-Sin', ur: 'سورۃ یس کی ابتدا', tr: 'Yâsîn Sûresi Başı', fr: 'Début de Ya-Sin' },
    verseKey: '36:1',
    surahNumber: 36,
    ayahNumber: 1,
  },
  {
    label: { ar: 'خواتيم البقرة', en: 'End of Al-Baqarah', ur: 'خواتیم البقرہ', tr: 'Bakara Sûresi Sonu', fr: 'Fin d’Al-Baqara' },
    verseKey: '2:285',
    surahNumber: 2,
    ayahNumber: 285,
  },
];

export default function RecitationPracticeHub() {
  const router = useRouter();
  const { t, isRtl, lang } = useTranslation();
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [selectedAyah, setSelectedAyah] = useState<number>(1);
  const [currentVerse, setCurrentVerse] = useState<Verse | null>(null);
  const [isLoadingVerse, setIsLoadingVerse] = useState(false);
  const [selectedReciterId, setSelectedReciterId] = useState<number>(7);
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);

  const surahMeta = SURAH_METADATA[selectedSurah] || SURAH_METADATA[1];

  // Navigation handlers for next and previous ayah
  const handleNextAyah = () => {
    if (selectedAyah < surahMeta.versesCount) {
      setSelectedAyah((prev) => prev + 1);
    } else if (selectedSurah < 114) {
      setSelectedSurah((prev) => prev + 1);
      setSelectedAyah(1);
    }
  };

  const handlePrevAyah = () => {
    if (selectedAyah > 1) {
      setSelectedAyah((prev) => prev - 1);
    } else if (selectedSurah > 1) {
      const prevSurah = selectedSurah - 1;
      const prevMeta = SURAH_METADATA[prevSurah];
      setSelectedSurah(prevSurah);
      setSelectedAyah(prevMeta.versesCount);
    }
  };

  const hasNextAyah = !(selectedSurah === 114 && selectedAyah === surahMeta.versesCount);
  const hasPrevAyah = !(selectedSurah === 1 && selectedAyah === 1);

  // Fetch the selected verse when surah or ayah changes
  useEffect(() => {
    let isCancelled = false;
    const fetchVerse = async () => {
      setIsLoadingVerse(true);
      try {
        const res = await fetch(`/api/quran/verse/${selectedSurah}:${selectedAyah}`);
        if (!res.ok) throw new Error('Verse fetch failed');
        const data = await res.json() as { verse?: Record<string, unknown> };
        if (data.verse && !isCancelled) {
          setCurrentVerse(normalizeVerse(data.verse));
        }
      } catch {
        // Fallback: If single verse fails, try fetching from chapter verses
        try {
          const res = await fetch(`/api/quran/verses/${selectedSurah}?page=1`);
          if (res.ok) {
            const data = await res.json() as { verses?: Record<string, unknown>[] };
            const v = data.verses?.find((item) => {
              const num = item.verse_number || item.verseNumber;
              return num === selectedAyah;
            });
            if (v && !isCancelled) {
              setCurrentVerse(normalizeVerse(v));
            }
          }
        } catch {
          // ignore
        }
      } finally {
        if (!isCancelled) setIsLoadingVerse(false);
      }
    };

    fetchVerse();
    return () => {
      isCancelled = true;
    };
  }, [selectedSurah, selectedAyah]);

  const handleSelectQuickVerse = (item: (typeof POPULAR_PRACTICE_VERSES)[0]) => {
    setSelectedSurah(item.surahNumber);
    setSelectedAyah(item.ayahNumber);
  };

  const copy = {
    heroTitle: lang === 'en' ? 'Smart Recitation & Memorization Checker' : lang === 'ur' ? 'تلاوت و حفظ کا سمارٹ درستگی نظام' : lang === 'tr' ? 'Akıllı Tilavet ve Ezber Düzeltici' : lang === 'fr' ? 'Correcteur intelligent de récitation et mémorisation' : 'المصحح الذكي للتلاوة والتسميع',
    heroDesc: lang === 'en'
      ? 'Recite any verse with your voice; the app listens live, corrects word by word, and alerts you instantly with audio pronunciation.'
      : lang === 'ur'
      ? 'قرآن کریم کی کوئی بھی آیت تلاوت کریں؛ ایپ براہِ راست سن کر لفظ بہ لفظ غلطیوں کی نشاندہی کرے گی اور صحیح تلفظ سنائے گی۔'
      : lang === 'tr'
      ? 'Ayetleri sesinizle okuyun; uygulama canlı olarak dinler, kelime kelime hataları düzeltir ve doğru telaffuzu dinleme imkanı sunar.'
      : lang === 'fr'
      ? 'Récitez n’importe quel verset à haute voix ; l’application vous écoute en direct, corrige mot à mot et vous guide avec l’audio du récitateur.'
      : 'اتلُ أي آية من كتاب الله بصوتك، وسيستمع التطبيق لتلاوتك مباشرة، ويصحح أخطاءك كلمة بكلمة، وينبهك فورياً مع إمكانية سماع النطق الصحيح.',
    quickPillsTitle: lang === 'en' ? 'Popular Verses for Quick Practice:' : lang === 'ur' ? 'فوری مشق کے لیے منتخب آیات:' : lang === 'tr' ? 'Hızlı Pratik İçin Seçilmiş Ayetler:' : lang === 'fr' ? 'Versets populaires pour un entraînement rapide :' : 'آيات مختارة للتسميع السريع:',
    customSelectTitle: lang === 'en' ? 'Select Custom Surah & Ayah:' : lang === 'ur' ? 'مخصوص سورۃ اور آیت منتخب کریں:' : lang === 'tr' ? 'Özel Sure ve Ayet Seçin:' : lang === 'fr' ? 'Choisir une sourate et un verset :' : 'اختر سورة وآية مخصصة:',
    surahLabel: lang === 'en' ? 'Surah' : lang === 'ur' ? 'سورۃ' : lang === 'tr' ? 'Sure' : lang === 'fr' ? 'Sourate' : 'السورة',
    ayahLabel: lang === 'en' ? `Ayah (1 - ${surahMeta.versesCount})` : lang === 'ur' ? `آیت نمبر (1 - ${surahMeta.versesCount})` : lang === 'tr' ? `Ayet (1 - ${surahMeta.versesCount})` : lang === 'fr' ? `Verset (1 - ${surahMeta.versesCount})` : `رقم الآية (1 - ${surahMeta.versesCount})`,
    reciterLabel: lang === 'en' ? 'Reference Reciter for Correct Audio:' : lang === 'ur' ? 'صحیح تلاوت سننے کے لیے معتمد قاری:' : lang === 'tr' ? 'Doğru Tilaveti Dinlemek İçin Referans Karî:' : lang === 'fr' ? 'Récitateur de référence pour la prononciation :' : 'القارئ المعتمد للاستماع للتلاوة الصحيحة:',
    fetchingVerse: lang === 'en' ? 'Loading verse text...' : lang === 'ur' ? 'آیتِ مبارکہ لائی جا رہی ہے...' : lang === 'tr' ? 'Ayet metni getiriliyor...' : lang === 'fr' ? 'Chargement du verset...' : 'جاري جلب الآية الكريمة...',
    tapToStart: lang === 'en' ? 'Tap to start' : lang === 'ur' ? 'شروع کرنے کے لیے دبائیں' : lang === 'tr' ? 'Başlamak için dokunun' : lang === 'fr' ? 'Appuyez pour commencer' : 'اضغط للبدء',
    prevAyah: lang === 'en' ? 'Previous Ayah' : lang === 'ur' ? 'پچھلی آیت' : lang === 'tr' ? 'Önceki Ayet' : lang === 'fr' ? 'Verset précédent' : 'الآية السابقة',
    nextAyah: lang === 'en' ? 'Next Ayah' : lang === 'ur' ? 'اگلی آیت' : lang === 'tr' ? 'Sonraki Ayet' : lang === 'fr' ? 'Verset suivant' : 'الآية التالية',
    startBtn: lang === 'en' ? 'Start Recitation Check Now' : lang === 'ur' ? 'ابھی تلاوت کی جانچ اور درستگی شروع کریں' : lang === 'tr' ? 'Şimdi Tilavet Düzeltmesini Başlat' : lang === 'fr' ? 'Démarrer la correction maintenant' : 'ابدأ التسميع وتصحيح التلاوة الآن',
    readInMushaf: lang === 'en' ? 'Read this verse in the Mushaf' : lang === 'ur' ? 'مصحف شریف میں یہ آیت پڑھیں' : lang === 'tr' ? 'Bu ayeti Mushaf’ta okuyun' : lang === 'fr' ? 'Lire ce verset dans le Mushaf' : 'قراءة هذه الآية في المصحف الشريف',
    howItWorks: lang === 'en' ? 'How Does the Smart Checker Work?' : lang === 'ur' ? 'سمارٹ درستگی نظام کیسے کام کرتا ہے؟' : lang === 'tr' ? 'Akıllı Düzeltici Nasıl Çalışır?' : lang === 'fr' ? 'Comment fonctionne le correcteur intelligent ?' : 'كيف يعمل المصحح الذكي؟',
    guideStep1: lang === 'en'
      ? '• Tap the microphone and recite clearly; the words are colored in real time.'
      : lang === 'ur'
      ? '• مائیکروفون دبائیں اور صاف آواز میں پڑھیں، الفاظ خودکار رنگین ہوں گے۔'
      : lang === 'tr'
      ? '• Mikrofona dokunun ve net sesle okuyun; kelimeler anlık renklendirilecektir.'
      : lang === 'fr'
      ? '• Appuyez sur le micro et récitez clairement ; les mots se colorent en temps réel.'
      : '• اضغط على الميكروفون واقرأ بصوت واضح، وسيقوم النظام بتلوين الكلمات فورياً.',
    guideGreen: lang === 'en'
      ? 'Green (✓): Correct pronunciation matching Quranic script.'
      : lang === 'ur'
      ? 'سبز (✓): صحیح تلفظ اور قرآنی رسم الخط کے مطابق۔'
      : lang === 'tr'
      ? 'Yeşil (✓): Kur’an hattına uygun doğru telaffuz.'
      : lang === 'fr'
      ? 'Vert (✓) : Prononciation correcte conforme au texte coranique.'
      : 'الأخضر (✓): نطق صحيح ومطابق للرسم القرآني.',
    guideRed: lang === 'en'
      ? 'Red (✗): Pronunciation error with alert and button to hear Sheikh’s audio.'
      : lang === 'ur'
      ? 'سرخ (✗): لفظ میں غلطی، تنبیہ اور شیخ سے صحیح تلفظ سننے کا بٹن۔'
      : lang === 'tr'
      ? 'Kırmızı (✗): Hatalı kelime uyarısı ve Şeyh’ten doğru telaffuzu dinleme butonu.'
      : lang === 'fr'
      ? 'Rouge (✗) : Erreur de prononciation avec alerte et bouton pour écouter le Cheikh.'
      : 'الأحمر (✗): خطأ في الكلمة مع تنبيه وزر للاستماع للنطق الصحيح من الشيخ.',
  };

  return (
    <div className="p-5 max-w-xl mx-auto space-y-5" dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Hero Card */}
      <div
        className="rounded-3xl p-6 text-white shadow-lg relative overflow-hidden text-center"
        style={{
          background: 'linear-gradient(135deg, #123B2A 0%, #0B5B43 100%)',
        }}
      >
        <div className="w-16 h-16 rounded-full bg-[#C8A85B]/20 flex items-center justify-center text-3xl mx-auto mb-3 shadow-inner">
          🎙️
        </div>
        <h2 className="text-2xl font-bold mb-1" style={{ fontFamily: lang === 'ar' ? "'Amiri', serif" : "'Tajawal', sans-serif" }}>
          {copy.heroTitle}
        </h2>
        <p className="text-xs opacity-85 leading-relaxed max-w-md mx-auto" style={{ fontFamily: "'Tajawal', sans-serif" }}>
          {copy.heroDesc}
        </p>
      </div>

      {/* Quick Selection Pills */}
      <div className="bg-white rounded-3xl p-5 border border-[#C8A85B]/30 shadow-xs">
        <h3 className="text-xs font-bold text-[#123B2A] mb-3 flex items-center gap-2" style={{ fontFamily: "'Tajawal', sans-serif" }}>
          <span>⚡</span>
          <span>{copy.quickPillsTitle}</span>
        </h3>
        <div className="flex flex-wrap gap-2">
          {POPULAR_PRACTICE_VERSES.map((item) => {
            const isSelected = selectedSurah === item.surahNumber && selectedAyah === item.ayahNumber;
            const labelText = item.label[lang] || item.label.ar;
            return (
              <button
                key={item.verseKey}
                onClick={() => handleSelectQuickVerse(item)}
                className={`text-xs px-3.5 py-2 rounded-xl font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#123B2A] text-[#C8A85B] shadow-xs'
                    : 'bg-[#123B2A]/5 text-[#123B2A] hover:bg-[#C8A85B]/20'
                }`}
                style={{ fontFamily: "'Tajawal', sans-serif" }}
              >
                {labelText}
              </button>
            );
          })}
        </div>
      </div>

      {/* Surah & Ayah Selector Card */}
      <div className="bg-white rounded-3xl p-5 border border-[#C8A85B]/30 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
          {copy.customSelectTitle}
        </h3>

        <div className="grid grid-cols-2 gap-3">
          {/* Surah Select */}
          <div>
            <label className="block text-xs font-medium text-[#17231D]/70 mb-1.5" style={{ fontFamily: "'Tajawal', sans-serif" }}>
              {copy.surahLabel}
            </label>
            <select
              value={selectedSurah}
              onChange={(e) => {
                const s = parseInt(e.target.value, 10);
                setSelectedSurah(s);
                setSelectedAyah(1);
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#C8A85B]/50 bg-[#FBF8EF] text-sm font-bold text-[#123B2A] focus:outline-none focus:ring-2 focus:ring-[#C8A85B] cursor-pointer"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              {Object.values(SURAH_METADATA).map((meta) => (
                <option key={meta.number} value={meta.number}>
                  {meta.number}. {formatSurahLabel(meta.number, lang)} {lang !== 'ar' ? `(${meta.name})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Ayah Select */}
          <div>
            <label className="block text-xs font-medium text-[#17231D]/70 mb-1.5" style={{ fontFamily: "'Tajawal', sans-serif" }}>
              {copy.ayahLabel}
            </label>
            <select
              value={selectedAyah}
              onChange={(e) => setSelectedAyah(parseInt(e.target.value, 10))}
              className="w-full px-3 py-2.5 rounded-xl border border-[#C8A85B]/50 bg-[#FBF8EF] text-sm font-bold text-[#123B2A] focus:outline-none focus:ring-2 focus:ring-[#C8A85B] cursor-pointer"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              {Array.from({ length: surahMeta.versesCount }, (_, i) => i + 1).map((aNum) => (
                <option key={aNum} value={aNum}>
                  {t('ayah')} {aNum}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Reciter Selector for Reference Audio */}
        <div>
          <label className="block text-xs font-medium text-[#17231D]/70 mb-1.5" style={{ fontFamily: "'Tajawal', sans-serif" }}>
            {copy.reciterLabel}
          </label>
          <select
            value={selectedReciterId}
            onChange={(e) => setSelectedReciterId(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2.5 rounded-xl border border-[#C8A85B]/50 bg-[#FBF8EF] text-sm font-bold text-[#123B2A] focus:outline-none focus:ring-2 focus:ring-[#C8A85B] cursor-pointer"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            {POPULAR_RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {getLocalizedReciterName(r.id, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Selected Verse Preview & Action Card */}
      <div className="bg-white rounded-3xl p-6 border border-[#C8A85B]/40 shadow-sm text-center space-y-4">
        <div className="flex items-center justify-between text-xs font-semibold px-1">
          <span className="px-3 py-1 rounded-full bg-[#123B2A]/10 text-[#123B2A]">
            {formatSurahLabel(surahMeta.number, lang)} • {t('ayah')} {selectedAyah}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#C8A85B]/20 text-[#123B2A]">
            {surahMeta.revelationPlace === 'makkah' ? `${t('meccan')} 🕋` : `${t('medinan')} 🕌`}
          </span>
          <span className="px-3 py-1 rounded-full bg-[#123B2A]/10 text-[#123B2A]">
            {t('page')} {currentVerse?.pageNumber || surahMeta.startPage}
          </span>
        </div>

        {/* Verse Text Area */}
        <div className="p-5 rounded-2xl bg-[#FBF8EF] border border-[#C8A85B]/20 min-h-[100px] flex items-center justify-center">
          {isLoadingVerse ? (
            <div className="flex items-center gap-2 text-sm text-[#C8A85B]">
              <div className="w-4 h-4 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin" />
              <span>{copy.fetchingVerse}</span>
            </div>
          ) : currentVerse?.textUthmani ? (
            <p
              className="text-xl md:text-2xl leading-[2.4] text-[#123B2A] text-center"
              style={{ fontFamily: "'Amiri', serif" }}
              dir="rtl"
            >
              {currentVerse.textUthmani}
            </p>
          ) : (
            <p className="text-sm opacity-60">{copy.tapToStart}</p>
          )}
        </div>

        {/* Verse Navigation Buttons: Forward to Next Verse / Backward to Previous Verse */}
        <div className="flex items-center justify-between gap-2.5 pt-1">
          {/* Previous Ayah Button */}
          <button
            type="button"
            onClick={handlePrevAyah}
            disabled={!hasPrevAyah || isLoadingVerse}
            className="flex-1 py-3 px-3 md:px-4 rounded-2xl font-bold text-xs md:text-sm flex items-center justify-center gap-2 border border-[#C8A85B]/50 bg-[#FBF8EF] text-[#123B2A] hover:bg-[#C8A85B]/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98] shadow-2xs cursor-pointer"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            <span className="text-base">{isRtl ? '➡️' : '⬅️'}</span>
            <span>{copy.prevAyah}</span>
          </button>

          {/* Ayah Counter Badge */}
          <div className="px-3 py-2 rounded-xl bg-[#123B2A]/5 text-[#123B2A] text-xs font-bold border border-[#123B2A]/10 whitespace-nowrap">
            {selectedAyah} / {surahMeta.versesCount}
          </div>

          {/* Next Ayah Button */}
          <button
            type="button"
            onClick={handleNextAyah}
            disabled={!hasNextAyah || isLoadingVerse}
            className="flex-1 py-3 px-3 md:px-4 rounded-2xl font-bold text-xs md:text-sm flex items-center justify-center gap-2 bg-[#123B2A] text-[#C8A85B] hover:bg-[#0B5B43] disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-[0.98] shadow-xs cursor-pointer border border-[#123B2A]"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            <span>{copy.nextAyah}</span>
            <span className="text-base">{isRtl ? '⬅️' : '➡️'}</span>
          </button>
        </div>

        {/* Primary CTA: Start Recitation Correction */}
        <button
          onClick={() => setShowCorrectionModal(true)}
          disabled={!currentVerse}
          className="w-full py-4 rounded-2xl font-bold text-base sm:text-lg flex items-center justify-center gap-3 transition-transform active:scale-[0.98] shadow-md cursor-pointer disabled:opacity-50"
          style={{
            backgroundColor: '#123B2A',
            color: '#C8A85B',
            fontFamily: "'Tajawal', sans-serif",
          }}
        >
          <span className="text-2xl">🎙️</span>
          <span>{copy.startBtn}</span>
        </button>

        {/* Secondary: View in Mushaf */}
        {currentVerse?.pageNumber && (
          <button
            onClick={() => router.push(`/mushaf?page=${currentVerse.pageNumber}`)}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-[#123B2A]/80 hover:bg-[#123B2A]/5 transition-colors cursor-pointer"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            📖 {copy.readInMushaf} ({t('page')} {currentVerse.pageNumber})
          </button>
        )}
      </div>

      {/* Guide Card */}
      <div className="p-4 rounded-2xl bg-[#C8A85B]/10 border border-[#C8A85B]/25 text-xs text-[#123B2A] leading-relaxed space-y-1.5">
        <p className="font-bold flex items-center gap-1.5">
          <span>💡</span>
          <span>{copy.howItWorks}</span>
        </p>
        <p className="opacity-80">
          {copy.guideStep1}
        </p>
        <p className="opacity-80">
          • <span className="font-bold text-emerald-800">{copy.guideGreen}</span>
        </p>
        <p className="opacity-80">
          • <span className="font-bold text-rose-700">{copy.guideRed}</span>
        </p>
      </div>

      {/* Interactive Recitation Correction Modal */}
      {showCorrectionModal && currentVerse && (
        <RecitationCorrectionModal
          verse={currentVerse}
          isOpen={showCorrectionModal}
          onClose={() => setShowCorrectionModal(false)}
          onNextVerse={handleNextAyah}
          onPrevVerse={handlePrevAyah}
          hasNextVerse={hasNextAyah}
          hasPrevVerse={hasPrevAyah}
          isLoadingVerse={isLoadingVerse}
          selectedReciterId={selectedReciterId}
        />
      )}
    </div>
  );
}
