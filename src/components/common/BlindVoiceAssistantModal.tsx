'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  isSpeechRecognitionSupported,
  startVoiceListening,
  stopVoiceListening,
  VoiceCommandResult,
} from '@/lib/voice-command-engine';
import {
  speakAccessibility,
  stopAccessibilitySpeech,
  triggerHaptic,
  announceToScreenReader,
} from '@/lib/accessibility';
import {
  openNativeVoiceMatchSettings,
  checkNativeAudioPermission,
  requestNativeAudioPermission,
  openNativeAppSettings,
} from '@/lib/athkar-native-bridge';
import { isAutoVoiceAssistantOnLaunch, setAutoVoiceAssistantOnLaunch } from '@/lib/storage';
import { useTranslation } from '@/lib/i18n';

interface BlindVoiceAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteCommand: (command: VoiceCommandResult) => void;
}

export default function BlindVoiceAssistantModal({
  isOpen,
  onClose,
  onExecuteCommand,
}: BlindVoiceAssistantModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState('');
  const [statusText, setStatusText] = useState(
    lang === 'en'
      ? 'Listening now... speak a Surah or Radio name'
      : lang === 'tr'
      ? 'Dinliyorum... Bir sure veya radyo adı söyleyin'
      : lang === 'ur'
      ? 'میں سن رہا ہوں... سورۃ یا ریڈیو کا نام بولیں'
      : 'أنا أستمع إليك الآن... تفضل بنطق اسم السورة أو الإذاعة'
  );
  const [permissionGranted, setPermissionGranted] = useState<boolean>(true);
  const [supported, setSupported] = useState(true);
  const [autoLaunch, setAutoLaunch] = useState<boolean>(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const openTimeRef = useRef<number>(0);
  const isActionExecutedRef = useRef<boolean>(false);

  const onExecuteCommandRef = useRef(onExecuteCommand);
  const onCloseRef = useRef(onClose);
  onExecuteCommandRef.current = onExecuteCommand;
  onCloseRef.current = onClose;

  useEffect(() => {
    setAutoLaunch(isAutoVoiceAssistantOnLaunch());
    if (isOpen) {
      openTimeRef.current = Date.now();
      isActionExecutedRef.current = false;
    }
  }, [isOpen]);

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && Date.now() - openTimeRef.current > 400) {
      stopVoiceListening();
      stopAccessibilitySpeech();
      triggerHaptic('tap');
      onClose();
    }
  };

  const startListeningSession = useCallback((forceDialog = false) => {
    // Stop any ongoing speech synthesis so the mic doesn't capture the app's own voice
    stopAccessibilitySpeech();

    setTranscript('');
    setFeedback('');
    setStatusText(forceDialog ? 'جاري فتح نافذة التحدث...' : 'أنا أستمع إليك الآن... تفضل بنطق اسم السورة أو الإذاعة');

    const started = startVoiceListening({
      forceDialog,
      onStart: () => {
        setIsListening(true);
        setPermissionGranted(true);
        setStatusText('أنا أستمع إليك الآن... تفضل بنطق اسم السورة أو الإذاعة');
        announceToScreenReader('المساعد الصوتي يستمع إليك الآن. تفضل بنطق اسم السورة أو إذاعة القرآن الكريم', true);
      },
      onInterimResult: (text) => {
        setTranscript(text);
      },
      onFinalResult: (result) => {
        setIsListening(false);
        setTranscript(result.originalText);
        setFeedback(result.feedbackMessage);

        if (result.action === 'unknown') {
          setStatusText(result.feedbackMessage);
          speakAccessibility(result.feedbackMessage, { force: true });
          announceToScreenReader(result.feedbackMessage, true);
          return;
        }

        setStatusText('تم التعرف على طلبك بنجاح');
        speakAccessibility(result.feedbackMessage, { force: true });
        announceToScreenReader(result.feedbackMessage, true);

        // Execute action after short pause to let speech synthesis start
        timeoutRef.current = setTimeout(() => {
          isActionExecutedRef.current = true;
          stopAccessibilitySpeech();
          onExecuteCommandRef.current(result);
          onCloseRef.current();
        }, 1200);
      },
      onError: (errMsg) => {
        setIsListening(false);
        if (errMsg.includes('صلاحية الميكروفون') || errMsg.includes('إذن الميكروفون') || errMsg.includes('permission_denied')) {
          setPermissionGranted(false);
          setStatusText('يرجى منح صلاحية الميكروفون للتحدث');
        } else {
          setStatusText(errMsg);
        }
        speakAccessibility(errMsg, { force: true });
        announceToScreenReader(errMsg, true);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (!started) {
      setIsListening(false);
      setStatusText('انقر على الميكروفون للتحدث');
    }
  }, []);

  const handleRequestPermission = useCallback(async () => {
    triggerHaptic('tap');
    speakAccessibility('جاري طلب صلاحية الميكروفون...');
    const granted = await requestNativeAudioPermission();
    if (granted) {
      setPermissionGranted(true);
      triggerHaptic('success');
      setStatusText('تم تفعيل الميكروفون بنجاح، أستمع إليك الآن...');
      speakAccessibility('تم تفعيل الميكروفون بنجاح، تفضل بنطق اسم السورة', { force: true });
      startListeningSession(true);
    } else {
      setPermissionGranted(false);
      setStatusText('يرجى تفعيل صلاحية الميكروفون من إعدادات الهاتف');
      speakAccessibility('يرجى تفعيل صلاحية الميكروفون من إعدادات الهاتف');
      await openNativeAppSettings();
    }
  }, [startListeningSession]);

  useEffect(() => {
    let isCancelled = false;

    if (isOpen) {
      setSupported(isSpeechRecognitionSupported());
      announceToScreenReader('تم فتح المساعد الصوتي للمكفوفين', true);
      speakAccessibility('المساعد الصوتي، تفضل بنطق اسم السورة أو إذاعة القرآن الكريم', { force: true });
      setStatusText('أنا أستمع إليك الآن... تفضل بنطق اسم السورة أو الإذاعة');

      // Verify permission in background; only if explicitly false, show permission banner
      checkNativeAudioPermission().then((granted) => {
        if (isCancelled) return;
        setPermissionGranted(granted);
        if (!granted) {
          setStatusText('يرجى النقر على زر منح الصلاحية لتشغيل الميكروفون');
          speakAccessibility('يرجى منح صلاحية الميكروفون لتشغيل المساعد الصوتي', { force: true });
        }
      });

      // Start listening session automatically with Google voice dialog after greeting
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        if (!isCancelled) {
          startListeningSession(true);
        }
      }, 1800);

      return () => {
        isCancelled = true;
        stopVoiceListening();
        if (!isActionExecutedRef.current) {
          stopAccessibilitySpeech();
        }
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
      };
    } else {
      isCancelled = true;
      stopVoiceListening();
      if (!isActionExecutedRef.current) {
        stopAccessibilitySpeech();
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    }
  }, [isOpen, startListeningSession]);

  if (!isOpen) return null;

  const handleManualMicClick = () => {
    if (permissionGranted === false) {
      handleRequestPermission();
      return;
    }

    stopAccessibilitySpeech();
    triggerHaptic('tap');
    startListeningSession(true);
  };

  const sampleCommands = [
    'سورة الكهف',
    'إذاعة القرآن الكريم مصر',
    'إذاعة السعودية',
    'سورة يس بصوت العفاسي',
    'إذاعات القرآن الكريم',
    'أين توقفت',
  ];

  const handleSampleClick = (cmd: string) => {
    stopVoiceListening();
    triggerHaptic('tap');
    speakAccessibility(`جاري طلب: ${cmd}`, { force: true });
    // Parse sample directly
    import('@/lib/voice-command-engine').then(({ parseVoiceCommand }) => {
      const res = parseVoiceCommand(cmd);
      setTranscript(cmd);
      setFeedback(res.feedbackMessage);
      speakAccessibility(res.feedbackMessage, { force: true });
      setTimeout(() => {
        onExecuteCommand(res);
        onClose();
      }, 900);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-assistant-title"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-1 sm:p-2 md:p-4 overflow-y-auto animate-in fade-in"
      onClick={handleBackdropClick}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className="relative w-full max-w-2xl my-auto h-[95vh] sm:h-[94vh] max-h-[96vh] overflow-y-auto bg-gradient-to-b from-[#123B2A] to-[#0A2318] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl p-5 sm:p-6 text-white shadow-2xl flex flex-col items-center gap-5 flash-modal-window"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            stopVoiceListening();
            triggerHaptic('tap');
            onClose();
          }}
          aria-label={t('close', 'إغلاق')}
          className={`absolute top-4 ${isRtl ? 'left-4' : 'right-4'} w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer transition`}
        >
          ✕
        </button>

        {/* Header */}
        <div className="text-center pt-1 w-full flash-modal-header">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C8A85B]/20 border border-[#C8A85B]/40 text-[#F7EED8] text-xs font-semibold mb-2">
            <span>🎙️</span>
            <span>{t('voice_assistant_title', 'المساعد الصوتي الذكي للمكفوفين')}</span>
          </div>
          <h2 id="voice-assistant-title" className="text-xl font-bold text-[#F7EED8]">
            {t('voice_assistant_sub_text', 'انطق اسم السورة أو الإذاعة للاستماع فوراً')}
          </h2>
        </div>

        {/* Big Central Mic Button */}
        <div className="relative my-2">
          {/* Animated pulsing wave rings */}
          {isListening && (
            <>
              <div className="absolute -inset-4 rounded-full bg-[#C8A85B]/25 animate-ping opacity-75" />
              <div className="absolute -inset-8 rounded-full bg-[#0B5B43]/30 animate-pulse" />
            </>
          )}

          <button
            type="button"
            onClick={handleManualMicClick}
            aria-label={isListening ? t('listening_stop', 'إيقاف') : t('voice_tap_mic', 'اضغط على الميكروفون للتحدث')}
            className={`relative w-28 h-28 rounded-full flex flex-col items-center justify-center shadow-2xl transition-all cursor-pointer transform active:scale-95 ${
              isListening
                ? 'bg-gradient-to-br from-[#C8A85B] to-[#997732] ring-4 ring-[#C8A85B]/60 scale-105'
                : 'bg-gradient-to-br from-[#0B5B43] to-[#123B2A] border-2 border-[#C8A85B]/50 hover:border-[#C8A85B]'
            }`}
          >
            <span className="text-4xl mb-1">{isListening ? '🎙️' : '🎤'}</span>
            <span className="text-[11px] font-bold text-white tracking-wide">
              {isListening ? (lang === 'en' ? 'Listening...' : lang === 'tr' ? 'Dinliyor...' : lang === 'ur' ? 'سن رہا ہوں...' : 'أستمع إليك...') : (lang === 'en' ? 'Speak now' : lang === 'tr' ? 'Şimdi Konuş' : lang === 'ur' ? 'ابھی بولیں' : 'تحدث الآن')}
            </span>
          </button>
        </div>

        {/* Status & Live Transcript */}
        <div className="w-full bg-black/40 border border-[#C8A85B]/30 rounded-2xl p-4 text-center min-h-[90px] flex flex-col items-center justify-center gap-1.5">
          <p className="text-xs text-[#C8A85B] font-semibold flex items-center gap-1.5" aria-live="polite">
            <span className={`w-2 h-2 rounded-full ${isListening ? 'bg-red-500 animate-ping' : 'bg-emerald-400'}`} />
            <span>{statusText}</span>
          </p>

          {transcript ? (
            <p className="text-base font-bold text-white mt-1 px-2 py-0.5 rounded bg-white/10" dir="rtl">
              &ldquo;{transcript}&rdquo;
            </p>
          ) : (
            <p className="text-xs text-white/60">
              قل مثلاً: &ldquo;سورة الكهف&rdquo; أو &ldquo;إذاعة القرآن الكريم مصر&rdquo; أو &ldquo;إذاعات القرآن&rdquo;
            </p>
          )}

          {feedback && (
            <p className="text-xs text-emerald-300 font-bold mt-1" dir="rtl">
              {feedback}
            </p>
          )}
        </div>

        {/* Permission Action Banner if not granted */}
        {permissionGranted === false && (
          <div className="w-full bg-[#2A1515] border-2 border-red-400/50 rounded-2xl p-4 flex flex-col items-center gap-2.5 text-center shadow-lg animate-in fade-in">
            <span className="text-sm font-bold text-red-200 flex items-center gap-1.5">
              <span>🎙️</span>
              <span>يلزم تفعيل إذن الميكروفون</span>
            </span>
            <p className="text-[11px] text-white/80 leading-relaxed">
              لتتمكن من نطق اسم أي سورة أو إذاعة والاستماع إليها فوراً، يرجى السماح بصلاحية الميكروفون.
            </p>
            <div className="flex w-full gap-2 pt-1">
              <button
                type="button"
                onClick={handleRequestPermission}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#C8A85B] via-[#dfc278] to-[#C8A85B] text-[#123B2A] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition cursor-pointer hover:brightness-105"
              >
                <span>🎙️</span>
                <span>منح الصلاحية الآن</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  triggerHaptic('tap');
                  await openNativeAppSettings();
                }}
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer transition"
              >
                ⚙️ الإعدادات
              </button>
            </div>
          </div>
        )}

        {/* Quick Sample Voice Pills */}
        <div className="w-full">
          <p className="text-[11px] text-[#F7EED8]/80 mb-2 font-semibold">أو اختر سورة أو إذاعة بنقرة سريعة:</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {sampleCommands.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => handleSampleClick(cmd)}
                className="py-2 px-3 rounded-xl bg-white/10 hover:bg-[#C8A85B]/20 border border-white/10 hover:border-[#C8A85B]/50 text-xs text-white text-center transition cursor-pointer font-medium"
              >
                {cmd}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Match One-Click Banner */}
        <div className="w-full bg-[#0A2318] p-2.5 rounded-xl border border-[#C8A85B]/40 flex items-center justify-between gap-2 text-[11px] text-white">
          <div className="flex items-center gap-1.5 truncate">
            <span>🗣️</span>
            <span className="truncate">بصمة الصوت (Hey Google) لفتح التطبيق:</span>
          </div>
          <button
            type="button"
            onClick={async () => {
              stopVoiceListening();
              triggerHaptic('tap');
              speakAccessibility('جاري فتح إعدادات بصمة الصوت في هاتفك...');
              await openNativeVoiceMatchSettings();
            }}
            className="px-2.5 py-1 rounded-lg bg-[#C8A85B] text-[#123B2A] font-extrabold text-[11px] cursor-pointer hover:bg-[#dfc278] transition shadow-xs whitespace-nowrap shrink-0"
          >
            تفعيل بنقرة واحدة
          </button>
        </div>

        {/* Auto Launch for Blind Users */}
        <div className="w-full bg-[#0A2318] p-2.5 rounded-xl border border-white/10 flex items-center justify-between text-[11px] text-white">
          <div className="flex items-center gap-1.5 truncate">
            <span>⚡</span>
            <span className="truncate">فتح المساعد الصوتي دائماً عند تشغيل التطبيق:</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !autoLaunch;
              setAutoLaunch(next);
              setAutoVoiceAssistantOnLaunch(next);
              triggerHaptic('tap');
              speakAccessibility(
                next
                  ? 'تم تفعيل فتح المساعد الصوتي تلقائياً عند تشغيل التطبيق'
                  : 'تم إيقاف الفتح التلقائي',
                { force: true }
              );
            }}
            className={`w-11 h-6 flex items-center rounded-full p-0.5 transition cursor-pointer shrink-0 ${
              autoLaunch ? 'bg-[#C8A85B] justify-end' : 'bg-white/20 justify-start'
            }`}
            aria-label="الفتح التلقائي للمساعد الصوتي"
          >
            <div className="w-5 h-5 rounded-full bg-white shadow-md transform transition" />
          </button>
        </div>

        {/* Guidance Footer */}
        <div className="w-full bg-[#0D281C]/90 p-2.5 rounded-xl border border-white/10 text-[11px] text-white/80 flex items-center justify-between">
          <span>💡 يمكنك نطق: &ldquo;افتح إذاعة القرآن الكريم مصر&rdquo; أو &ldquo;سورة الكهف بصوت العفاسي&rdquo;</span>
          <button
            type="button"
            onClick={() => {
              stopVoiceListening();
              stopAccessibilitySpeech();
              triggerHaptic('tap');
              onClose();
            }}
            className="text-xs text-[#C8A85B] font-bold underline cursor-pointer"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
}
