'use client';

import { useState, useEffect } from 'react';
import type { Verse } from '@/types/quran';
import { useTranslation } from '@/lib/i18n';
import { getLocalizedTafsirOption } from '@/lib/localized-data';

interface TafsirModalProps {
  verse: Verse;
  onClose: () => void;
  onPlayVerse?: (verse: Verse) => void;
  isPlayingAudio?: boolean;
}

interface TafsirData {
  text: string;
  resourceName?: string;
}

export const AVAILABLE_TAFSIRS = [
  { id: 16, name: 'التفسير الميسر', author: 'مجمع الملك فهد لطباعة المصحف الشريف' },
  { id: 91, name: 'تفسير السعدي', author: 'الشيخ عبد الرحمن بن ناصر السعدي' },
  { id: 14, name: 'تفسير ابن كثير', author: 'الإمام الحافظ ابن كثير' },
  { id: 15, name: 'تفسير الطبري', author: 'الإمام محمد بن جرير الطبري' },
  { id: 90, name: 'تفسير القرطبي', author: 'الإمام شمس الدين القرطبي' },
  { id: 94, name: 'تفسير البغوي', author: 'الإمام الحسين بن مسعود البغوي' },
  { id: 93, name: 'التفسير الوسيط', author: 'د. محمد سيد طنطاوي' },
];

export default function TafsirModal({
  verse,
  onClose,
  onPlayVerse,
  isPlayingAudio = false,
}: TafsirModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [tafsir, setTafsir] = useState<TafsirData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsirId, setTafsirId] = useState(16);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    const loadTafsir = async () => {
      try {
        const directRes = await fetch(
          `https://api.quran.com/api/v4/tafsirs/${tafsirId}/by_ayah/${verse.verseKey}?language=ar`
        );
        if (directRes.ok) {
          const data = await directRes.json();
          if (data?.tafsir?.text) {
            if (isMounted) {
              setTafsir({ text: data.tafsir.text, resourceName: data.tafsir.resource_name });
              setIsLoading(false);
            }
            return;
          }
        }
      } catch (err) {
        console.warn('Direct fetch failed, trying local proxy:', err);
      }

      try {
        const proxyRes = await fetch(`/api/quran/tafsir/${verse.verseKey}?tafsir_id=${tafsirId}`);
        if (proxyRes.ok) {
          const data = await proxyRes.json();
          if (data?.tafsir?.text) {
            if (isMounted) {
              setTafsir(data.tafsir);
              setIsLoading(false);
            }
            return;
          }
        }
      } catch (err) {
        console.error('All fetch attempts failed:', err);
      }

      if (isMounted) {
        setError(t('error'));
        setIsLoading(false);
      }
    };

    loadTafsir();

    return () => {
      isMounted = false;
    };
  }, [verse.verseKey, tafsirId, t]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1 sm:p-2 md:p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${t('tafsir_of_verse')} ${verse.verseKey}`}
    >
      {/* Modal */}
      <div
        className="relative w-full max-w-3xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto rounded-2xl sm:rounded-3xl overflow-hidden flex flex-col shadow-2xl border-2 border-[#C8A85B]/60 flash-modal-window"
        style={{ backgroundColor: '#FBF8EF' }}
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-4 sm:px-5 py-3.5 flash-modal-header"
          style={{ backgroundColor: '#123B2A', color: 'white' }}
        >
          <div className="flex items-center gap-2">
            <h2
              className="text-base sm:text-lg font-bold"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              {t('tafsir_of_verse')} {verse.verseKey}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onPlayVerse && (
              <button
                type="button"
                onClick={() => onPlayVerse(verse)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all shadow-xs cursor-pointer ${
                  isPlayingAudio
                    ? 'bg-[#C8A85B] text-[#123B2A] ring-2 ring-white animate-pulse'
                    : 'bg-[#C8A85B] hover:bg-[#b5954a] text-[#123B2A]'
                }`}
                style={{ fontFamily: "'Tajawal', sans-serif" }}
                title={isPlayingAudio ? t('stop') : t('play')}
              >
                <span className="text-xs">{isPlayingAudio ? '⏹' : '▶'}</span>
                <span>{isPlayingAudio ? t('stop') : t('play')}</span>
              </button>
            )}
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
        </div>

        {/* Tafsir source selector */}
        <div className="px-5 py-3 border-b" style={{ borderColor: 'rgba(200,168,91,0.3)' }}>
          <select
            value={tafsirId}
            onChange={(e) => setTafsirId(parseInt(e.target.value, 10))}
            className="w-full px-3 py-2 rounded-lg border text-sm font-bold cursor-pointer"
            style={{
              borderColor: '#C8A85B',
              color: '#17231D',
              backgroundColor: 'white',
              fontFamily: "'Tajawal', sans-serif",
            }}
          >
            {AVAILABLE_TAFSIRS.map((item) => {
              const localized = getLocalizedTafsirOption(item, lang);
              return (
                <option key={item.id} value={item.id}>
                  {localized.name} — {localized.author}
                </option>
              );
            })}
          </select>
        </div>

        {/* Verse text */}
        <div
          className="px-5 py-4 border-b"
          style={{ borderColor: 'rgba(200,168,91,0.3)', backgroundColor: 'rgba(18,59,42,0.03)' }}
        >
          <p
            dir="rtl"
            className="text-center"
            style={{
              fontFamily: "'Amiri', serif",
              fontSize: '1.3rem',
              lineHeight: 2.2,
              color: '#123B2A',
            }}
          >
            {verse.textUthmani}
          </p>
        </div>

        {/* Tafsir content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isLoading && (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="skeleton h-4 rounded" style={{ width: `${90 - i * 10}%` }} />
              ))}
            </div>
          )}

          {error && (
            <div className="text-center py-8">
              <p className="text-red-600 mb-3" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                {error}
              </p>
              <button
                onClick={() => { setIsLoading(true); setError(null); }}
                className="px-4 py-2 rounded-lg text-white text-sm cursor-pointer"
                style={{ backgroundColor: '#123B2A' }}
              >
                {t('retry')}
              </button>
            </div>
          )}

          {tafsir && !isLoading && (
            <div
              dir="rtl"
              className="prose prose-lg max-w-none font-bold [&_*]:font-bold [&_p]:font-bold"
              style={{
                fontFamily: "'Amiri', serif",
                fontSize: '1.1rem',
                fontWeight: 700,
                lineHeight: 2,
                color: '#17231D',
              }}
              dangerouslySetInnerHTML={{ __html: tafsir.text }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
