'use client';

import type { UserSettings } from '@/types/quran';
import { POPULAR_RECITERS } from '@/lib/quran-meta';
import { TAFSIR_RESOURCES } from '@/components/mushaf/PageVersesTafsirDrawer';
import { SUPPORTED_LANGUAGES, setAppLanguage, useTranslation } from '@/lib/i18n';
import { getLocalizedReciterName, getLocalizedTafsirOption } from '@/lib/localized-data';

interface SettingsPanelProps {
  settings: UserSettings;
  onClose: () => void;
  onUpdateSettings: (settings: Partial<UserSettings>) => void;
  onOpenReciterSelect?: () => void;
}

export default function SettingsPanel({
  settings,
  onClose,
  onUpdateSettings,
  onOpenReciterSelect,
}: SettingsPanelProps) {
  const { t, isRtl, lang } = useTranslation();
  const reciterObj = POPULAR_RECITERS.find((r) => r.id === settings.selectedReciterId);
  const reciterName = reciterObj ? getLocalizedReciterName(reciterObj.id, lang) : getLocalizedReciterName(7, lang);
  return (
    <>
      <div
        className="fixed inset-0 z-40"
        style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        onClick={onClose}
      />
      <div
        className="fixed bottom-0 left-0 right-0 z-50 rounded-t-3xl px-6 pt-4 pb-8 border-t-2 border-[#C8A85B] flash-modal-window"
        style={{ backgroundColor: '#FBF8EF', animation: 'slideUp 0.3s ease-out' }}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        <div className="w-10 h-1 rounded-full mx-auto mb-6" style={{ backgroundColor: '#C8A85B' }} />

        <h3
          className="text-lg font-bold mb-6 text-center"
          style={{ color: '#123B2A', fontFamily: "'Tajawal', sans-serif" }}
        >
          {t('settings', 'الإعدادات')}
        </h3>

        {/* Font Size (for verse mode) */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-3" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('font_size', 'حجم الخط')} ({t('verse_mode', 'عرض آية آية')})
          </label>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => onUpdateSettings({ fontSize: Math.max(18, settings.fontSize - 2) })}
              className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold cursor-pointer"
              style={{ backgroundColor: 'rgba(18,59,42,0.1)', color: '#123B2A' }}
              aria-label="-"
            >
              −
            </button>
            <span className="text-lg font-medium min-w-[3rem] text-center" style={{ color: '#123B2A' }}>
              {settings.fontSize}
            </span>
            <button
              onClick={() => onUpdateSettings({ fontSize: Math.min(48, settings.fontSize + 2) })}
              className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold cursor-pointer"
              style={{ backgroundColor: 'rgba(18,59,42,0.1)', color: '#123B2A' }}
              aria-label="+"
            >
              +
            </button>
            <button
              onClick={() => onUpdateSettings({ fontSize: 28 })}
              className="px-3 py-1 text-xs rounded-lg cursor-pointer"
              style={{ backgroundColor: 'rgba(200,168,91,0.2)', color: '#C8A85B' }}
            >
              {t('retry', 'إعادة ضبط')}
            </button>
          </div>
        </div>

        {/* Page Zoom (for Mushaf and landscape mode) */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
              {t('mushaf_mode', 'مقياس تكبير صفحة المصحف')}
            </label>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#C8A85B]/20 text-[#123B2A]">
              {settings.pageZoom || 100}%
            </span>
          </div>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => onUpdateSettings({ pageZoom: Math.max(70, (settings.pageZoom || 100) - 15) })}
              className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold cursor-pointer"
              style={{ backgroundColor: 'rgba(18,59,42,0.1)', color: '#123B2A' }}
              aria-label="-"
            >
              −
            </button>
            <span className="text-lg font-bold min-w-[3.5rem] text-center" style={{ color: '#123B2A' }}>
              {settings.pageZoom || 100}%
            </span>
            <button
              onClick={() => onUpdateSettings({ pageZoom: Math.min(250, (settings.pageZoom || 100) + 15) })}
              className="w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold cursor-pointer"
              style={{ backgroundColor: 'rgba(18,59,42,0.1)', color: '#123B2A' }}
              aria-label="+"
            >
              +
            </button>
            <button
              onClick={() => onUpdateSettings({ pageZoom: 100 })}
              className="px-3 py-1 text-xs rounded-lg cursor-pointer font-bold"
              style={{ backgroundColor: 'rgba(200,168,91,0.2)', color: '#C8A85B' }}
            >
              {t('retry', 'إعادة ضبط')} (100%)
            </button>
          </div>
        </div>

        {/* Night Mode */}
        <div className="mb-6 flex items-center justify-between">
          <span className="text-sm font-medium" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('night_mode', 'الوضع الليلي')}
          </span>
          <button
            onClick={() => onUpdateSettings({ nightMode: !settings.nightMode })}
            className="relative w-14 h-8 rounded-full transition-colors"
            style={{ backgroundColor: settings.nightMode ? '#C8A85B' : 'rgba(18,59,42,0.2)' }}
            role="switch"
            aria-checked={settings.nightMode}
            aria-label={t('night_mode', 'الوضع الليلي')}
          >
            <div
              className="absolute top-1 w-6 h-6 rounded-full bg-white shadow transition-all"
              style={{ right: settings.nightMode ? '2px' : 'calc(100% - 26px)' }}
            />
          </button>
        </div>

        {/* Reading Mode */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-3" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('reading_mode', 'وضع القراءة')}
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => onUpdateSettings({ readingMode: 'mushaf' })}
              className="py-3 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors"
              style={{
                backgroundColor: settings.readingMode === 'mushaf' ? '#123B2A' : 'rgba(18,59,42,0.1)',
                color: settings.readingMode === 'mushaf' ? 'white' : '#123B2A',
                fontFamily: "'Tajawal', sans-serif",
              }}
            >
              {t('mushaf_mode', 'مصحف المدينة')} 📖
            </button>
            <button
              onClick={() => onUpdateSettings({ readingMode: 'verse' })}
              className="py-3 px-2 rounded-xl text-xs sm:text-sm font-bold transition-colors"
              style={{
                backgroundColor: settings.readingMode === 'verse' ? '#123B2A' : 'rgba(18,59,42,0.1)',
                color: settings.readingMode === 'verse' ? 'white' : '#123B2A',
                fontFamily: "'Tajawal', sans-serif",
              }}
            >
              {t('verse_mode', 'نصي (آية آية)')} 📝
            </button>
          </div>
        </div>

        {/* Reciter Selector */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('select_reciter', 'القارئ المفضل')}
          </label>
          <button
            type="button"
            onClick={onOpenReciterSelect}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-colors hover:border-[#C8A85B]"
            style={{
              backgroundColor: 'white',
              borderColor: '#C8A85B',
              color: '#17231D',
              fontFamily: "'Tajawal', sans-serif",
            }}
          >
            <span className="font-medium text-sm">{reciterName}</span>
            <span className="text-xs font-bold" style={{ color: '#C8A85B' }}>
              {t('edit', 'تغيير')} ▾
            </span>
          </button>
        </div>

        {/* Preferred Tafsir Selector */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('tafsir', 'كتاب التفسير المفضل')}
          </label>
          <select
            value={settings.selectedTafsirId || 16}
            onChange={(e) => onUpdateSettings({ selectedTafsirId: parseInt(e.target.value, 10) })}
            className="w-full px-4 py-3 rounded-xl border text-sm font-bold shadow-xs cursor-pointer focus:outline-none"
            style={{
              backgroundColor: 'white',
              borderColor: '#C8A85B',
              color: '#17231D',
              fontFamily: "'Tajawal', sans-serif",
            }}
          >
            {TAFSIR_RESOURCES.map((item) => {
              const loc = getLocalizedTafsirOption(item, lang);
              return (
                <option key={item.id} value={item.id}>
                  {loc.name} — {loc.author}
                </option>
              );
            })}
          </select>
        </div>

        {/* App Language Selector */}
        <div className="mb-6">
          <label className="block text-sm font-medium mb-2" style={{ color: '#17231D', fontFamily: "'Tajawal', sans-serif" }}>
            {t('language', 'لغة التطبيق')} / Language / زبان / Dil / Langue
          </label>
          <div className="grid grid-cols-2 gap-2">
            {SUPPORTED_LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setAppLanguage(item.code);
                  onUpdateSettings({ language: item.code });
                }}
                className={`py-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                  (settings.language || 'ar') === item.code
                    ? 'bg-[#123B2A] text-[#FFD700] border-[#C8A85B]'
                    : 'bg-white text-[#123B2A] border-[#C8A85B]/40 hover:bg-[#123B2A]/5'
                }`}
              >
                <span>{item.flag}</span>
                <span>{item.nativeName}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onClose}
          className="w-full py-3 rounded-xl font-medium text-white cursor-pointer"
          style={{ backgroundColor: '#123B2A', fontFamily: "'Tajawal', sans-serif" }}
        >
          {t('done', 'تم')}
        </button>
      </div>
    </>
  );
}
