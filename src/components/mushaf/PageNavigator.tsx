'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  SURAH_METADATA,
  JUZ_METADATA,
  getSurahForPage,
  parseArabicOrWesternNumber,
} from '@/lib/quran-meta';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedSurahName, formatSurahLabel } from '@/lib/localized-data';

interface PageNavigatorProps {
  currentPage: number;
  onPrevious: () => void;
  onNext: () => void;
  onGoToPage: (page: number) => void;
  onBookmarkPage: () => void;
  isBookmarked: boolean;
  onSetStopMark?: () => void;
  isOpenModal?: boolean;
  onOpenModal?: () => void;
  onCloseModal?: () => void;
}

const MILESTONE_PAGES = [
  { page: 1, surahNum: 1 },
  { page: 2, surahNum: 2 },
  { page: 50, surahNum: 3 },
  { page: 77, surahNum: 4 },
  { page: 106, surahNum: 5 },
  { page: 208, surahNum: 10 },
  { page: 293, surahNum: 18 },
  { page: 302, isMidpoint: true },
  { page: 440, surahNum: 36 },
  { page: 500 },
  { page: 562, surahNum: 67 },
  { page: 582, isAmma: true },
  { page: 604, isEnd: true },
];

export default function PageNavigator({
  currentPage,
  onPrevious,
  onNext,
  onGoToPage,
  onBookmarkPage,
  isBookmarked,
  onSetStopMark,
  isOpenModal,
  onOpenModal,
  onCloseModal,
}: PageNavigatorProps) {
  const { t, isRtl, lang } = useTranslation();
  const [internalShowGoTo, setInternalShowGoTo] = useState(false);
  const showGoTo = isOpenModal !== undefined ? isOpenModal : internalShowGoTo;

  const setShowGoTo = (open: boolean) => {
    if (isOpenModal !== undefined) {
      if (open && onOpenModal) {
        onOpenModal();
      } else if (!open && onCloseModal) {
        onCloseModal();
      }
    }
    setInternalShowGoTo(open);
  };

  const [activeTab, setActiveTab] = useState<'number' | 'surah' | 'juz'>('number');
  const [inputPage, setInputPage] = useState('');
  const [surahSearch, setSurahSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Whenever modal opens, initialize input with current page
  useEffect(() => {
    if (showGoTo) {
      setInputPage(currentPage.toString());
      setErrorMsg('');
    }
  }, [showGoTo, currentPage]);

  const handleNavigate = (targetPage: number) => {
    if (!isNaN(targetPage) && targetPage >= 1 && targetPage <= 604) {
      onGoToPage(targetPage);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
      setShowGoTo(false);
      setInputPage('');
      setErrorMsg('');
    } else {
      setErrorMsg(t('error'));
    }
  };

  const handleInputSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const parsed = parseArabicOrWesternNumber(inputPage);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 604) {
      handleNavigate(parsed);
    } else {
      setErrorMsg(t('error'));
    }
  };

  const handleStep = (step: number) => {
    const currentVal = parseArabicOrWesternNumber(inputPage) || currentPage;
    const nextVal = Math.max(1, Math.min(604, currentVal + step));
    setInputPage(nextVal.toString());
    setErrorMsg('');
  };

  // Surahs filtered for Tab 2
  const filteredSurahs = useMemo(() => {
    const list = Object.values(SURAH_METADATA);
    if (!surahSearch.trim()) return list;
    const query = surahSearch.trim().toLowerCase();
    const queryNum = parseArabicOrWesternNumber(query);
    return list.filter((s) => {
      return (
        s.name.includes(query) ||
        s.englishName.toLowerCase().includes(query) ||
        getLocalizedSurahName(s.number, lang).toLowerCase().includes(query) ||
        (!isNaN(queryNum) && (s.number === queryNum || s.startPage === queryNum))
      );
    });
  }, [surahSearch, lang]);

  const currentSurahOnPage = getSurahForPage(currentPage);

  return (
    <>
      <nav
        className="sticky bottom-0 z-20 flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3 shadow-[0_-2px_12px_rgba(0,0,0,0.15)] border-t border-[#C8A85B]/30"
        style={{ backgroundColor: '#123B2A', color: 'white' }}
        dir={isRtl ? 'rtl' : 'ltr'}
        aria-label={t('page_navigator_title')}
      >
        {/* Next page */}
        <button
          type="button"
          onClick={onNext}
          disabled={currentPage >= 604}
          aria-label={t('next_page_btn')}
          title={t('next_page_btn')}
          style={{ touchAction: 'manipulation' }}
          className="p-2.5 sm:p-3 rounded-full hover:bg-white/10 active:scale-95 transition-all disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center border border-white/10"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={isRtl ? "15 18 9 12 15 6" : "9 18 15 12 9 6"} />
          </svg>
        </button>

        {/* Center controls: Bookmark + Choose Page Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Bookmark */}
          <button
            onClick={onBookmarkPage}
            aria-label={isBookmarked ? t('remove') : t('save')}
            title={isBookmarked ? t('remove') : t('save')}
            className="p-2 sm:p-2.5 rounded-full hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill={isBookmarked ? '#C8A85B' : 'none'} stroke={isBookmarked ? '#C8A85B' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </button>

          {/* Reading Stop Position Mark */}
          {onSetStopMark && (
            <button
              type="button"
              onClick={onSetStopMark}
              aria-label={t('stop_mark')}
              title={t('stop_mark')}
              className="p-2 sm:p-2.5 rounded-full hover:bg-white/10 active:scale-95 transition-all cursor-pointer text-[#C8A85B] flex items-center justify-center"
            >
              <span className="text-base sm:text-lg select-none">📌</span>
            </button>
          )}

          {/* Page number / Go to specific page trigger */}
          <button
            onClick={() => setShowGoTo(true)}
            className="px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 border border-[#C8A85B]/60 shadow-sm transition-all hover:brightness-110 active:scale-95 cursor-pointer"
            style={{
              background: 'linear-gradient(135deg, rgba(200,168,91,0.25) 0%, rgba(18,59,42,0.6) 100%)',
              color: '#F7EED8',
              fontFamily: "'Tajawal', sans-serif",
            }}
            aria-label={t('page_navigator_title')}
            title={t('jump_to_page_hint')}
          >
            <span className="text-xs text-[#C8A85B]">📖</span>
            <span>{t('page')} {currentPage}</span>
            <span className="text-[10px] text-[#C8A85B]/80 font-normal">/ 604</span>
            <span className="text-[11px] text-[#C8A85B]">▾</span>
          </button>
        </div>

        {/* Previous page */}
        <button
          type="button"
          onClick={onPrevious}
          disabled={currentPage <= 1}
          aria-label={t('prev_page_btn')}
          title={t('prev_page_btn')}
          style={{ touchAction: 'manipulation' }}
          className="p-2.5 sm:p-3 rounded-full hover:bg-white/10 active:scale-95 transition-all disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center border border-white/10"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={isRtl ? "9 18 15 12 9 6" : "15 18 9 12 15 6"} />
          </svg>
        </button>
      </nav>

      {/* Comprehensive Page Navigator Modal */}
      {showGoTo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setShowGoTo(false)}
        >
          <div
            className="rounded-3xl max-w-md w-full shadow-2xl overflow-hidden border-2 border-[#C8A85B]/60 flex flex-col max-h-[90vh] flash-modal-window"
            style={{ backgroundColor: '#FBF8EF', color: '#17231D' }}
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
          >
            {/* Header */}
            <div
              className="px-5 py-4 flex items-center justify-between border-b border-[#C8A85B]/30 flash-modal-header"
              style={{ backgroundColor: '#123B2A', color: 'white' }}
            >
              <div className="flex items-center gap-2">
                <span className="text-xl text-[#C8A85B]">📖</span>
                <div>
                  <h3
                    className="text-base sm:text-lg font-bold leading-tight"
                    style={{ fontFamily: "'Tajawal', sans-serif" }}
                  >
                    {t('page_navigator_title')}
                  </h3>
                  <p className="text-[11px] text-white/70">
                    {t('page')} {currentPage} {currentSurahOnPage ? `(${t('surah')} ${lang === 'en' ? currentSurahOnPage.englishName : currentSurahOnPage.name})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGoTo(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-white/80 hover:bg-white/15 text-lg transition cursor-pointer"
                aria-label={t('close')}
              >
                ✕
              </button>
            </div>

            {/* Mode Tabs: By Page Number / By Surah / By Juz */}
            <div className="flex border-b border-[#123B2A]/10 bg-white/60">
              <button
                type="button"
                onClick={() => { setActiveTab('number'); setErrorMsg(''); }}
                className="flex-1 py-3 text-xs sm:text-sm font-bold text-center transition-all cursor-pointer"
                style={{
                  color: activeTab === 'number' ? '#123B2A' : '#17231D70',
                  borderBottom: activeTab === 'number' ? '3px solid #C8A85B' : '3px solid transparent',
                  fontFamily: "'Tajawal', sans-serif",
                }}
              >
                🔢 {t('by_page_number')}
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('surah'); setErrorMsg(''); }}
                className="flex-1 py-3 text-xs sm:text-sm font-bold text-center transition-all cursor-pointer"
                style={{
                  color: activeTab === 'surah' ? '#123B2A' : '#17231D70',
                  borderBottom: activeTab === 'surah' ? '3px solid #C8A85B' : '3px solid transparent',
                  fontFamily: "'Tajawal', sans-serif",
                }}
              >
                📜 {t('by_surah')}
              </button>
              <button
                type="button"
                onClick={() => { setActiveTab('juz'); setErrorMsg(''); }}
                className="flex-1 py-3 text-xs sm:text-sm font-bold text-center transition-all cursor-pointer"
                style={{
                  color: activeTab === 'juz' ? '#123B2A' : '#17231D70',
                  borderBottom: activeTab === 'juz' ? '3px solid #C8A85B' : '3px solid transparent',
                  fontFamily: "'Tajawal', sans-serif",
                }}
              >
                📚 {t('by_juz')}
              </button>
            </div>

            {/* Tab Contents */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              {/* TAB 1: By Page Number */}
              {activeTab === 'number' && (
                <div className="space-y-4">
                  <form onSubmit={handleInputSubmit} className="space-y-3">
                    <label
                      className="block text-xs font-bold text-[#123B2A]"
                      style={{ fontFamily: "'Tajawal', sans-serif" }}
                    >
                      {t('jump_to_specific_page')}
                    </label>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        value={inputPage}
                        onChange={(e) => {
                          setInputPage(e.target.value);
                          setErrorMsg('');
                        }}
                        placeholder="1 - 604"
                        className="flex-1 px-4 py-3 rounded-2xl border-2 text-center text-xl font-bold focus:outline-none focus:ring-2 focus:ring-[#C8A85B] bg-white text-[#17231D] shadow-inner"
                        style={{ borderColor: '#C8A85B' }}
                        autoFocus
                      />

                      <button
                        type="submit"
                        className="px-6 py-3 rounded-2xl font-bold text-sm sm:text-base text-white bg-gradient-to-r from-[#123B2A] to-[#0B5B43] hover:brightness-110 active:scale-95 transition shadow-md cursor-pointer border border-[#C8A85B]/60"
                        style={{ fontFamily: "'Tajawal', sans-serif" }}
                      >
                        {t('navigate_btn')} {isRtl ? '◀' : '▶'}
                      </button>
                    </div>

                    {errorMsg && (
                      <p className="text-xs text-red-600 font-bold text-center animate-shake">
                        ⚠️ {errorMsg}
                      </p>
                    )}

                    {/* Quick Steppers */}
                    <div className="flex items-center justify-between gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => handleStep(-10)}
                        className="flex-1 py-1.5 px-2 rounded-xl text-xs font-bold bg-[#123B2A]/8 hover:bg-[#123B2A]/15 text-[#123B2A] border border-[#123B2A]/10 transition active:scale-95 cursor-pointer"
                      >
                        -10 {t('page')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStep(-1)}
                        className="flex-1 py-1.5 px-2 rounded-xl text-xs font-bold bg-[#123B2A]/8 hover:bg-[#123B2A]/15 text-[#123B2A] border border-[#123B2A]/10 transition active:scale-95 cursor-pointer"
                      >
                        -1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStep(1)}
                        className="flex-1 py-1.5 px-2 rounded-xl text-xs font-bold bg-[#123B2A]/8 hover:bg-[#123B2A]/15 text-[#123B2A] border border-[#123B2A]/10 transition active:scale-95 cursor-pointer"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStep(10)}
                        className="flex-1 py-1.5 px-2 rounded-xl text-xs font-bold bg-[#123B2A]/8 hover:bg-[#123B2A]/15 text-[#123B2A] border border-[#123B2A]/10 transition active:scale-95 cursor-pointer"
                      >
                        +10 {t('page')}
                      </button>
                    </div>
                  </form>

                  {/* Dropdown selection */}
                  <div className="pt-2 border-t border-[#123B2A]/10">
                    <label
                      className="block text-xs font-bold text-[#123B2A] mb-1.5"
                      style={{ fontFamily: "'Tajawal', sans-serif" }}
                    >
                      {t('or_choose_page')}
                    </label>
                    <select
                      value={currentPage}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (!isNaN(val)) {
                          handleNavigate(val);
                        }
                      }}
                      className="w-full px-4 py-2.5 rounded-xl border border-[#C8A85B] bg-white text-[#17231D] text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#C8A85B] cursor-pointer shadow-xs"
                      style={{ fontFamily: "'Tajawal', sans-serif" }}
                    >
                      {Array.from({ length: 604 }, (_, i) => i + 1).map((p) => {
                        const surah = getSurahForPage(p);
                        const sLabel = surah ? `(${formatSurahLabel(surah.number, lang)})` : '';
                        return (
                          <option key={p} value={p}>
                            {t('page')} {p} {sLabel}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Milestone Page Chips */}
                  <div className="pt-2 border-t border-[#123B2A]/10">
                    <p className="text-[11px] font-bold text-[#123B2A]/70 mb-2">
                      {t('quick_milestones')}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {MILESTONE_PAGES.map((m) => {
                        const surah = m.surahNum ? SURAH_METADATA[m.surahNum] : null;
                        const sName = surah ? getLocalizedSurahName(surah.number, lang) : '';
                        const label = sName ? `${t('page')} ${m.page} (${sName})` : `${t('page')} ${m.page}`;
                        return (
                          <button
                            key={m.page}
                            type="button"
                            onClick={() => handleNavigate(m.page)}
                            className={`text-[11px] px-2.5 py-1 rounded-lg font-bold border transition-all cursor-pointer ${
                              currentPage === m.page
                                ? 'bg-[#123B2A] text-[#C8A85B] border-[#123B2A] shadow-xs'
                                : 'bg-white hover:bg-[#C8A85B]/20 text-[#123B2A] border-[#C8A85B]/40'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: By Surah */}
              {activeTab === 'surah' && (
                <div className="space-y-3">
                  <input
                    type="search"
                    value={surahSearch}
                    onChange={(e) => setSurahSearch(e.target.value)}
                    placeholder={t('search_surahs_placeholder')}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#C8A85B]/60 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#C8A85B]"
                    style={{ fontFamily: "'Tajawal', sans-serif" }}
                  />

                  <div className="divide-y divide-[#123B2A]/8 max-h-72 overflow-y-auto rounded-xl border border-[#123B2A]/10 bg-white">
                    {filteredSurahs.map((meta) => {
                      return (
                        <button
                          key={meta.number}
                          type="button"
                          onClick={() => handleNavigate(meta.startPage)}
                          className={`w-full flex items-center justify-between px-3 py-2.5 hover:bg-[#123B2A]/6 transition cursor-pointer text-xs group ${isRtl ? 'text-right' : 'text-left'}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-[#123B2A]/8 text-[#123B2A] text-[10px] font-bold flex items-center justify-center flex-shrink-0">
                              {meta.number}
                            </span>
                            <div>
                              <span
                                className="font-bold text-sm text-[#17231D]"
                                style={{ fontFamily: lang === 'ar' ? "'Amiri', serif" : "'Tajawal', sans-serif" }}
                              >
                                {formatSurahLabel(meta.number, lang)} {lang !== 'ar' ? `(${meta.name})` : ''}
                              </span>
                              <span className="text-[10px] text-gray-500 mx-2">
                                {meta.revelationPlace === 'makkah' ? t('meccan') : t('medinan')} • {meta.versesCount} {t('ayah')}
                              </span>
                            </div>
                          </div>

                          <span className="text-[11px] font-bold text-[#123B2A] bg-[#C8A85B]/20 px-2 py-0.5 rounded-md border border-[#C8A85B]/30 group-hover:bg-[#123B2A] group-hover:text-[#C8A85B] transition">
                            {t('page')} {meta.startPage} {isRtl ? '◀' : '▶'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: By Juz */}
              {activeTab === 'juz' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto">
                  {JUZ_METADATA.map((j) => (
                    <button
                      key={j.juzNumber}
                      type="button"
                      onClick={() => handleNavigate(j.startPage)}
                      className={`p-2.5 rounded-xl border border-[#C8A85B]/40 bg-white hover:bg-[#C8A85B]/15 transition cursor-pointer flex flex-col justify-between group active:scale-98 shadow-2xs ${isRtl ? 'text-right' : 'text-left'}`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-[#123B2A]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                          {t('juz')} {j.juzNumber}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#123B2A] text-[#C8A85B]">
                          {t('page')} {j.startPage} {isRtl ? '◀' : '▶'}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#17231D] opacity-90 truncate" style={{ fontFamily: "'Amiri', serif" }}>
                        {j.name}
                      </div>
                      <div className="text-[10px] text-gray-500 mt-0.5">
                        {t('surah')} {j.startSurah}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-[#123B2A]/5 border-t border-[#123B2A]/10 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowGoTo(false)}
                className="px-5 py-2 text-xs font-bold rounded-xl text-[#123B2A] hover:bg-black/5 transition cursor-pointer"
                style={{ fontFamily: "'Tajawal', sans-serif" }}
              >
                {t('close')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
