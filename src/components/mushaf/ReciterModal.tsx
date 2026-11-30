'use client';

import { useState, useEffect } from 'react';
import { POPULAR_RECITERS, type ReciterInfo } from '@/lib/quran-meta';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedReciterName } from '@/lib/localized-data';

interface ReciterModalProps {
  isOpen: boolean;
  selectedReciterId: number;
  onSelectReciter: (id: number, name: string) => void;
  onClose: () => void;
  nightMode?: boolean;
  onOpenOfflineAudio?: () => void;
}

export default function ReciterModal({
  isOpen,
  selectedReciterId,
  onSelectReciter,
  onClose,
  nightMode = false,
  onOpenOfflineAudio,
}: ReciterModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [reciters, setReciters] = useState<ReciterInfo[]>(POPULAR_RECITERS);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/quran/reciters')
      .then((res) => {
        if (!res.ok) return null;
        return res.json() as Promise<{
          reciters?: Array<{
            id: number;
            name?: string;
            reciter_name?: string;
            englishName?: string;
            style?: string;
          }>;
        }>;
      })
      .then((data) => {
        if (data?.reciters && Array.isArray(data.reciters) && data.reciters.length > 0) {
          const mapped: ReciterInfo[] = data.reciters
            .filter((r) => r && typeof r.id === 'number')
            .map((r) => ({
              id: r.id,
              name: r.name || r.reciter_name || `قارئ ${r.id}`,
              englishName: r.englishName || r.reciter_name || r.style || '',
            }));

          const ids = new Set(POPULAR_RECITERS.map((p) => p.id));
          const additions = mapped.filter((m) => !ids.has(m.id) && m.name);
          setReciters([...POPULAR_RECITERS, ...additions]);
        }
      })
      .catch(() => {});
  }, []);

  if (!isOpen) return null;

  const query = (search || '').toLowerCase().trim();
  const filtered = reciters.filter((r) => {
    if (!r) return false;
    if (!query) return true;
    const nameStr = (r.name || '').toLowerCase();
    const engStr = (r.englishName || '').toLowerCase();
    const locStr = getLocalizedReciterName(r.id, lang).toLowerCase();
    return nameStr.includes(query) || engStr.includes(query) || locStr.includes(query);
  });

  const bgColor = nightMode ? '#142A1F' : '#FBF8EF';
  const textColor = nightMode ? '#E8E4D9' : '#17231D';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('select_reciter')}
    >
      {/* Modal */}
      <div
        className="relative w-full max-w-2xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl border-2 border-[#C8A85B]/60 flash-modal-window"
        style={{ backgroundColor: bgColor, color: textColor }}
        dir={isRtl ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 flash-modal-header"
          style={{ backgroundColor: '#123B2A', color: 'white' }}
        >
          <div className="flex items-center gap-2">
            <span className="text-xl">🎙️</span>
            <h2 className="text-lg font-bold" style={{ fontFamily: "'Tajawal', sans-serif" }}>
              {t('select_reciter')}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label={t('close')}
            className="p-2 rounded-full hover:bg-white/10 cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b" style={{ borderColor: 'rgba(200,168,91,0.2)' }}>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search_reciter_placeholder')}
            className="w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none"
            style={{
              borderColor: '#C8A85B',
              backgroundColor: nightMode ? '#0D1F17' : 'white',
              color: textColor,
              fontFamily: "'Tajawal', sans-serif",
            }}
          />
        </div>

        {/* Offline Audio Banner */}
        {onOpenOfflineAudio && (
          <div className="px-3 pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOfflineAudio();
              }}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-[#C8A85B]/15 hover:bg-[#C8A85B]/25 text-[#C8A85B] border border-[#C8A85B]/40 font-bold text-xs transition-all cursor-pointer shadow-xs"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              <div className="flex items-center gap-2">
                <span className="text-base">📥</span>
                <div className={isRtl ? 'text-right' : 'text-left'}>
                  <div className="font-extrabold text-[#C8A85B]">{t('offline_audio_modal_title')}</div>
                  <div className="text-[10px] text-white/70">{t('offline_audio_modal_sub')}</div>
                </div>
              </div>
              <span className="text-sm font-bold bg-[#C8A85B] text-[#123B2A] px-2 py-0.5 rounded-lg">{t('done')}</span>
            </button>
          </div>
        )}

        {/* Reciters List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {filtered.map((reciter) => {
            const isSelected = reciter.id === selectedReciterId;
            const locName = getLocalizedReciterName(reciter.id, lang);
            return (
              <button
                key={reciter.id}
                onClick={() => {
                  onSelectReciter(reciter.id, locName || reciter.name);
                  onClose();
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl transition-all border cursor-pointer ${isRtl ? 'text-right' : 'text-left'}`}
                style={{
                  backgroundColor: isSelected
                    ? 'rgba(200,168,91,0.18)'
                    : nightMode ? '#0D1F17' : 'white',
                  borderColor: isSelected ? '#C8A85B' : 'rgba(18,59,42,0.08)',
                }}
              >
                <div>
                  <p
                    className="font-bold text-base"
                    style={{
                      fontFamily: "'Tajawal', sans-serif",
                      color: isSelected ? '#C8A85B' : textColor,
                    }}
                  >
                    {locName}
                  </p>
                  {lang !== 'ar' && reciter.name && reciter.name !== locName ? (
                    <p className="text-xs opacity-60 mt-0.5" style={{ fontFamily: "'Amiri', serif" }}>{reciter.name}</p>
                  ) : reciter.englishName ? (
                    <p className="text-xs opacity-60 mt-0.5">{reciter.englishName}</p>
                  ) : null}
                </div>

                {isSelected && (
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                    style={{ backgroundColor: '#C8A85B' }}
                  >
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
