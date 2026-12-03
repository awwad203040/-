'use client';

import React from 'react';
import { useTranslation, SUPPORTED_LANGUAGES, SupportedLanguage } from '@/lib/i18n';
import { triggerHaptic } from '@/lib/accessibility';

interface LanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function LanguageModal({ isOpen, onClose }: LanguageModalProps) {
  const { lang, setLanguage, t, isRtl } = useTranslation();

  if (!isOpen) return null;

  const handleSelectLanguage = (code: SupportedLanguage) => {
    triggerHaptic('success');
    setLanguage(code);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-modal-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="relative bg-[#123B2A] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl w-full max-w-md p-5 text-white shadow-2xl flex flex-col gap-4 overflow-hidden flash-modal-window"
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C8A85B]/30 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl" aria-hidden="true">🌐</span>
            <div>
              <h2 id="language-modal-title" className="text-lg font-bold text-[#F7EED8]">
                {t('language')}
              </h2>
              <p className="text-xs text-[#C8A85B] mt-0.5">
                {t('select_language')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer transition active:scale-90"
          >
            ✕
          </button>
        </div>

        {/* Language Options List */}
        <div className="space-y-2.5 my-1">
          {SUPPORTED_LANGUAGES.map((item) => {
            const isSelected = item.code === lang;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelectLanguage(item.code)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#C8A85B]/20 border-[#C8A85B] ring-2 ring-[#C8A85B]/50'
                    : 'bg-white/5 border-white/10 hover:bg-white/10 hover:border-[#C8A85B]/50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-2xl" role="img" aria-label={item.name}>
                    {item.flag}
                  </span>
                  <div className={isRtl ? 'text-right' : 'text-left'}>
                    <div className="font-bold text-sm sm:text-base text-[#F7EED8]">
                      {item.nativeName}
                    </div>
                    <div className="text-xs text-white/60">
                      {item.name} {item.code === 'ar' ? '• الافتراضية' : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isSelected && (
                    <span className="w-6 h-6 rounded-full bg-[#C8A85B] text-[#123B2A] flex items-center justify-center text-xs font-black shadow-xs">
                      ✓
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Note / Info */}
        <div className="bg-black/20 rounded-xl p-3 border border-[#C8A85B]/20 text-xs text-white/80 flex items-start gap-2">
          <span className="text-[#C8A85B] text-base shrink-0">💡</span>
          <span>
            {lang === 'ar' && 'يتم حفظ جميع مواقيت الصلاة والمصحف الشريف والإعدادات كما هي بدون أي تغيير.'}
            {lang === 'en' && 'All prayer times, Holy Quran recitations, and settings remain fully preserved.'}
            {lang === 'ur' && 'تمام نماز کے اوقات، قرآن پاک اور ترتیبات بغیر کسی تبدیلی کے مکمل طور پر محفوظ رہیں گی۔'}
            {lang === 'tr' && "Tüm namaz vakitleri, Kur'an-ı Kerim ve ayarlarınız eksiksiz şekilde korunur."}
            {lang === 'fr' && 'Tous les horaires de prière, le Saint Coran et vos paramètres restent entièrement conservés.'}
          </span>
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-[#C8A85B] via-[#eed596] to-[#C8A85B] text-[#123B2A] hover:brightness-105 active:scale-98 transition shadow-md cursor-pointer"
        >
          {t('done')}
        </button>
      </div>
    </div>
  );
}
