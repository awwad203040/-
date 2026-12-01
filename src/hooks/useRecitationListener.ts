'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  type QuranWord,
  type VerificationResult,
  splitQuranWords,
  verifyRecitation,
} from '@/lib/recitation-verifier';
import {
  requestNativeAudioPermission,
  startNativeSpeechRecognition,
  stopNativeSpeechRecognition,
  addNativeSpeechListener,
} from '@/lib/athkar-native-bridge';

// Interface for Web Speech API SpeechRecognition
interface IWindow extends Window {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  webkitSpeechRecognition?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  SpeechRecognition?: any;
}

interface UseRecitationListenerProps {
  verseText: string;
  onComplete?: (result: VerificationResult) => void;
  onErrorDetected?: (error: VerificationResult['lastError']) => void;
}

/**
 * Selects the best-aligning transcript across Google SpeechRecognition's
 * multiple acoustic alternatives (maxAlternatives = 5) segment-by-segment.
 * Preserves 100% honest error detection when the reader genuinely mispronounces or skips words.
 */
function selectBestAlternativeTranscript(
  verseWords: QuranWord[],
  basePrefix: string,
  segments: string[][]
): string {
  let runningText = basePrefix.trim();
  for (const alts of segments) {
    if (!alts || alts.length === 0) continue;
    let bestAlt = alts[0];
    let bestScore = -1e9;

    for (let a = 0; a < alts.length; a++) {
      const candidate = `${runningText} ${alts[a]}`.trim();
      const res = verifyRecitation(verseWords, candidate);
      // Strongly prefer genuine word matches, penalize errors, break ties toward alt[0]
      const score = res.correctCount * 100 - (res.hasErrors ? 15 : 0) - a * 0.15;
      if (score > bestScore) {
        bestScore = score;
        bestAlt = alts[a];
      }
    }

    runningText = `${runningText} ${bestAlt}`.trim();
  }
  return runningText;
}

