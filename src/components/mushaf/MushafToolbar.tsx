'use client';

import { useTranslation } from '@/lib/i18n';
import AnimatedLogo from '@/components/common/AnimatedLogo';

interface MushafToolbarProps {
  currentPage: number;
  surahName: string;
  juzNumber?: number;
  hizbNumber?: number;
  onBack: () => void;
  onSettings: () => void;
  onSearch: () => void;
  onOpenCorrection?: () => void;
  onOpenPageJump?: () => void;
  onOpenOfflineModal?: () => void;
  onOpenCopyModal?: () => void;
}

export default function MushafToolbar({
  currentPage,
  surahName,
  juzNumber,
  hizbNumber,
  onBack,
  onSettings,
  onSearch,
  onOpenCorrection,
  onOpenPageJump,
  onOpenOfflineModal,
  onOpenCopyModal,
}: MushafToolbarProps) {
  const { t, isRtl } = useTranslation();

  return (
    <header
      className="sticky top-0 z-20 flex items-center justify-between px-3 sm:px-4 py-2.5 shadow-sm"
      style={{ backgroundColor: '#123B2A', color: 'white' }}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Back button + Title + Horizontal Details */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <button
          onClick={onBack}
          aria-label={t('back')}
          className="p-2 rounded-full hover:bg-white/10 transition-colors shrink-0"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={isRtl ? "9 18 15 12 9 6" : "15 18 9 12 15 6"} />
          </svg>
        </button>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-2">
            <AnimatedLogo size="sm" />
            <h1 className="text-base sm:text-lg font-bold leading-tight" style={{ fontFamily: "'Tajawal', sans-serif" }}>
              {t('app_name')}
            </h1>
          </div>
          {/* Page Details in a horizontal row below title */}
          <button
            type="button"
            onClick={onOpenPageJump}
            className={`flex items-center gap-1 text-[11px] sm:text-xs text-white/90 hover:text-white transition cursor-pointer leading-tight mt-0.5 active:scale-95 group ${isRtl ? 'text-right' : 'text-left'}`}
            title={t('jump_to_page_hint')}
          >
            <span className="font-bold text-[#C8A85B]">{t('page')} {currentPage}</span>
            <span className="text-white/40">•</span>
            <span className="font-medium text-white/95" style={{ fontFamily: "'Amiri', serif" }}>{surahName}</span>
            {juzNumber && (
              <>
                <span className="text-white/40">•</span>
                <span className="text-white/80">{t('juz')} {juzNumber}</span>
              </>
            )}
            {hizbNumber && (
              <>
                <span className="text-white/40">•</span>
                <span className="text-white/80">{t('hizb')} {hizbNumber}</span>
              </>
            )}
            <span className="text-[10px] text-[#C8A85B] group-hover:translate-y-0.5 transition-transform">▾</span>
          </button>
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-1.5">
        {onOpenOfflineModal && (
          <button
            onClick={onOpenOfflineModal}
            aria-label={t('download_offline_mushaf')}
            title={t('download_offline_mushaf')}
            className="p-2 rounded-full hover:bg-white/10 active:scale-95 transition-colors text-white"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
        )}
        {onOpenCorrection && (
          <button
            onClick={onOpenCorrection}
            aria-label={t('verses_correction')}
            title={t('verses_correction')}
            className="p-2 rounded-full hover:bg-white/10 transition-colors text-[#C8A85B]"
          >
            <span className="text-lg">🎙️</span>
          </button>
        )}
        {onOpenCopyModal && (
          <button
            onClick={onOpenCopyModal}
            aria-label={t('copy_any_ayah')}
            title={t('copy_any_ayah')}
            className="p-2 rounded-full hover:bg-white/10 active:scale-95 transition-colors text-[#C8A85B]"
          >
            <span className="text-base sm:text-lg">📋</span>
          </button>
        )}
        <button
          onClick={onSearch}
          aria-label={t('search')}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
        <button
          onClick={onSettings}
          aria-label={t('settings')}
          className="p-2 rounded-full hover:bg-white/10 transition-colors"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>
      </div>
    </header>
  );
}
