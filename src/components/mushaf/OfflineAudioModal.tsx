'use client';

import { useState, useEffect, useMemo, useId, useCallback, useRef } from 'react';
import { POPULAR_RECITERS, SURAH_METADATA, isSurahAvailableForReciter, SHEIKH_RIFAT_AVAILABLE_SURAHS } from '@/lib/quran-meta';
import {
  isAudioDownloaded,
  downloadSurahAudio,
  deleteOfflineAudio,
  getDownloadedSurahsForReciter,
  getDownloadedAudioTotalSize,
} from '@/lib/offline-audio-manager';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedReciterName, getLocalizedSurahName, formatSurahLabel } from '@/lib/localized-data';

interface OfflineAudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedReciterId: number;
  currentSurah?: number;
  onSelectReciter?: (id: number) => void;
}

export default function OfflineAudioModal({
  isOpen,
  onClose,
  selectedReciterId,
  currentSurah = 1,
  onSelectReciter,
}: OfflineAudioModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [activeReciterId, setActiveReciterId] = useState<number>(selectedReciterId);
  const [downloadedSurahs, setDownloadedSurahs] = useState<number[]>([]);
  const [downloadingSurah, setDownloadingSurah] = useState<number | null>(null);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [batchDownloading, setBatchDownloading] = useState<boolean>(false);
  const [batchStatus, setBatchStatus] = useState<string>('');
  const [totalSizeMB, setTotalSizeMB] = useState<string>('0');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const cancelBatchRef = useRef<boolean>(false);
  const titleId = useId();

  const allSurahs = useMemo(() => Object.values(SURAH_METADATA), []);
  const currentReciter = POPULAR_RECITERS.find((r) => r.id === activeReciterId) || POPULAR_RECITERS[0];

  const refreshDownloadedList = useCallback(async () => {
    const list = await getDownloadedSurahsForReciter(activeReciterId);
    setDownloadedSurahs(list);
    const bytes = await getDownloadedAudioTotalSize();
    setTotalSizeMB((bytes / (1024 * 1024)).toFixed(1));
  }, [activeReciterId]);

  useEffect(() => {
    setActiveReciterId(selectedReciterId);
  }, [selectedReciterId]);

  useEffect(() => {
    if (isOpen) {
      refreshDownloadedList();
    }
  }, [isOpen, refreshDownloadedList]);

  useEffect(() => {
    const handleUpdate = () => refreshDownloadedList();
    window.addEventListener('noor-offline-audio-updated', handleUpdate);
    return () => window.removeEventListener('noor-offline-audio-updated', handleUpdate);
  }, [refreshDownloadedList]);

  const handleDownloadSingle = async (surahNum: number) => {
    if (downloadingSurah !== null || batchDownloading) return;
    setDownloadingSurah(surahNum);
    setDownloadProgress(10);

    const success = await downloadSurahAudio(activeReciterId, surahNum, (p) => {
      setDownloadProgress(p);
    });

    setDownloadingSurah(null);
    setDownloadProgress(0);
    if (success) {
      await refreshDownloadedList();
    }
  };

  const handleDeleteSingle = async (surahNum: number) => {
    if (confirm(`${t('delete_surah_audio_btn')} (${getLocalizedSurahName(surahNum, lang)})?`)) {
      await deleteOfflineAudio(activeReciterId, surahNum);
      await refreshDownloadedList();
    }
  };

  const handleDownloadBatch = async (surahs: number[], label: string) => {
    if (batchDownloading || downloadingSurah !== null) return;
    const validSurahs = surahs.filter((num) => isSurahAvailableForReciter(activeReciterId, num));
    if (validSurahs.length === 0) {
      return;
    }
    const toDownload = validSurahs.filter((num) => !downloadedSurahs.includes(num));
    if (toDownload.length === 0) {
      return;
    }

    cancelBatchRef.current = false;
    setBatchDownloading(true);
    let done = 0;
    for (const num of toDownload) {
      if (cancelBatchRef.current) break;
      const pct = Math.round((done / toDownload.length) * 100);
      setBatchStatus(`(${done + 1}/${toDownload.length} - ${pct}%): ${SURAH_METADATA[num]?.name || num}`);
      await downloadSurahAudio(activeReciterId, num);
      done++;
      await refreshDownloadedList();
    }
    setBatchDownloading(false);
    setBatchStatus('');
  };

  const handleCancelBatch = () => {
    cancelBatchRef.current = true;
    setBatchStatus('...');
  };

  if (!isOpen) return null;

  const filteredSurahs = allSurahs.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      s.name.includes(q) ||
      s.number.toString().includes(q) ||
      (s.englishName && s.englishName.toLowerCase().includes(q)) ||
      getLocalizedSurahName(s.number, lang).toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl my-auto h-[95vh] sm:h-[94vh] max-h-[96vh] bg-[#123B2A] text-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-2xl border-2 border-[#C8A85B]/60 flex flex-col overflow-hidden flash-modal-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3 flex-shrink-0 flash-modal-header">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">📥</span>
            <div>
              <h3 id={titleId} className="font-bold text-base text-[#F7EED8]" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {t('offline_audio_modal_title')}
              </h3>
              <p className="text-[11px] text-white/70">
                {t('offline_audio_modal_sub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
            aria-label={t('close')}
          >
            ✕
          </button>
        </div>

        {/* Sheikh Selector & Space Summary */}
        <div className="my-3 flex flex-col gap-2 flex-shrink-0">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs text-[#C8A85B] font-bold">{t('select_sheikh')}</label>
            <span className="text-[11px] text-emerald-300 font-bold bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
              {downloadedSurahs.length} {t('surah')} ({totalSizeMB} MB)
            </span>
          </div>

          <select
            value={activeReciterId}
            onChange={(e) => {
              const newId = parseInt(e.target.value, 10);
              setActiveReciterId(newId);
              if (onSelectReciter) onSelectReciter(newId);
            }}
            className="w-full bg-black/35 text-white font-bold text-xs p-2.5 rounded-xl border border-[#C8A85B]/50 focus:outline-none cursor-pointer"
            style={{ fontFamily: "'Tajawal', sans-serif" }}
          >
            {POPULAR_RECITERS.map((r) => (
              <option key={r.id} value={r.id} className="bg-[#123B2A] text-white">
                {getLocalizedReciterName(r.id, lang)}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Batch Download Presets */}
        <div className="mb-3 flex flex-col gap-1.5 flex-shrink-0 bg-black/20 p-2.5 rounded-2xl border border-white/10">
          <span className="text-[10px] text-white/70 font-bold">{t('multi_surah_presets_title')}</span>
          <div className="grid grid-cols-2 gap-1.5 text-xs">
            {/* Current Surah */}
            <button
              type="button"
              disabled={
                batchDownloading ||
                downloadedSurahs.includes(currentSurah) ||
                (activeReciterId === 114 && !isSurahAvailableForReciter(114, currentSurah))
              }
              onClick={() => handleDownloadSingle(currentSurah)}
              className={`py-1.5 px-2 rounded-xl font-bold transition text-[11px] flex items-center justify-center gap-1 border ${
                downloadedSurahs.includes(currentSurah)
                  ? 'bg-emerald-600/40 text-emerald-200 border-emerald-500/40 cursor-default'
                  : activeReciterId === 114 && !isSurahAvailableForReciter(114, currentSurah)
                  ? 'bg-white/5 text-white/40 border-white/10 cursor-not-allowed'
                  : 'bg-[#C8A85B] text-[#123B2A] hover:bg-[#d4b66d] border-[#C8A85B] cursor-pointer'
              }`}
            >
              <span>{downloadedSurahs.includes(currentSurah) ? '✓' : '📥'}</span>
              <span>{formatSurahLabel(currentSurah, lang)}</span>
            </button>

            {/* Full Mushaf or Sheikh Rifat 31 Surahs */}
            <button
              type="button"
              disabled={batchDownloading}
              onClick={() => {
                if (activeReciterId === 114) {
                  handleDownloadBatch([...SHEIKH_RIFAT_AVAILABLE_SURAHS], 'Sheikh Rifat (31)');
                } else {
                  const arr = Array.from({ length: 114 }, (_, i) => i + 1);
                  handleDownloadBatch(arr, 'Full Quran (114)');
                }
              }}
              className={`py-1.5 px-2 rounded-xl font-bold transition text-[11px] flex items-center justify-center gap-1 border ${
                (activeReciterId === 114
                  ? SHEIKH_RIFAT_AVAILABLE_SURAHS.every((s) => downloadedSurahs.includes(s))
                  : downloadedSurahs.length === 114)
                  ? 'bg-emerald-600/40 text-emerald-200 border-emerald-500/40 cursor-default'
                  : 'bg-[#C8A85B]/20 hover:bg-[#C8A85B]/30 text-[#C8A85B] border-[#C8A85B]/50 cursor-pointer shadow-xs'
              }`}
            >
              <span>{activeReciterId === 114 ? '📻' : '🕌'}</span>
              <span>{activeReciterId === 114 ? '31' : '114'} {t('surah')}</span>
              {(activeReciterId === 114
                ? SHEIKH_RIFAT_AVAILABLE_SURAHS.every((s) => downloadedSurahs.includes(s))
                : downloadedSurahs.length === 114) && <span className="text-[10px]">✓</span>}
            </button>

            {/* Popular Surahs */}
            <button
              type="button"
              disabled={batchDownloading}
              onClick={() => {
                handleDownloadBatch([18, 36, 55, 56, 67], 'Popular Surahs');
              }}
              className="py-1.5 px-2 rounded-xl font-bold transition text-[11px] bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer flex items-center justify-center gap-1"
            >
              <span>⭐</span>
              <span>18, 36, 55, 56, 67</span>
            </button>

            {/* Juz Amma (78 to 114) */}
            <button
              type="button"
              disabled={batchDownloading}
              onClick={() => {
                const arr = Array.from({ length: 37 }, (_, i) => 78 + i);
                handleDownloadBatch(arr, 'Juz Amma (37)');
              }}
              className="py-1.5 px-2 rounded-xl font-bold transition text-[11px] bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer flex items-center justify-center gap-1"
            >
              <span>📖</span>
              <span>{t('juz')} 30 (78-114)</span>
            </button>
          </div>

          {/* Batch Status */}
          {batchDownloading && (
            <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs text-[#C8A85B]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-3.5 h-3.5 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin shrink-0" />
                <span className="truncate">{batchStatus}</span>
              </div>
              <button
                type="button"
                onClick={handleCancelBatch}
                className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 border border-red-500/40 text-[10px] font-bold cursor-pointer shrink-0 transition"
              >
                {t('cancel')}
              </button>
            </div>
          )}
        </div>

        {/* Search */}
        <div className="relative mb-2 flex-shrink-0">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('search_surahs_placeholder')}
            className="w-full bg-black/30 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-[#C8A85B]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className={`absolute ${isRtl ? 'left-2.5' : 'right-2.5'} top-1/2 -translate-y-1/2 text-white/50 hover:text-white text-xs cursor-pointer`}
            >
              ✕
            </button>
          )}
        </div>

        {/* Surahs Scrollable List */}
        <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 divide-y divide-white/5 scrollbar-thin">
          {filteredSurahs.map((meta) => {
            const isDownloaded = downloadedSurahs.includes(meta.number);
            const isCurrentlyDownloading = downloadingSurah === meta.number;

            return (
              <div
                key={meta.number}
                className="pt-1.5 flex items-center justify-between py-1 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-white/10 text-white/70 flex items-center justify-center text-[10px] font-bold flex-shrink-0">
                    {meta.number}
                  </span>
                  <div className="truncate">
                    <span className="font-bold text-white block text-sm" style={{ fontFamily: lang === 'ar' ? "'Amiri', serif" : "'Tajawal', sans-serif" }}>
                      {formatSurahLabel(meta.number, lang)} {lang !== 'ar' ? `(${meta.name})` : ''}
                    </span>
                    <span className="text-[10px] text-white/60">
                      {meta.versesCount} {t('ayah')} • {t('page')} {meta.startPage}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {isCurrentlyDownloading ? (
                    <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#C8A85B]/20 text-[#C8A85B] text-[11px] font-bold">
                      <span className="w-3 h-3 border-2 border-[#C8A85B] border-t-transparent rounded-full animate-spin" />
                      <span>{downloadProgress}%</span>
                    </div>
                  ) : isDownloaded ? (
                    <div className="flex items-center gap-1">
                      <span className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 font-bold text-[10px] border border-emerald-500/30">
                        ✓ {t('downloaded')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSingle(meta.number)}
                        className="p-1 rounded-lg hover:bg-red-500/20 text-red-300 transition cursor-pointer"
                        title={t('delete_surah_audio_btn')}
                      >
                        🗑
                      </button>
                    </div>
                  ) : activeReciterId === 114 && !isSurahAvailableForReciter(114, meta.number) ? (
                    <span
                      className="px-2 py-1 rounded-lg bg-white/5 text-white/40 font-medium text-[10px] border border-white/10"
                    >
                      -
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={batchDownloading}
                      onClick={() => handleDownloadSingle(meta.number)}
                      className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-[#C8A85B] hover:text-[#123B2A] text-white font-bold text-[11px] transition cursor-pointer flex items-center gap-1 border border-white/15"
                    >
                      <span>📥</span>
                      <span>{t('download_surah_audio_btn')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
