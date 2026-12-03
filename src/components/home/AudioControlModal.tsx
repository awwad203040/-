'use client';

import {
  SURAH_METADATA,
  POPULAR_RECITERS,
  type ReciterInfo,
  isSurahAvailableForReciter,
  getNextSurahForReciter,
  getPreviousSurahForReciter,
} from '@/lib/quran-meta';
import { triggerHaptic, announceToScreenReader } from '@/lib/accessibility';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedReciterName, getLocalizedSurahName, formatSurahLabel } from '@/lib/localized-data';

interface AudioControlModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPlaying: boolean;
  isLoading: boolean;
  currentSurah: number;
  selectedSurahForAudio: number;
  selectedReciterId: number;
  currentReciter: ReciterInfo;
  autoPlayNext: boolean;
  repeatCount: number;
  remainingRepeats: number;
  isAyahRangeLooping: boolean;
  ayahRangeStart: number;
  ayahRangeEnd: number;
  currentAyahNumber?: number | null;
  rangeRepeatCount: number;
  repeatTab: 'ayahs' | 'surah' | 'multi';
  isMultiSurahLoop: boolean;
  selectedSurahsToLoop: number[];
  ayahRepeatMode?: 'each_verse' | 'whole_range';
  setAyahRepeatMode?: (mode: 'each_verse' | 'whole_range') => void;
  onTogglePlay: () => void;
  onPlaySurah: (surahNumber: number) => void;
  onReciterChange: (newId: number) => void;
  onOpenReciterModal: () => void;
  onOpenOfflineAudioModal: () => void;
  onToggleAutoPlayNext: () => void;
  onStopAyahRangeLoop: () => void;
  onStartAyahRangeLoop: () => void;
  setAyahRangeStart: (val: number) => void;
  setAyahRangeEnd: (val: number) => void;
  setRangeRepeatCount: (val: number) => void;
  setRepeatTab: (tab: 'ayahs' | 'surah' | 'multi') => void;
  setRepeatCount: (count: number) => void;
  onOpenMultiSurahModal: () => void;
  onToggleMultiSurahLoop: (enable?: boolean) => void;
}

