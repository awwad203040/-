'use client';

import React, { useState, useEffect } from 'react';
import {
  AccessibilitySettings,
  getAccessibilitySettings,
  saveAccessibilitySettings,
  triggerHaptic,
  speakAccessibility,
  announceToScreenReader,
} from '@/lib/accessibility';
import { openNativeVoiceMatchSettings, requestNativeAudioPermission } from '@/lib/athkar-native-bridge';
import { setAutoVoiceAssistantOnLaunch, isAutoVoiceAssistantOnLaunch } from '@/lib/storage';
import { useTranslation } from '@/lib/i18n';

interface AccessibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AccessibilityModal({ isOpen, onClose }: AccessibilityModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [settings, setSettings] = useState<AccessibilitySettings>(getAccessibilitySettings);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [voiceMatchStatus, setVoiceMatchStatus] = useState<'idle' | 'opened' | 'manual'>('idle');

  const copy = {
    ar: {
      openAnnounce: 'تم فتح نافذة إعدادات تسهيل الوصول وخدمة المكفوفين',
      openSpeak: 'نافذة إعدادات تسهيل الوصول وخدمة المكفوفين',
      blindOn: 'تم تفعيل وضع المكفوفين الشامل، وسيعمل المساعد الصوتي تلقائياً عند فتح التطبيق',
      blindOff: 'تم إيقاف وضع المكفوفين الشامل، ولن يفتح المساعد الصوتي تلقائياً',
      voiceOn: 'تم تشغيل المساعد الصوتي',
      voiceOff: 'تم إيقاف المساعد الصوتي',
      hapticOn: 'تم تفعيل الاهتزاز اللمسي',
      blindTitle: 'وضع المكفوفين الشامل',
      blindDesc: 'تفعيل المساعد الصوتي الذكي والاهتزازات عند كل إجراء',
      blindAria: 'تبديل وضع المكفوفين الشامل',
      voiceTitle: 'المساعد الصوتي الناطق',
      voiceDesc: 'نطق أسماء السور، الآيات، والإجراءات',
      cmdTitle: 'التعرف على الأوامر الصوتية',
      cmdDesc: 'تشغيل أي سورة بمجرد نطق اسمها بصوتك',
      cmdOn: 'تم تفعيل التعرف على الأوامر الصوتية',
      cmdOff: 'تم إيقاف التعرف على الأوامر الصوتية',
      hapticTitle: 'الاهتزاز اللمسي الذكي (Haptics)',
      hapticDesc: 'اهتزاز خفيف لتأكيد النقر والتبديل',
      hapticAria: 'الاهتزاز اللمسي الذكي',
      rateLabel: 'سرعة الناطق الصوتي:',
      rates: [
        { label: 'بطيء', rate: 0.85 },
        { label: 'طبيعي', rate: 1.0 },
        { label: 'سريع', rate: 1.2 },
      ],
      rateSpeakPrefix: 'سرعة الصوت',
      testPhrase: 'أهلاً بك في تطبيق أنيس المحراب، الناطق الصوتي مضبوط الآن بنجاح بصوت نقي وواضح',
      testAria: 'تجربة نطق الصوت الآن',
      testingBtn: 'جاري نطق الصوت بوضوح الآن...',
      testBtn: 'تجربة نطق الصوت الآن (استماع)',
      voiceMatchTitle: 'الفتح الصوتي ببصمة الصوت (Hey Google):',
      voiceMatchDescPre: 'عندما يكون الجوال مفتوحاً، يمكنك نطق:',
      voiceMatchCmd: 'Hey Google, افتح أنيس المحراب',
      voiceMatchDescPost: 'وسيفتح التطبيق فوراً، ثم انطق اسم السورة التي تريدها ليتم تشغيلها مباشرة.',
      voiceMatchOpening: 'جاري فتح إعدادات بصمة الصوت في هاتفك...',
      voiceMatchBtn: 'تفعيل بصمة الصوت في هاتفي بنقرة واحدة (Voice Match)',
      gesturesTitle: 'الإيماءات اللمسية السريعة:',
      doubleTapLabel: 'النقر المزدوج (Double Tap):',
      doubleTapDesc: 'تشغيل أو إيقاف التلاوة فوراً',
      swipeLabel: 'السحب لليسار / لليمين:',
      swipeDesc: 'الانتقال السريع للسورة التالية أو السابقة',
    },
    en: {
      openAnnounce: 'Opened Accessibility & Blind Assistance settings window',
      openSpeak: 'Accessibility and Blind Assistance settings',
      blindOn: 'Comprehensive Blind Mode enabled; Voice Assistant will launch automatically on startup',
      blindOff: 'Comprehensive Blind Mode disabled; Voice Assistant will not auto-launch',
      voiceOn: 'Voice guidance enabled',
      voiceOff: 'Voice guidance disabled',
      hapticOn: 'Haptic feedback enabled',
      blindTitle: 'Comprehensive Blind Mode',
      blindDesc: 'Enable smart voice guidance and haptic feedback on every action',
      blindAria: 'Toggle Comprehensive Blind Mode',
      voiceTitle: 'Spoken Voice Guidance',
      voiceDesc: 'Announces Surah names, verses, and actions aloud',
      cmdTitle: 'Voice Command Recognition',
      cmdDesc: 'Play any Surah just by speaking its name',
      cmdOn: 'Voice command recognition enabled',
      cmdOff: 'Voice command recognition disabled',
      hapticTitle: 'Smart Haptic Feedback',
      hapticDesc: 'Gentle vibration to confirm taps and toggles',
      hapticAria: 'Smart Haptic Feedback',
      rateLabel: 'Speech Speed:',
      rates: [
        { label: 'Slow', rate: 0.85 },
        { label: 'Normal', rate: 1.0 },
        { label: 'Fast', rate: 1.2 },
      ],
      rateSpeakPrefix: 'Speech speed set to',
      testPhrase: 'Welcome to Anis Al-Mihrab. The voice reader is working clearly.',
      testAria: 'Test spoken voice now',
      testingBtn: 'Speaking clearly now...',
      testBtn: 'Test Voice Output Now (Listen)',
      voiceMatchTitle: 'Hands-Free Launch via Voice Match (Hey Google):',
      voiceMatchDescPre: 'When your phone is unlocked, you can say:',
      voiceMatchCmd: 'Hey Google, open Anis Al-Mihrab',
      voiceMatchDescPost: 'and the app will open immediately, then speak any Surah name to play it.',
      voiceMatchOpening: 'Opening Voice Match settings on your phone...',
      voiceMatchBtn: 'Enable Voice Match on My Phone in 1 Click',
      gesturesTitle: 'Quick Touch Gestures:',
      doubleTapLabel: 'Double Tap:',
      doubleTapDesc: 'Instantly play or pause recitation',
      swipeLabel: 'Swipe Left / Right:',
      swipeDesc: 'Quickly skip to the next or previous Surah',
    },
    ur: {
      openAnnounce: 'رسائی اور بصارت سے محروم افراد کی معاونت کی ترتیبات کھل گئیں',
      openSpeak: 'رسائی اور بصارت سے محروم افراد کی ترتیبات',
      blindOn: 'مکمل نابینا موڈ فعال ہو گیا، ایپ کھولنے پر صوتی معاون خودکار چلے گا',
      blindOff: 'مکمل نابینا موڈ بند کر دیا گیا، صوتی معاون خودکار نہیں کھلے گا',
      voiceOn: 'صوتی رہنمائی چالو کر دی گئی',
      voiceOff: 'صوتی رہنمائی بند کر دی گئی',
      hapticOn: 'لمسی وائبریشن فعال کر دی گئی',
      blindTitle: 'مکمل نابینا موڈ (Blind Mode)',
      blindDesc: 'ہر عمل پر سمارٹ صوتی رہنمائی اور وائبریشن فعال کریں',
      blindAria: 'مکمل نابینا موڈ تبدیل کریں',
      voiceTitle: 'بولنے والا صوتی معاون',
      voiceDesc: 'سورتوں کے نام، آیات اور اعمال بلند آواز سے بتائے',
      cmdTitle: 'صوتی احکامات کی شناخت',
      cmdDesc: 'صرف نام بول کر کوئی بھی سورۃ چلائیں',
      cmdOn: 'صوتی احکامات کی شناخت فعال ہو گئی',
      cmdOff: 'صوتی احکامات کی شناخت بند کر دی گئی',
      hapticTitle: 'اسمارٹ لمسی وائبریشن (Haptics)',
      hapticDesc: 'ٹیپ اور تبدیلی کی تصدیق کے لیے ہلکی وائبریشن',
      hapticAria: 'اسمارٹ لمسی وائبریشن',
      rateLabel: 'بولنے کی رفتار:',
      rates: [
        { label: 'آہستہ', rate: 0.85 },
        { label: 'معمول', rate: 1.0 },
        { label: 'تیز', rate: 1.2 },
      ],
      rateSpeakPrefix: 'آواز کی رفتار',
      testPhrase: 'انیس المحراب ایپ میں خوش آمدید، صوتی معاون اب بالکل واضح کام کر رہا ہے',
      testAria: 'ابھی آواز کا تجربہ کریں',
      testingBtn: 'آواز واضح طور پر سنائی جا رہی ہے...',
      testBtn: 'ابھی آواز چیک کریں (سنیں)',
      voiceMatchTitle: 'آواز سے ایپ کھولنا (Hey Google):',
      voiceMatchDescPre: 'جب فون کھلا ہو تو آپ کہہ سکتے ہیں:',
      voiceMatchCmd: 'Hey Google, open Anis Al-Mihrab',
      voiceMatchDescPost: 'ایپ فوراً کھل جائے گی، پھر مطلوبہ سورۃ کا نام بولیں۔',
      voiceMatchOpening: 'فون میں وائس میچ کی ترتیبات کھولی جا رہی ہیں...',
      voiceMatchBtn: 'فون میں ایک کلک سے وائس میچ فعال کریں (Voice Match)',
      gesturesTitle: 'فوری لمسی اشارے (Gestures):',
      doubleTapLabel: 'ڈبل ٹیپ (Double Tap):',
      doubleTapDesc: 'تلاوت فوراً شروع یا بند کریں',
      swipeLabel: 'بائیں / دائیں سوائپ:',
      swipeDesc: 'اگلی یا پچھلی سورۃ پر فوری منتقلی',
    },
    tr: {
      openAnnounce: 'Erişilebilirlik ve Görme Engelli Desteği ayarları açıldı',
      openSpeak: 'Erişilebilirlik ve Görme Engelli Desteği ayarları',
      blindOn: 'Kapsamlı Görme Engelli Modu açıldı; uygulama açılışta sesli asistanı otomatik başlatacak',
      blindOff: 'Kapsamlı Görme Engelli Modu kapatıldı; sesli asistan otomatik açılmayacak',
      voiceOn: 'Sesli rehberlik açıldı',
      voiceOff: 'Sesli rehberlik kapatıldı',
      hapticOn: 'Dokunsal titreşim açıldı',
      blindTitle: 'Kapsamlı Görme Engelli Modu',
      blindDesc: 'Her işlemde akıllı sesli yönlendirme ve titreşimi etkinleştir',
      blindAria: 'Kapsamlı Görme Engelli Modunu Değiştir',
      voiceTitle: 'Sesli Yönlendirme',
      voiceDesc: 'Sure adlarını, ayetleri ve işlemleri sesli okur',
      cmdTitle: 'Sesli Komut Tanıma',
      cmdDesc: 'Sadece sure adını söyleyerek tilaveti başlatın',
      cmdOn: 'Sesli komut tanıma açıldı',
      cmdOff: 'Sesli komut tanıma kapatıldı',
      hapticTitle: 'Akıllı Dokunsal Titreşim (Haptics)',
      hapticDesc: 'Dokunma ve değişimleri onaylamak için hafif titreşim',
      hapticAria: 'Akıllı Dokunsal Titreşim',
      rateLabel: 'Konuşma Hızı:',
      rates: [
        { label: 'Yavaş', rate: 0.85 },
        { label: 'Normal', rate: 1.0 },
        { label: 'Hızlı', rate: 1.2 },
      ],
      rateSpeakPrefix: 'Konuşma hızı',
      testPhrase: 'Enîsü’l-Mihrâb uygulamasına hoş geldiniz, sesli okuyucu şu an net bir şekilde çalışıyor.',
      testAria: 'Sesi şimdi test et',
      testingBtn: 'Ses net bir şekilde okunuyor...',
      testBtn: 'Sesi Şimdi Test Et (Dinle)',
      voiceMatchTitle: 'Ses İzi ile Eller Serbest Açılış (Hey Google):',
      voiceMatchDescPre: 'Telefonunuzun kilidi açıkken şunu söyleyebilirsiniz:',
      voiceMatchCmd: 'Hey Google, open Anis Al-Mihrab',
      voiceMatchDescPost: 'uygulama hemen açılır; ardından çalmak istediğiniz surenin adını söyleyin.',
      voiceMatchOpening: 'Telefonunuzdaki Voice Match ayarları açılıyor...',
      voiceMatchBtn: 'Telefonumda Voice Match’i Tek Tıkla Etkinleştir',
      gesturesTitle: 'Hızlı Dokunma Hareketleri:',
      doubleTapLabel: 'Çift Dokunma (Double Tap):',
      doubleTapDesc: 'Tilaveti anında başlat veya duraklat',
      swipeLabel: 'Sola / Sağa Kaydırma:',
      swipeDesc: 'Sonraki veya önceki sureye hızlı geçiş',
    },
  }[lang];

  useEffect(() => {
    if (isOpen) {
      setSettings(getAccessibilitySettings());
      setVoiceMatchStatus('idle');
      announceToScreenReader(copy.openAnnounce, true);
      speakAccessibility(copy.openSpeak);
    }
  }, [isOpen, copy.openAnnounce, copy.openSpeak]);

  if (!isOpen) return null;

  const handleToggleBlindMode = () => {
    const newVal = !settings.blindMode;
    const updated = saveAccessibilitySettings({
      blindMode: newVal,
      voiceGuidance: newVal ? true : settings.voiceGuidance,
      hapticFeedback: true,
    });
    setAutoVoiceAssistantOnLaunch(newVal);
    setSettings(updated);
    triggerHaptic('success');
    const msg = newVal ? copy.blindOn : copy.blindOff;
    speakAccessibility(msg, { force: true });
    announceToScreenReader(msg, true);
  };

  const handleToggleVoice = () => {
    const newVal = !settings.voiceGuidance;
    const updated = saveAccessibilitySettings({ voiceGuidance: newVal });
    setSettings(updated);
    triggerHaptic('tap');
    const msg = newVal ? copy.voiceOn : copy.voiceOff;
    speakAccessibility(msg, { force: true });
    announceToScreenReader(msg, true);
  };

  const handleToggleHaptic = () => {
    const newVal = !settings.hapticFeedback;
    const updated = saveAccessibilitySettings({ hapticFeedback: newVal });
    setSettings(updated);
    if (newVal) {
      triggerHaptic('success');
      speakAccessibility(copy.hapticOn);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="accessibility-title"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-1 sm:p-2 md:p-4 overflow-y-auto animate-in fade-in"
      onClick={onClose}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className="relative bg-[#123B2A] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl w-full max-w-2xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto p-4 sm:p-5 text-white shadow-2xl flex flex-col gap-4 overflow-y-auto flash-modal-window"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C8A85B]/30 pb-3 flash-modal-header">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden="true">🦯</span>
            <h2 id="accessibility-title" className="text-lg font-bold text-[#F7EED8]">
              {t('accessibility_title', 'تسهيل الوصول للمكفوفين')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close', 'إغلاق')}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Master Toggle: Blind Mode */}
        <div className="bg-[#0D281C] p-3.5 rounded-xl border border-[#C8A85B]/50 flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="font-bold text-[#C8A85B] text-sm">{copy.blindTitle}</span>
            <span className="text-[11px] text-white/80">{copy.blindDesc}</span>
          </div>
          <button
            type="button"
            onClick={handleToggleBlindMode}
            aria-checked={settings.blindMode}
            role="switch"
            aria-label={copy.blindAria}
            className={`w-14 h-8 rounded-full transition-colors p-1 cursor-pointer flex items-center shrink-0 ${
              settings.blindMode ? 'bg-[#C8A85B] justify-end' : 'bg-white/20 justify-start'
            }`}
          >
            <div className={`w-6 h-6 rounded-full transition-all ${settings.blindMode ? 'bg-[#123B2A]' : 'bg-white'}`} />
          </button>
        </div>

        {/* Individual Switches */}
        <div className="flex flex-col gap-2.5">
          {/* Voice Guidance Toggle */}
          <div className="bg-black/25 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🔊</span>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white">{copy.voiceTitle}</span>
                <span className="text-[10px] text-white/70">{copy.voiceDesc}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleVoice}
              role="switch"
              aria-checked={settings.voiceGuidance}
              aria-label={copy.voiceTitle}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
                settings.voiceGuidance ? 'bg-emerald-500 justify-end' : 'bg-white/20 justify-start'
              }`}
            >
              <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Voice Commands Toggle */}
          <div className="bg-black/25 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🎙️</span>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-[#C8A85B]">{copy.cmdTitle}</span>
                <span className="text-[10px] text-white/70">{copy.cmdDesc}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const newVal = !(settings.voiceCommandsEnabled ?? true);
                const updated = saveAccessibilitySettings({ voiceCommandsEnabled: newVal });
                setSettings(updated);
                triggerHaptic('tap');
                const msg = newVal ? copy.cmdOn : copy.cmdOff;
                speakAccessibility(msg, { force: true });
                announceToScreenReader(msg, true);
              }}
              role="switch"
              aria-checked={settings.voiceCommandsEnabled ?? true}
              aria-label={copy.cmdTitle}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
                (settings.voiceCommandsEnabled ?? true) ? 'bg-emerald-500 justify-end' : 'bg-white/20 justify-start'
              }`}
            >
              <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Haptic Feedback Toggle */}
          <div className="bg-black/25 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📳</span>
              <div className="flex flex-col">
                <span className="text-xs font-bold text-white">{copy.hapticTitle}</span>
                <span className="text-[10px] text-white/70">{copy.hapticDesc}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleHaptic}
              role="switch"
              aria-checked={settings.hapticFeedback}
              aria-label={copy.hapticAria}
              className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
                settings.hapticFeedback ? 'bg-emerald-500 justify-end' : 'bg-white/20 justify-start'
              }`}
            >
              <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
            </button>
          </div>

          {/* Speech Rate Control & Test Voice Button */}
          <div className="bg-black/25 p-3 rounded-xl border border-white/10 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>⏱️</span>
                <span>{copy.rateLabel}</span>
              </span>
              <div className="flex items-center gap-1 bg-black/40 p-1 rounded-lg">
                {copy.rates.map((s) => (
                  <button
                    key={s.rate}
                    type="button"
                    onClick={() => {
                      const updated = saveAccessibilitySettings({ speechRate: s.rate });
                      setSettings(updated);
                      triggerHaptic('tap');
                      speakAccessibility(`${copy.rateSpeakPrefix} ${s.label}`, { force: true, rate: s.rate });
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition ${
                      (settings.speechRate || 1.0) === s.rate
                        ? 'bg-[#C8A85B] text-[#123B2A] shadow-xs'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Test Voice Button */}
            <button
              type="button"
              disabled={isTestingVoice}
              onClick={async () => {
                setIsTestingVoice(true);
                triggerHaptic('success');
                try {
                  await speakAccessibility(copy.testPhrase, {
                    force: true,
                    rate: settings.speechRate || 1.0,
                  });
                } catch {}
                setTimeout(() => setIsTestingVoice(false), 3500);
              }}
              aria-label={copy.testAria}
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition shadow-md ${
                isTestingVoice
                  ? 'bg-emerald-500/40 border-emerald-300 text-white animate-pulse'
                  : 'bg-emerald-600/30 hover:bg-emerald-600/50 border-emerald-400/40 text-emerald-200'
              }`}
            >
              <span className="text-base">{isTestingVoice ? '🔊' : '🗣️'}</span>
              <span>{isTestingVoice ? copy.testingBtn : copy.testBtn}</span>
            </button>
          </div>
        </div>

        {/* Voice Match / Assistant Guide & 1-Click Setup */}
        <div className="bg-[#0A2318] p-3.5 rounded-xl border border-[#C8A85B]/40 flex flex-col gap-2.5 text-[11px] text-white/90">
          <span className="font-bold text-[#C8A85B] flex items-center gap-1.5">
            <span>🗣️</span>
            <span>{copy.voiceMatchTitle}</span>
          </span>
          <p className="text-white/80 leading-relaxed">
            {copy.voiceMatchDescPre}{' '}
            <strong className="text-emerald-300">&ldquo;{copy.voiceMatchCmd}&rdquo;</strong>{' '}
            {copy.voiceMatchDescPost}
          </p>
          <button
            type="button"
            onClick={async () => {
              triggerHaptic('tap');
              speakAccessibility(copy.voiceMatchOpening, { force: true });
              await requestNativeAudioPermission().catch(() => false);
              const opened = await openNativeVoiceMatchSettings();
              setVoiceMatchStatus(opened ? 'opened' : 'manual');
            }}
            className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C8A85B] via-[#dfc278] to-[#C8A85B] text-[#123B2A] font-extrabold text-xs flex items-center justify-center gap-2 shadow-md active:scale-98 transition cursor-pointer hover:brightness-105"
          >
            <span className="text-base">🎙️</span>
            <span>{copy.voiceMatchBtn}</span>
          </button>

          {voiceMatchStatus !== 'idle' && (
            <div className="bg-black/30 border border-[#C8A85B]/45 rounded-lg p-2.5 text-[11px] leading-relaxed text-emerald-200">
              {voiceMatchStatus === 'opened' ? (
                <p>
                  ✓{' '}
                  {lang === 'en'
                    ? 'Opened Assistant / Voice Input settings. Select Google Assistant → Hey Google & Voice Match and enable it.'
                    : lang === 'ur'
                    ? 'وائس میچ / اسسٹنٹ ترتیبات کھل گئیں۔ Google منتخب کر کے Hey Google / Voice Match فعال کریں۔'
                    : lang === 'tr'
                    ? 'Ses ve Asistan ayarları açıldı. Google Asistan → Hey Google ve Voice Match seçeneğini etkinleştirin.'
                    : 'تم فتح إعدادات المساعد وبصمة الصوت — اختر مساعد Google ثم فعّل (Hey Google و Voice Match).'}
                </p>
              ) : (
                <p>
                  💡{' '}
                  {lang === 'en'
                    ? 'Open the Google app → Profile → Settings → Google Assistant → Hey Google & Voice Match to enable it.'
                    : lang === 'ur'
                    ? 'اپنے فون میں Google ایپ → Settings → Google Assistant → Hey Google & Voice Match کھول کر فعال کریں۔'
                    : lang === 'tr'
                    ? 'Telefonunuzda Google uygulaması → Ayarlar → Google Asistan → Hey Google ve Voice Match yolunu izleyerek etkinleştirin.'
                    : 'افتح تطبيق Google في هاتفك ← الإعدادات ← مساعد Google ← Hey Google و Voice Match لتفعيل بصمة الصوت.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Gesture Guide for the Blind */}
        <div className="bg-[#0D281C]/80 p-3 rounded-xl border border-white/15 flex flex-col gap-2">
          <span className="text-xs font-bold text-[#C8A85B] flex items-center gap-1.5">
            <span>👆</span>
            <span>{copy.gesturesTitle}</span>
          </span>
          <div className="grid grid-cols-1 gap-1.5 text-[11px] text-white/90">
            <div className="flex items-center gap-2 bg-black/20 p-1.5 rounded-lg flex-wrap">
              <span className="font-bold text-emerald-300 shrink-0">{copy.doubleTapLabel}</span>
              <span>{copy.doubleTapDesc}</span>
            </div>
            <div className="flex items-center gap-2 bg-black/20 p-1.5 rounded-lg flex-wrap">
              <span className="font-bold text-emerald-300 shrink-0">{copy.swipeLabel}</span>
              <span>{copy.swipeDesc}</span>
            </div>
          </div>
        </div>

        {/* Close & Save Button */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('success');
            onClose();
          }}
          className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#C8A85B] text-[#123B2A] hover:bg-[#dfc278] transition cursor-pointer shadow-md text-center"
        >
          {t('save', 'تم وحفظ الإعدادات')}
        </button>
      </div>
    </div>
  );
}