export function useRecitationListener({
  verseText,
  onComplete,
  onErrorDetected,
}: UseRecitationListenerProps) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeechActive, setIsSpeechActive] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [transcript, setTranscript] = useState('');
  const [lastErrorMsg, setLastErrorMsg] = useState<string | null>(null);

  const verseWordsRef = useRef<QuranWord[]>([]);
  const [verification, setVerification] = useState<VerificationResult>({
    words: [],
    currentWordIndex: 0,
    correctCount: 0,
    totalWords: 0,
    accuracyPercentage: 0,
    isComplete: false,
    hasErrors: false,
    lastError: null,
    fullTranscript: '',
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const shouldListenRef = useRef(false);
  const completedSessionTextRef = useRef('');
  const currentSessionTextRef = useRef('');
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const usingNativeRef = useRef(false);
  const nativeSubsRef = useRef<{ remove?: () => void }[]>([]);
  const isCompleteRef = useRef(false);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const cleanupNativeListeners = useCallback(() => {
    for (const sub of nativeSubsRef.current) {
      try {
        sub?.remove?.();
      } catch {
        // ignore
      }
    }
    nativeSubsRef.current = [];
  }, []);

  // Initialize verse words whenever verseText changes
  useEffect(() => {
    clearRestartTimer();
    shouldListenRef.current = false;
    setIsListening(false);
    setIsSpeechActive(false);
    completedSessionTextRef.current = '';
    currentSessionTextRef.current = '';
    isCompleteRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (usingNativeRef.current) {
      stopNativeSpeechRecognition().catch(() => {});
      cleanupNativeListeners();
      usingNativeRef.current = false;
    }

    const words = splitQuranWords(verseText);
    verseWordsRef.current = words;
    setVerification(verifyRecitation(words, ''));
    setTranscript('');
    setLastErrorMsg(null);
  }, [verseText, clearRestartTimer, cleanupNativeListeners]);

  // Check browser/native support on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const win = window as unknown as IWindow;
    const SpeechClass = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechClass && !Capacitor.isNativePlatform()) {
      setIsSupported(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    clearRestartTimer();
    shouldListenRef.current = false;
    setIsListening(false);
    setIsSpeechActive(false);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (usingNativeRef.current) {
      stopNativeSpeechRecognition().catch(() => {});
      cleanupNativeListeners();
      usingNativeRef.current = false;
    }
  }, [clearRestartTimer, cleanupNativeListeners]);

  const handleResult = useCallback(
    (newTranscript: string) => {
      setTranscript(newTranscript);
      const res = verifyRecitation(verseWordsRef.current, newTranscript);
      setVerification(res);

      if (res.lastError && onErrorDetected) {
        onErrorDetected(res.lastError);
      }

      if (res.isComplete && !res.hasErrors) {
        isCompleteRef.current = true;
        // Stop mic automatically once 100% accurate completion is reached so room noise doesn't alter score
        stopListening();
        if (onComplete) {
          onComplete(res);
        }
      }
    },
    [onComplete, onErrorDetected, stopListening]
  );

  const startNativeListenerSession = useCallback(async () => {
    cleanupNativeListeners();
    usingNativeRef.current = true;

    const partialSub = addNativeSpeechListener('onSpeechPartial', (data: { text?: string }) => {
      if (!data?.text || isCompleteRef.current) return;
      const combined = `${completedSessionTextRef.current} ${data.text}`.trim();
      currentSessionTextRef.current = combined;
      setIsSpeechActive(true);
      handleResult(combined);
    });

    const resultSub = addNativeSpeechListener(
      'onSpeechResult',
      (data: { text?: string; matches?: string[] }) => {
        if (isCompleteRef.current) return;
        const alts =
          Array.isArray(data?.matches) && data.matches.length > 0
            ? data.matches
            : data?.text
            ? [data.text]
            : [];
        if (alts.length > 0) {
          const best = selectBestAlternativeTranscript(
            verseWordsRef.current,
            completedSessionTextRef.current,
            [alts]
          );
          completedSessionTextRef.current = best;
          currentSessionTextRef.current = best;
          handleResult(best);
        }
        setIsSpeechActive(false);
        if (shouldListenRef.current && !isCompleteRef.current) {
          restartTimerRef.current = setTimeout(() => {
            if (shouldListenRef.current && !isCompleteRef.current) {
              startNativeSpeechRecognition({ language: 'ar-SA', forceDialog: false }).catch(() => {});
            }
          }, 120);
        } else {
          setIsListening(false);
        }
      }
    );

    const errSub = addNativeSpeechListener('onSpeechError', (data: { message?: string }) => {
      setIsListening(false);
      setIsSpeechActive(false);
      shouldListenRef.current = false;
      if (data?.message) setLastErrorMsg(data.message);
    });

    nativeSubsRef.current = [partialSub, resultSub, errSub];
    setIsListening(true);
    shouldListenRef.current = true;
    setLastErrorMsg(null);
    await startNativeSpeechRecognition({ language: 'ar-SA', forceDialog: false });
  }, [cleanupNativeListeners, handleResult]);

  const startListening = useCallback(async () => {
    if (typeof window === 'undefined') return;

    // If user previously finished at 100% and taps mic again, reset for a fresh attempt
    if (isCompleteRef.current) {
      completedSessionTextRef.current = '';
      currentSessionTextRef.current = '';
      isCompleteRef.current = false;
      setTranscript('');
      setVerification(verifyRecitation(verseWordsRef.current, ''));
    }

    if (Capacitor.isNativePlatform()) {
      const granted = await requestNativeAudioPermission();
      if (!granted) {
        setLastErrorMsg('يرجى السماح بالوصول إلى الميكروفون للبدء في الاستماع وتصحيح التلاوة.');
        return;
      }
    }

    const win = window as unknown as IWindow;
    const SpeechClass = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechClass) {
      if (Capacitor.isNativePlatform()) {
        await startNativeListenerSession();
        return;
      }
      setIsSupported(false);
      setLastErrorMsg('المتصفح الحالي لا يدعم التعرف على الصوت المباشر. يُرجى استخدام متصفح حديث مثل Chrome أو Edge أو Safari.');
      return;
    }

    try {
      clearRestartTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }

      const createAndStartRecognition = () => {
        const recognition = new SpeechClass();
        recognition.lang = 'ar-SA';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.maxAlternatives = 5;

        recognition.onstart = () => {
          setIsListening(true);
          shouldListenRef.current = true;
          setLastErrorMsg(null);
        };

        recognition.onspeechstart = () => {
          setIsSpeechActive(true);
        };

        recognition.onspeechend = () => {
          setIsSpeechActive(false);
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onresult = (event: any) => {
          if (isCompleteRef.current) return;
          setIsSpeechActive(true);

          const segments: string[][] = [];
          for (let i = 0; i < event.results.length; i++) {
            const resultItem = event.results[i];
            const alts: string[] = [];
            const len = Math.min(resultItem.length || 1, 5);
            for (let a = 0; a < len; a++) {
              const t = resultItem[a]?.transcript?.trim();
              if (t && !alts.includes(t)) {
                alts.push(t);
              }
            }
            if (alts.length > 0) {
              segments.push(alts);
            }
          }

          const bestFull = selectBestAlternativeTranscript(
            verseWordsRef.current,
            completedSessionTextRef.current,
            segments
          );
          currentSessionTextRef.current = bestFull;
          handleResult(bestFull);
        };

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        recognition.onerror = (event: any) => {
          console.warn('Speech recognition event error:', event.error);
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setLastErrorMsg('يرجى السماح بالوصول إلى الميكروفون للبدء في الاستماع وتصحيح التلاوة.');
            setIsListening(false);
            setIsSpeechActive(false);
            shouldListenRef.current = false;
          } else if (event.error === 'no-speech' || event.error === 'aborted') {
            // Normal pause or intentional stop; keep flow smooth
          } else if (event.error === 'network') {
            setLastErrorMsg('يرجى التحقق من اتصال الإنترنت لضمان دقة التعرف على التلاوة.');
          } else {
            setLastErrorMsg(`تنبيه: ${event.error || 'تعذر التقاط الصوت'}`);
          }
        };

        recognition.onend = () => {
          setIsSpeechActive(false);
          // Commit the completed recognition session text cleanly so restarts never drop or duplicate words
          if (currentSessionTextRef.current) {
            completedSessionTextRef.current = currentSessionTextRef.current;
          }

          if (shouldListenRef.current && !isCompleteRef.current) {
            clearRestartTimer();
            restartTimerRef.current = setTimeout(() => {
              if (shouldListenRef.current && !isCompleteRef.current) {
                try {
                  createAndStartRecognition();
                } catch {
                  setIsListening(false);
                  shouldListenRef.current = false;
                }
              }
            }, 80);
          } else {
            setIsListening(false);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
      };

      shouldListenRef.current = true;
      createAndStartRecognition();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setLastErrorMsg('تعذر تشغيل الميكروفون. يرجى التأكد من صلاحيات الميكروفون في المتصفح.');
      setIsListening(false);
    }
  }, [clearRestartTimer, handleResult, startNativeListenerSession]);

  const resetRecitation = useCallback(() => {
    stopListening();
    completedSessionTextRef.current = '';
    currentSessionTextRef.current = '';
    isCompleteRef.current = false;
    setTranscript('');
    setLastErrorMsg(null);
    const words = splitQuranWords(verseText);
    verseWordsRef.current = words;
    setVerification(verifyRecitation(words, ''));
  }, [verseText, stopListening]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      clearRestartTimer();
      shouldListenRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
      if (usingNativeRef.current) {
        stopNativeSpeechRecognition().catch(() => {});
        cleanupNativeListeners();
      }
    };
  }, [clearRestartTimer, cleanupNativeListeners]);

  return {
    isListening,
    isSpeechActive,
    isSupported,
    transcript,
    verification,
    lastErrorMsg,
    startListening,
    stopListening,
    resetRecitation,
  };
}