export default function AudioControlModal({
  isOpen,
  onClose,
  isPlaying,
  isLoading,
  currentSurah,
  selectedSurahForAudio,
  selectedReciterId,
  currentReciter,
  autoPlayNext,
  repeatCount,
  remainingRepeats,
  isAyahRangeLooping,
  ayahRangeStart,
  ayahRangeEnd,
  currentAyahNumber,
  rangeRepeatCount,
  repeatTab,
  isMultiSurahLoop,
  selectedSurahsToLoop,
  ayahRepeatMode = 'each_verse',
  setAyahRepeatMode,
  onTogglePlay,
  onPlaySurah,
  onReciterChange,
  onOpenReciterModal,
  onOpenOfflineAudioModal,
  onToggleAutoPlayNext,
  onStopAyahRangeLoop,
  onStartAyahRangeLoop,
  setAyahRangeStart,
  setAyahRangeEnd,
  setRangeRepeatCount,
  setRepeatTab,
  setRepeatCount,
  onOpenMultiSurahModal,
  onToggleMultiSurahLoop,
}: AudioControlModalProps) {
  const { t, isRtl, lang } = useTranslation();

  if (!isOpen) return null;

  const currentSurahMeta = SURAH_METADATA[selectedSurahForAudio] || SURAH_METADATA[1];
  const totalVerses = currentSurahMeta?.versesCount || 7;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t('audio_listen_quran', 'الاستماع للقرآن الكريم والتحكم الصوتي والتكرار')}
      dir={isRtl ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto bg-[#123B2A] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col text-white flash-modal-window"
        style={{ fontFamily: "'Tajawal', sans-serif" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#0E2E21] px-5 py-4 border-b border-[#C8A85B]/40 flex items-center justify-between shrink-0 flash-modal-header">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🎧</span>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#F7EED8]" style={{ fontFamily: "'Amiri', serif" }}>
                {t('audio_listen_quran', 'استمع للقرآن الكريم (وتكرار وحفظ)')}
              </h2>
              <p className="text-[11px] text-[#C8A85B]">
                {t('audio_sub_features', 'اختيار القارئ • تكرار الآيات والسور • الحفظ المتقن')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer text-sm font-bold"
            aria-label={t('close', 'إغلاق')}
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Main Play / Pause and Sheikh Banner */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-black/40 via-white/5 to-black/40 border border-[#C8A85B]/40 flex items-center gap-3.5">
            {/* Play Button */}
            <button
              type="button"
              onClick={onTogglePlay}
              className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl transition-all active:scale-95 shadow-xl flex-shrink-0 cursor-pointer border ${
                isPlaying
                  ? 'bg-[#0B5B43] text-white border-emerald-400/50 ring-4 ring-emerald-500/25 animate-pulse'
                  : isLoading
                  ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B] animate-pulse'
                  : 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B] hover:bg-[#d4b66d]'
              }`}
              aria-label={isLoading ? t('loading', 'جاري التحميل') : isPlaying ? t('stop', 'إيقاف') : t('play', 'تشغيل')}
            >
              {isLoading ? (
                <div className="w-6 h-6 border-2 border-[#123B2A] border-t-transparent rounded-full animate-spin" />
              ) : isPlaying ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" />
                  <rect x="14" y="4" width="4" height="16" />
                </svg>
              ) : (
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="5,3 19,12 5,21" />
                </svg>
              )}
            </button>

            {/* Current Listening Status */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {isPlaying && (
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
                )}
                <span className="text-xs font-bold text-white/90 truncate">
                  {isPlaying
                    ? (lang === 'en' ? 'Playing now' : lang === 'tr' ? 'Şu an çalıyor' : lang === 'ur' ? 'ابھی چل رہا ہے' : lang === 'fr' ? 'Lecture en cours' : 'جاري الاستماع الآن')
                    : (lang === 'en' ? 'Ready to play' : lang === 'tr' ? 'Dinlemeye hazır' : lang === 'ur' ? 'سننے کے لیے تیار' : lang === 'fr' ? 'Prêt à lire' : 'جاهز للاستماع')}
                </span>
                {isPlaying && (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 font-bold shrink-0">
                    {t('active', 'نشط')}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-[#FFD700] truncate">
                {formatSurahLabel(currentSurahMeta.number, lang)} {lang !== 'ar' ? `(${currentSurahMeta.name})` : ''}
              </h3>
              <p className="text-xs text-[#F7EED8]/80 truncate">
                {t('reciter_prefix', 'الشيخ:')} {getLocalizedReciterName(currentReciter.id, lang)}
              </p>
            </div>
          </div>

          {/* Sheikh / Reciter Selector */}
          <div className="p-3.5 rounded-2xl bg-[#0E2E21] border border-[#C8A85B]/30 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#C8A85B] flex items-center gap-1.5">
                <span>👳‍♂️</span>
                <span>{t('select_sheikh', 'اختر الشيخ / القارئ:')}</span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOfflineAudioModal();
                  }}
                  className="text-[10px] text-emerald-300 hover:text-emerald-200 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer font-bold transition-all shadow-xs"
                  title={t('download_offline_mushaf', 'تنزيل صوت الشيخ بدون إنترنت')}
                >
                  <span>📥</span>
                  <span>{t('download_offline_short', 'تنزيل بدون نت')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenReciterModal();
                  }}
                  className="text-[10px] text-[#C8A85B] hover:underline cursor-pointer font-bold"
                >
                  {t('search_reciters', 'بحث في القراء 🔍')}
                </button>
              </div>
            </div>

            <div className="relative">
              <select
                value={selectedReciterId}
                onChange={(e) => {
                  const newId = parseInt(e.target.value, 10);
                  if (newId === 114 && !isSurahAvailableForReciter(114, selectedSurahForAudio)) {
                    const nextAvail = getNextSurahForReciter(114, selectedSurahForAudio);
                    onPlaySurah(nextAvail);
                  }
                  onReciterChange(newId);
                }}
                className="w-full pl-3 pr-9 py-2.5 rounded-xl border border-[#C8A85B]/60 bg-[#123B2A] text-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#C8A85B] cursor-pointer shadow-inner appearance-none"
              >
                {POPULAR_RECITERS.map((r) => (
                  <option key={r.id} value={r.id} className="bg-[#123B2A] text-white py-1">
                    {t('reciter_prefix', 'الشيخ:')} {getLocalizedReciterName(r.id, lang)}
                  </option>
                ))}
              </select>
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#C8A85B] pointer-events-none">
                👳‍♂️
              </span>
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#C8A85B] pointer-events-none">
                ▾
              </span>
            </div>

            {selectedReciterId === 114 && (
              <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-[11px] text-amber-200 flex items-center gap-2">
                <span className="text-sm">📻</span>
                <span className="leading-relaxed">
                  <strong>{lang === 'en' ? 'Rare Radio Recordings of Sheikh Muhammad Rifat:' : lang === 'tr' ? 'Şeyh Muhammed Rifat’ın Nadir Radyo Kayıtları:' : lang === 'ur' ? 'شیخ محمد رفعت کی نایاب ریڈیو ریکارڈنگز:' : lang === 'fr' ? 'Enregistrements radio rares de Cheikh Muhammad Rifat :' : 'التسجيلات الإذاعية النادرة للشيخ محمد رفعت:'}</strong> {lang === 'en' ? 'Only 31 surahs available from Egyptian Radio archive (due to his passing in 1950 before recording the full studio mushaf).' : lang === 'tr' ? 'Mısır Radyosu arşivinde sadece 31 sure mevcuttur.' : lang === 'ur' ? 'مصری ریڈیو کے ریکارڈ سے صرف 31 سورتیں دستیاب ہیں۔' : lang === 'fr' ? 'Seulement 31 sourates disponibles dans les archives de la radio égyptienne.' : 'متوفر 31 سورة فقط للإذاعة المصرية (بسبب وفاته 1950 قبل تسجيل المصحف كاملاً). السور الأخرى غير مسجلة.'}
                </span>
              </div>
            )}
          </div>

          {/* Surah Selector with Next/Prev Controls */}
          <div className="p-3.5 rounded-2xl bg-[#0E2E21] border border-[#C8A85B]/30 space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#C8A85B] flex items-center gap-1.5">
                <span>📖</span>
                <span>{t('surah_recitation', 'سورة التلاوة:')}</span>
              </label>
              <span className="text-[11px] text-white/70">
                {currentSurahMeta.versesCount} {t('ayah', 'آية')} • {currentSurahMeta.revelationPlace === 'makkah' ? t('meccan', 'مكية') : t('medinan', 'مدنية')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 w-full">
              <button
                type="button"
                onClick={() => {
                  const next = getNextSurahForReciter(selectedReciterId, selectedSurahForAudio);
                  onPlaySurah(next);
                }}
                className="px-2 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-[#C8A85B] text-xs font-bold cursor-pointer transition border border-[#C8A85B]/30 shrink-0 flex items-center gap-1 active:scale-95 shadow-xs whitespace-nowrap"
                title={t('next_surah', 'السورة التالية')}
              >
                <span className="text-sm">⏭</span>
                <span>{t('next_surah', 'السورة التالية')}</span>
              </button>

              <div className="flex-1 min-w-0">
                <select
                  value={selectedSurahForAudio}
                  onChange={(e) => {
                    const sNum = parseInt(e.target.value, 10);
                    if (selectedReciterId === 114 && !isSurahAvailableForReciter(114, sNum)) {
                      const surahNameStr = getLocalizedSurahName(sNum, lang);
                      alert(
                        lang === 'en'
                          ? `Surah ${surahNameStr} is not available in Sheikh Muhammad Rifat's rare radio archive (only 31 surahs available).`
                          : lang === 'tr'
                          ? `${surahNameStr} Suresi Şeyh Muhammed Rifat radyo arşivinde mevcut değildir (sadece 31 sure mevcuttur).`
                          : lang === 'ur'
                          ? `سورۃ ${surahNameStr} شیخ محمد رفعت کے نایاب ریڈیو ریکارڈ میں دستیاب نہیں ہے (صرف 31 سورتیں دستیاب ہیں)۔`
                          : lang === 'fr'
                          ? `La sourate ${surahNameStr} n'est pas disponible dans les archives radio rares de Cheikh Muhammad Rifat (31 sourates disponibles).`
                          : `سورة ${SURAH_METADATA[sNum]?.name || sNum} غير متوفرة ضمن التسجيلات الإذاعية النادرة للشيخ محمد رفعت (متوفر 31 سورة فقط).`
                      );
                      return;
                    }
                    onPlaySurah(sNum);
                  }}
                  className="w-full bg-[#123B2A] text-[#FFD700] font-bold text-xs sm:text-sm px-2 sm:px-3 py-2 rounded-xl border-2 border-[#C8A85B]/60 focus:outline-none focus:border-[#C8A85B] cursor-pointer truncate text-center"
                >
                  {Object.values(SURAH_METADATA).map((s) => {
                    const isAvail = selectedReciterId !== 114 || isSurahAvailableForReciter(114, s.number);
                    return (
                      <option
                        key={s.number}
                        value={s.number}
                        className={`bg-[#123B2A] ${isAvail ? 'text-white' : 'text-white/40'}`}
                      >
                        {selectedReciterId === 114
                          ? isAvail
                            ? `📻 ${s.number}. ${formatSurahLabel(s.number, lang)} (${lang === 'en' ? 'Available' : lang === 'tr' ? 'Mevcut' : lang === 'ur' ? 'دستیاب' : lang === 'fr' ? 'Disponible' : 'متوفرة'})`
                            : `⚠️ ${s.number}. ${formatSurahLabel(s.number, lang)} (${lang === 'en' ? 'Not recorded' : lang === 'tr' ? 'Kayıt yok' : lang === 'ur' ? 'غیر ریکارڈ شدہ' : lang === 'fr' ? 'Non enregistré' : 'غير مسجلة بالإذاعة'})`
                          : `${s.number}. ${formatSurahLabel(s.number, lang)}${lang !== 'ar' ? ` (${s.name})` : ''}`}
                      </option>
                    );
                  })}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  const prev = getPreviousSurahForReciter(selectedReciterId, selectedSurahForAudio);
                  onPlaySurah(prev);
                }}
                className="px-2 sm:px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 active:bg-white/30 text-[#C8A85B] text-xs font-bold cursor-pointer transition border border-[#C8A85B]/30 shrink-0 flex items-center gap-1 active:scale-95 shadow-xs whitespace-nowrap"
                title={t('prev_surah', 'السورة السابقة')}
              >
                <span className="text-sm">⏮</span>
                <span>{t('prev_surah', 'السورة السابقة')}</span>
              </button>
            </div>
          </div>

          {/* Auto-play Next Surah Toggle */}
          <div className="p-3 rounded-2xl bg-black/25 border border-white/10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="text-base">⏭</span>
              <div>
                <p className="font-bold text-white/90">{t('auto_next_surah', 'الانتقال التلقائي للسورة التالية')}</p>
                <p className="text-[10px] text-white/60">{t('auto_next_sub', 'متابعة التلاوة تلقائياً بعد نهاية السورة')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleAutoPlayNext}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer border ${
                autoPlayNext
                  ? 'bg-emerald-600 text-white border-emerald-400 shadow-xs'
                  : 'bg-white/10 text-white/70 border-white/20 hover:bg-white/20'
              }`}
            >
              {autoPlayNext ? `✓ ${t('active', 'مفعّل')}` : (lang === 'en' ? 'Disabled' : lang === 'tr' ? 'Kapalı' : lang === 'ur' ? 'معطل' : lang === 'fr' ? 'Désactivé' : 'معطّل')}
            </button>
          </div>

          {/* Repetition Section (Tabs for Ayahs, Surah, Multi-Surah) */}
          <div className="p-3.5 rounded-2xl bg-[#0E2E21] border border-[#C8A85B]/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#C8A85B] flex items-center gap-1.5">
                <span className="text-base">🔁</span>
                <span>{t('repetition_for_memo', 'تكرار التلاوة للحفظ والمراجعة:')}</span>
              </span>
            </div>

            {/* Mode Tabs */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-black/30 border border-white/10 text-xs">
              <button
                type="button"
                onClick={() => setRepeatTab('ayahs')}
                className={`py-2 px-2 rounded-lg font-bold transition text-center cursor-pointer ${
                  repeatTab === 'ayahs'
                    ? 'bg-[#C8A85B] text-[#123B2A] shadow-md'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                📖 {t('repeat_by_ayahs', 'تكرار بالآيات')}
              </button>
              <button
                type="button"
                onClick={() => setRepeatTab('surah')}
                className={`py-2 px-2 rounded-lg font-bold transition text-center cursor-pointer ${
                  repeatTab === 'surah'
                    ? 'bg-[#C8A85B] text-[#123B2A] shadow-md'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                🔁 {t('repeat_full_surah', 'كامل السورة')}
              </button>
              <button
                type="button"
                onClick={() => setRepeatTab('multi')}
                className={`py-2 px-2 rounded-lg font-bold transition text-center cursor-pointer ${
                  repeatTab === 'multi'
                    ? 'bg-[#C8A85B] text-[#123B2A] shadow-md'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                📚 {t('repeat_multi_surah', 'عدة سور')}
              </button>
            </div>

            {/* TAB 1: Ayah Range */}
            {repeatTab === 'ayahs' && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-white/80 font-bold flex items-center gap-1">
                      <span>🟢</span>
                      <span>{t('from_ayah', 'من الآية:')}</span>
                    </label>
                    <select
                      value={ayahRangeStart}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setAyahRangeStart(val);
                        if (ayahRangeEnd < val) setAyahRangeEnd(val);
                      }}
                      className="w-full bg-[#123B2A] text-[#FFD700] font-bold text-xs p-2 rounded-xl border border-[#C8A85B]/50 focus:outline-none cursor-pointer"
                    >
                      {Array.from({ length: totalVerses }, (_, i) => i + 1).map((num) => (
                        <option key={num} value={num} className="bg-[#123B2A] text-white">
                          {t('ayah', 'الآية')} {num}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-white/80 font-bold flex items-center gap-1">
                      <span>🛑</span>
                      <span>{t('to_ayah', 'إلى الآية:')}</span>
                    </label>
                    <select
                      value={ayahRangeEnd}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        setAyahRangeEnd(Math.max(ayahRangeStart, val));
                      }}
                      className="w-full bg-[#123B2A] text-[#FFD700] font-bold text-xs p-2 rounded-xl border border-[#C8A85B]/50 focus:outline-none cursor-pointer"
                    >
                      {Array.from({ length: totalVerses - ayahRangeStart + 1 }, (_, i) => ayahRangeStart + i).map((num) => (
                        <option key={num} value={num} className="bg-[#123B2A] text-white">
                          {t('ayah', 'الآية')} {num}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Repeat Count Stepper */}
                <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 flex items-center gap-2">
                  <span className="text-xs text-white/90 font-bold shrink-0">{t('repeat_count', 'مرات التكرار:')}</span>
                  <button
                    type="button"
                    onClick={() => setRangeRepeatCount(Math.max(1, rangeRepeatCount - 1))}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8A85B] font-bold text-lg flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={rangeRepeatCount === 999 ? '' : rangeRepeatCount}
                    placeholder={rangeRepeatCount === 999 ? '∞' : '1'}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 1) setRangeRepeatCount(Math.min(500, val));
                      else if (e.target.value === '') setRangeRepeatCount(1);
                    }}
                    className="flex-1 bg-black/40 text-[#FFD700] text-center font-bold text-sm py-1 rounded-lg border border-[#C8A85B]/50"
                  />
                  <button
                    type="button"
                    onClick={() => setRangeRepeatCount(Math.min(500, rangeRepeatCount + 1))}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8A85B] font-bold text-lg flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setRangeRepeatCount(rangeRepeatCount === 999 ? 3 : 999)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                      rangeRepeatCount === 999
                        ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B]'
                        : 'bg-white/10 text-white/70 border-white/20'
                    }`}
                  >
                    {t('continuous_loop', 'مستمر ∞')}
                  </button>
                </div>

                {/* Repetition Type: Each Verse vs Whole Range */}
                <div className="space-y-1.5 p-2.5 rounded-xl bg-black/25 border border-white/10">
                  <label className="text-[11px] text-[#C8A85B] font-bold flex items-center gap-1.5">
                    <span>⚙️</span>
                    <span>{t('repeat_method', 'طريقة التكرار:')}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAyahRepeatMode?.('each_verse')}
                      className={`py-2 px-2 rounded-lg font-bold text-xs transition flex flex-col items-center justify-center text-center cursor-pointer border ${
                        ayahRepeatMode === 'each_verse'
                          ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B] shadow-sm'
                          : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-black text-xs">🔁 {t('each_verse_alone', 'كل آية على حدة')}</span>
                      <span className="text-[9px] opacity-80 mt-0.5">{t('for_memorization', '(تحفيظ وتثبيت)')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAyahRepeatMode?.('whole_range')}
                      className={`py-2 px-2 rounded-lg font-bold text-xs transition flex flex-col items-center justify-center text-center cursor-pointer border ${
                        ayahRepeatMode === 'whole_range'
                          ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B] shadow-sm'
                          : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/10'
                      }`}
                    >
                      <span className="font-black text-xs">🔄 {t('whole_passage_together', 'كامل المقطع معاً')}</span>
                      <span className="text-[9px] opacity-80 mt-0.5">{t('for_review', '(سرد ومراجعة)')}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-white/70 leading-relaxed pt-1 border-t border-white/5">
                    {ayahRepeatMode === 'each_verse'
                      ? (lang === 'en'
                          ? `💡 Each verse will repeat ${rangeRepeatCount === 999 ? 'continuously ∞' : `${rangeRepeatCount} times`} individually, then advance automatically to verse ${ayahRangeEnd}.`
                          : lang === 'tr'
                          ? `💡 Her ayet ayrı ayrı ${rangeRepeatCount === 999 ? 'sürekli ∞' : `${rangeRepeatCount} kez`} tekrarlanacak, sonra otomatik olarak ${ayahRangeEnd}. ayete geçecektir.`
                          : lang === 'ur'
                          ? `💡 ہر آیت ${rangeRepeatCount === 999 ? 'مسلسل ∞' : `${rangeRepeatCount} بار`} الگ الگ دہرائی جائے گی، پھر خود بخود آیت ${ayahRangeEnd} تک جائے گی۔`
                          : lang === 'fr'
                          ? `💡 Chaque verset sera répété individuellement ${rangeRepeatCount === 999 ? 'en continu ∞' : `${rangeRepeatCount} fois`}, puis passera automatiquement au verset ${ayahRangeEnd}.`
                          : `💡 سيتم تكرار كل آية ${rangeRepeatCount === 999 ? 'بشكل مستمر ∞' : rangeRepeatCount + ' مرات'} على حدة، ثم الانتقال تلقائياً للآية التالية حتى الآية ${ayahRangeEnd}.`)
                      : (lang === 'en'
                          ? `💡 Verses from ${ayahRangeStart} to ${ayahRangeEnd} will play together, repeating the full passage ${rangeRepeatCount === 999 ? 'continuously ∞' : `${rangeRepeatCount} times`}.`
                          : lang === 'tr'
                          ? `💡 ${ayahRangeStart} ile ${ayahRangeEnd} arasındaki ayetler birlikte okunacak ve tüm bölüm ${rangeRepeatCount === 999 ? 'sürekli ∞' : `${rangeRepeatCount} kez`} tekrarlanacaktır.`
                          : lang === 'ur'
                          ? `💡 آیات ${ayahRangeStart} سے ${ayahRangeEnd} تک ایک ساتھ پڑھی جائیں گی، پھر پورا حصہ ${rangeRepeatCount === 999 ? 'مسلسل ∞' : `${rangeRepeatCount} بار`} دہرایا جائے گا۔`
                          : lang === 'fr'
                          ? `💡 Les versets ${ayahRangeStart} à ${ayahRangeEnd} seront lus ensemble en boucle ${rangeRepeatCount === 999 ? 'en continu ∞' : `${rangeRepeatCount} fois`}.`
                          : `💡 سيتم سرد الآيات من ${ayahRangeStart} إلى ${ayahRangeEnd} معاً، ثم إعادة كامل المقطع ${rangeRepeatCount === 999 ? 'باستمرار ∞' : rangeRepeatCount + ' مرات'}.`)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onStartAyahRangeLoop();
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-[#C8A85B] via-[#dfc278] to-[#C8A85B] text-[#123B2A] hover:brightness-105 transition shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>🔁</span>
                  <span>
                    {ayahRepeatMode === 'each_verse'
                      ? `${t('start_loop', 'بدء التكرار')}: ${t('each_verse_alone', 'كل آية')} ${rangeRepeatCount === 999 ? t('continuous_loop', 'مستمر ∞') : `${rangeRepeatCount}x`}`
                      : `${t('start_loop', 'بدء تكرار المقطع')} (${ayahRangeStart} - ${ayahRangeEnd})`}
                  </span>
                  <span className="bg-[#123B2A]/15 px-2 py-0.5 rounded text-xs font-black">
                    [{ayahRangeStart}-{ayahRangeEnd}]
                  </span>
                </button>
              </div>
            )}

            {/* TAB 2: Full Surah */}
            {repeatTab === 'surah' && (
              <div className="space-y-3 pt-1">
                <div className="p-2.5 rounded-xl bg-black/30 border border-white/10 flex items-center gap-2">
                  <span className="text-xs text-white/90 font-bold shrink-0">{t('repeat_count', 'مرات التكرار:')}</span>
                  <button
                    type="button"
                    onClick={() => setRepeatCount(Math.max(1, repeatCount - 1))}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8A85B] font-bold text-lg flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={repeatCount === 999 ? '' : repeatCount}
                    placeholder={repeatCount === 999 ? '∞' : '1'}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 1) setRepeatCount(Math.min(500, val));
                      else if (e.target.value === '') setRepeatCount(1);
                    }}
                    className="flex-1 bg-black/40 text-[#FFD700] text-center font-bold text-sm py-1 rounded-lg border border-[#C8A85B]/50"
                  />
                  <button
                    type="button"
                    onClick={() => setRepeatCount(Math.min(500, repeatCount + 1))}
                    className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-[#C8A85B] font-bold text-lg flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepeatCount(repeatCount === 999 ? 3 : 999)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                      repeatCount === 999
                        ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B]'
                        : 'bg-white/10 text-white/70 border-white/20'
                    }`}
                  >
                    {t('continuous_loop', 'مستمر ∞')}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm bg-[#C8A85B] text-[#123B2A] hover:bg-[#d4b66d] transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isPlaying ? `⏸ ${t('pause', 'إيقاف مؤقت')}` : `▶ ${t('play', 'تشغيل')} ${t('surah', 'سورة')} ${currentSurahMeta.name} ${t('repeat_full_surah', 'كاملة')}`}</span>
                </button>
              </div>
            )}

            {/* TAB 3: Multi-Surah Loop */}
            {repeatTab === 'multi' && (
              <div className="space-y-3 pt-1">
                <p className="text-xs text-white/80 leading-relaxed">
                  {t('multi_surah_desc', 'تكرار مجموعة سور محددة تتابعاً للمراجعة والحفظ.')}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenMultiSurahModal();
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl font-bold text-xs bg-[#C8A85B] text-[#123B2A] hover:bg-[#d4b66d] transition cursor-pointer flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <span>⚙️</span>
                    <span>
                      {selectedSurahsToLoop.length > 0
                        ? `${t('edit_selected_surahs', 'تعديل السور المحددة')} (${selectedSurahsToLoop.length})`
                        : t('select_surahs_for_loop', 'تحديد السور للتكرار')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleMultiSurahLoop()}
                    disabled={selectedSurahsToLoop.length === 0}
                    className={`py-2.5 px-4 rounded-xl font-bold text-xs transition cursor-pointer border ${
                      isMultiSurahLoop
                        ? 'bg-emerald-600 text-white border-emerald-400'
                        : selectedSurahsToLoop.length > 0
                        ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                        : 'bg-white/5 text-white/30 border-white/10 cursor-not-allowed'
                    }`}
                  >
                    {isMultiSurahLoop ? t('stop', 'إيقاف التكرار') : t('start_loop', 'بدء التكرار')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#0E2E21] border-t border-white/10 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition cursor-pointer"
          >
            {t('close', 'إغلاق')}
          </button>
        </div>
      </div>
    </div>
  );
}
