'use client';

import { useState } from 'react';
import type { Verse } from '@/types/quran';
import { useTranslation } from '@/lib/i18n';

interface AyahActionsProps {
  verse: Verse;
  isBookmarked: boolean;
  onClose: () => void;
  onPlay: () => void;
  onPlayRepeat?: (count: number) => void;
  onPlayRangeRepeat?: (startAyah: number, endAyah: number, repeats: number, mode?: 'each_verse' | 'whole_range') => void;
  onCorrection: () => void;
  onTafsir: () => void;
  onBookmark: () => void;
  onCopy: () => void;
  onShare: () => void;
  onAddNote: () => void;
}

export default function AyahActions({
  verse,
  isBookmarked,
  onClose,
  onPlay,
  onPlayRepeat,
  onPlayRangeRepeat,
  onCorrection,
  onTafsir,
  onBookmark,
  onCopy,
  onShare,
  onAddNote,
}: AyahActionsProps) {
  const { t, isRtl } = useTranslation();
  const [showRangePicker, setShowRangePicker] = useState(false);
  const [rangeStart, setRangeStart] = useState<number>(verse.verseNumber);
  const [rangeEnd, setRangeEnd] = useState<number>(verse.verseNumber + 2);
  const [repeatsCount, setRepeatsCount] = useState<number>(3);
  const [repeatMode, setRepeatMode] = useState<'each_verse' | 'whole_range'>('each_verse');

  const actions = [
    { label: t('play'), icon: '▶', onClick: onPlay },
    {
      label: t('ayah_repeat_3x'),
      icon: '🔂',
      onClick: () => (onPlayRepeat ? onPlayRepeat(3) : onPlay()),
    },
    {
      label: t('range_repeat'),
      icon: '🔁',
      onClick: () => setShowRangePicker(!showRangePicker),
    },
    { label: t('verses_correction'), icon: '🎙️', onClick: onCorrection },
    { label: t('tafsir'), icon: '📖', onClick: onTafsir },
    { label: isBookmarked ? t('remove') : t('save'), icon: '🔖', onClick: onBookmark },
    { label: t('add_note'), icon: '✏️', onClick: onAddNote },
    { label: t('copy'), icon: '📋', onClick: onCopy },
    { label: t('share'), icon: '🔗', onClick: onShare },
  ];

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onClick={onClose}
      />

      {/* Bottom Sheet */}
      <div
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl px-6 pt-4 pb-8 max-h-[85vh] overflow-y-auto border-t-2 border-[#C8A85B] flash-modal-window"
        style={{ backgroundColor: '#FBF8EF', animation: 'slideUp 0.3s ease-out' }}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Handle */}
        <div className="w-10 h-1 rounded-full mx-auto mb-4" style={{ backgroundColor: '#C8A85B' }} />

        {/* Verse reference */}
        <div className="text-center mb-4">
          <span
            className="text-sm font-medium px-3 py-1 rounded-full"
            style={{ backgroundColor: 'rgba(18,59,42,0.1)', color: '#123B2A' }}
          >
            {t('ayah')} {verse.verseKey}
          </span>
        </div>

        {/* Verse preview - Selectable and Copyable */}
        <div className="mb-5 px-3 py-2.5 rounded-2xl bg-white/70 border border-[#C8A85B]/40">
          <p
            className="text-center select-text cursor-text leading-relaxed font-bold text-base sm:text-lg"
            dir="rtl"
            style={{
              fontFamily: "'Amiri', serif",
              lineHeight: 2.2,
              color: '#123B2A',
              userSelect: 'text',
              WebkitUserSelect: 'text',
            }}
          >
            {verse.textUthmani}
          </p>
          <div className="mt-2 pt-1.5 border-t border-[#C8A85B]/20 flex items-center justify-between text-[11px] text-gray-500 font-medium">
            <span>{t('ayah_hint_select')}</span>
            <button
              type="button"
              onClick={onCopy}
              className="text-[#0B5B43] hover:text-[#123B2A] font-bold flex items-center gap-1 active:scale-95 transition"
            >
              <span>📋</span>
              <span>{t('copy_full_ayah')}</span>
            </button>
          </div>
        </div>

        {/* Range Looping Picker Box */}
        {showRangePicker && (
          <div className="mb-5 p-4 rounded-2xl bg-[#123B2A] text-white border border-[#C8A85B]/50 shadow-md">
            <div className="flex items-center justify-between mb-3">
              <span className="font-bold text-xs text-[#C8A85B] flex items-center gap-1.5">
                <span>🔁</span>
                <span>{t('range_repeat')}:</span>
              </span>
              <button
                type="button"
                onClick={() => setShowRangePicker(false)}
                className="text-white/60 hover:text-white text-xs cursor-pointer"
              >
                ✕ {t('close')}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <div>
                <label className="text-[10px] text-white/80 block mb-1">{t('from_ayah')}</label>
                <input
                  type="number"
                  min={1}
                  value={rangeStart}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10) || 1;
                    setRangeStart(v);
                    if (rangeEnd < v) setRangeEnd(v);
                  }}
                  className="w-full bg-[#0D281C] text-[#C8A85B] font-bold text-center text-sm py-2 rounded-xl border border-[#C8A85B]/40 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[10px] text-white/80 block mb-1">{t('to_ayah')}</label>
                <input
                  type="number"
                  min={rangeStart}
                  value={rangeEnd}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10) || rangeStart;
                    setRangeEnd(Math.max(rangeStart, v));
                  }}
                  className="w-full bg-[#0D281C] text-[#C8A85B] font-bold text-center text-sm py-2 rounded-xl border border-[#C8A85B]/40 focus:outline-none"
                />
              </div>
            </div>

            <div className="mb-3">
              <div className="text-[10px] text-white/80 mb-1">{t('repeat_count')}</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { count: 3, label: '3x' },
                  { count: 5, label: '5x' },
                  { count: 7, label: '7x' },
                  { count: 10, label: '10x' },
                  { count: 999, label: `∞ ${t('continuous_loop')}` },
                ].map((item) => (
                  <button
                    key={item.count}
                    type="button"
                    onClick={() => setRepeatsCount(item.count)}
                    className={`text-[10px] px-2 py-1 rounded-lg font-bold border transition cursor-pointer ${
                      repeatsCount === item.count
                        ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B]'
                        : 'bg-white/10 text-white border-white/20'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Repetition Mode */}
            <div className="mb-3">
              <div className="text-[10px] text-white/80 mb-1">{t('repeat_method')}</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setRepeatMode('each_verse')}
                  className={`text-[10px] py-1.5 px-2 rounded-lg font-bold border transition text-center cursor-pointer ${
                    repeatMode === 'each_verse'
                      ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B]'
                      : 'bg-white/10 text-white border-white/20'
                  }`}
                >
                  🔁 {t('each_verse_alone')}
                </button>
                <button
                  type="button"
                  onClick={() => setRepeatMode('whole_range')}
                  className={`text-[10px] py-1.5 px-2 rounded-lg font-bold border transition text-center cursor-pointer ${
                    repeatMode === 'whole_range'
                      ? 'bg-[#C8A85B] text-[#123B2A] border-[#C8A85B]'
                      : 'bg-white/10 text-white border-white/20'
                  }`}
                >
                  🔄 {t('whole_passage_together')}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (onPlayRangeRepeat) {
                  onPlayRangeRepeat(rangeStart, rangeEnd, repeatsCount, repeatMode);
                } else if (onPlayRepeat) {
                  onPlayRepeat(repeatsCount);
                }
                onClose();
              }}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#C8A85B] text-[#123B2A] hover:bg-[#d4b66d] transition shadow-sm cursor-pointer"
            >
              {t('start_loop')} [{rangeStart} - {rangeEnd}]
            </button>
          </div>
        )}

        {/* Actions grid */}
        <div className="grid grid-cols-3 gap-3">
          {actions.map((action) => (
            <button
              key={action.label}
              onClick={action.onClick}
              className="flex flex-col items-center gap-2 p-4 rounded-2xl transition-colors hover:bg-[#123B2A]/5 cursor-pointer"
            >
              <span className="text-2xl">{action.icon}</span>
              <span
                className="text-xs font-medium text-center"
                style={{ color: '#123B2A', fontFamily: "'Tajawal', sans-serif" }}
              >
                {action.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
