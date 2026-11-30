'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  checkOfflineProgress,
  downloadAllPages,
  clearOfflinePages,
  TOTAL_QURAN_PAGES,
  DownloadProgress,
} from '@/lib/offline-manager';
import { useTranslation } from '@/lib/i18n';

interface OfflineDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  nightMode?: boolean;
}

export default function OfflineDownloadModal({
  isOpen,
  onClose,
  nightMode = false,
}: OfflineDownloadModalProps) {
  const router = useRouter();
  const { t, isRtl } = useTranslation();
  const [cachedCount, setCachedCount] = useState<number>(0);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [currentPageDownloading, setCurrentPageDownloading] = useState<number>(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isCleared, setIsCleared] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const stats = await checkOfflineProgress();
      setCachedCount(stats.cachedCount);
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen) {
      refreshStatus();
      setErrorMessage(null);
      setIsCleared(false);
    }
  }, [isOpen, refreshStatus]);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const handleStartDownload = async () => {
    setErrorMessage(null);
    setIsCleared(false);
    setIsDownloading(true);

    try {
      router.prefetch('/mushaf');
      router.prefetch('/');
    } catch {}

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const completed = await downloadAllPages((progress: DownloadProgress) => {
        setCachedCount(progress.current);
        setCurrentPageDownloading(progress.currentPage);
      }, controller.signal);

      if (completed) {
        setCachedCount(TOTAL_QURAN_PAGES);
      }
    } catch (err: unknown) {
      if (!abortControllerRef.current?.signal.aborted) {
        const msg = err instanceof Error ? err.message : t('error');
        setErrorMessage(msg);
      }
    } finally {
      setIsDownloading(false);
      abortControllerRef.current = null;
      refreshStatus();
    }
  };

  const handlePauseDownload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsDownloading(false);
    refreshStatus();
  };

  const handleClearCache = async () => {
    if (isDownloading) {
      handlePauseDownload();
    }
    await clearOfflinePages();
    setCachedCount(0);
    setIsCleared(true);
    setTimeout(() => setIsCleared(false), 3000);
  };

  if (!isOpen) return null;

  const percentage = Math.round((cachedCount / TOTAL_QURAN_PAGES) * 100);
  const isComplete = cachedCount >= TOTAL_QURAN_PAGES;

  const bgColor = nightMode ? '#0D1F17' : '#FBF8EF';
  const cardBg = nightMode ? '#142A1F' : '#FFFFFF';
  const textColor = nightMode ? '#E8E4D9' : '#17231D';
  const subTextColor = nightMode ? '#9EAA9F' : '#5C6B64';
  const borderColor = nightMode ? 'rgba(200, 168, 91, 0.25)' : 'rgba(18, 59, 42, 0.12)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={() => {
        if (!isDownloading) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-modal-title"
    >
      {/* Modal Dialog */}
      <div
        className="relative w-full max-w-2xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl border-2 flex flex-col overflow-y-auto flash-modal-window"
        style={{
          backgroundColor: bgColor,
          borderColor: borderColor,
        }}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b mb-4 flash-modal-header" style={{ borderColor }}>
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-xs"
              style={{ backgroundColor: 'rgba(200, 168, 91, 0.18)', color: '#C8A85B' }}
            >
              📥
            </div>
            <div>
              <h2
                id="offline-modal-title"
                className="text-lg font-bold"
                style={{ color: '#123B2A', fontFamily: "'Tajawal', sans-serif" }}
              >
                {t('offline_download_title')}
              </h2>
              <p className="text-xs" style={{ color: subTextColor }}>
                {t('offline_download_sub')}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-black/5 active:scale-95 transition cursor-pointer"
            aria-label={t('close')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Status Card */}
        <div
          className="rounded-2xl p-4 mb-4 border shadow-xs"
          style={{ backgroundColor: cardBg, borderColor }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold" style={{ color: textColor }}>
              {t('download_mushaf')}:
            </span>
            <span
              className="text-xs font-bold px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: isComplete
                  ? 'rgba(16, 185, 129, 0.15)'
                  : isDownloading
                  ? 'rgba(200, 168, 91, 0.2)'
                  : 'rgba(18, 59, 42, 0.08)',
                color: isComplete ? '#059669' : '#C8A85B',
              }}
            >
              {isComplete
                ? `100% ${t('downloaded')}`
                : isDownloading
                ? `${t('loading')} ${currentPageDownloading || cachedCount} (${percentage}%)`
                : cachedCount > 0
                ? `${percentage}%`
                : t('offline')}
            </span>
          </div>

          {/* Progress Bar */}
          <div
            className="w-full h-3 rounded-full overflow-hidden mb-2 relative"
            style={{ backgroundColor: nightMode ? '#08140E' : '#E8EFEA' }}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${isDownloading ? 'animate-pulse' : ''}`}
              style={{
                width: `${percentage}%`,
                background: isComplete
                  ? 'linear-gradient(90deg, #10B981, #059669)'
                  : 'linear-gradient(90deg, #C8A85B, #0B5B43)',
              }}
            />
          </div>

          {/* Progress Stats */}
          <div className="flex items-center justify-between text-xs" style={{ color: subTextColor }}>
            <span>
              {cachedCount} / {TOTAL_QURAN_PAGES} {t('page')}
            </span>
            <span className="font-bold text-sm" style={{ color: '#123B2A' }}>
              {percentage}%
            </span>
            <span>~48 MB</span>
          </div>
        </div>

        {/* Notice & Instructions */}
        <div className="mb-5 space-y-2 text-xs leading-relaxed" style={{ color: subTextColor }}>
          {isComplete ? (
            <div
              className="p-3 rounded-xl flex items-start gap-2.5"
              style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', color: '#065F46' }}
            >
              <span className="text-base">✅</span>
              <div>
                <p className="font-bold mb-0.5">{t('download_complete_msg')}</p>
              </div>
            </div>
          ) : (
            <div
              className="p-3 rounded-xl flex items-start gap-2.5"
              style={{ backgroundColor: 'rgba(200, 168, 91, 0.12)', color: '#785610' }}
            >
              <span className="text-base">💡</span>
              <div>
                <p className="font-bold mb-0.5">{t('offline_download_title')}</p>
                <p className="opacity-90">{t('offline_download_sub')}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-100 text-red-700 text-xs flex items-center gap-2">
              <span>⚠️</span>
              <span>{errorMessage}</span>
            </div>
          )}

          {isCleared && (
            <div className="p-3 rounded-xl bg-green-100 text-green-700 text-xs flex items-center gap-2">
              <span>🗑️</span>
              <span>{t('done')}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          {!isComplete && (
            <>
              {!isDownloading ? (
                <button
                  type="button"
                  onClick={handleStartDownload}
                  className="w-full py-3.5 px-4 rounded-2xl text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
                  style={{
                    backgroundColor: '#123B2A',
                    fontFamily: "'Tajawal', sans-serif",
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>{t('start_download_btn')}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePauseDownload}
                  className="w-full py-3.5 px-4 rounded-2xl text-white font-bold text-sm shadow-md flex items-center justify-center gap-2.5 active:scale-98 transition bg-amber-600 hover:bg-amber-700 cursor-pointer"
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>{t('pause_download_btn')} ({t('page')} {currentPageDownloading || cachedCount})</span>
                </button>
              )}
            </>
          )}

          {isComplete && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push('/mushaf?page=1');
                }}
                className="w-full py-3.5 px-4 rounded-2xl text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 active:scale-98 transition cursor-pointer"
                style={{
                  backgroundColor: '#123B2A',
                  fontFamily: "'Tajawal', sans-serif",
                }}
              >
                <span>📖</span>
                <span>{t('open_mushaf')}</span>
              </button>
            </div>
          )}

          {/* Secondary Action: Clear or Close */}
          <div className="flex items-center gap-2 pt-1">
            {cachedCount > 0 && !isDownloading && (
              <button
                type="button"
                onClick={handleClearCache}
                className="flex-1 py-2.5 px-3 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 active:scale-98 transition border border-red-200 cursor-pointer"
              >
                {t('clear_download_btn')}
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold active:scale-98 transition cursor-pointer"
              style={{
                backgroundColor: 'rgba(18, 59, 42, 0.08)',
                color: '#123B2A',
              }}
            >
              {t('close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
