'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import type { ReadingProgress, Bookmark } from '@/types/quran';
import { getReadingProgress, saveReadingProgress, getBookmarks, getPagesVisited, getSettings, saveSettings, isAutoVoiceAssistantOnLaunch } from '@/lib/storage';
import { consumeNativeVoiceLaunch } from '@/lib/athkar-native-bridge';
import {
  SURAH_METADATA,
  JUZ_METADATA,
  POPULAR_RECITERS,
  getSurahName,
  getSurahForPage,
  parseArabicOrWesternNumber,
  isSurahAvailableForReciter,
  getNextSurahForReciter,
} from '@/lib/quran-meta';
import InstallAppModal from '@/components/home/InstallAppModal';
import DownloadBarcodeModal from '@/components/home/DownloadBarcodeModal';
import AudioPlayerComponent from '@/components/mushaf/AudioPlayer';
import ReciterModal from '@/components/mushaf/ReciterModal';
import OfflineAudioModal from '@/components/mushaf/OfflineAudioModal';
import { useAudioPlayer } from '@/hooks/useAudioPlayer';
import { useAutoAthkar } from '@/hooks/useAutoAthkar';
import AutoAthkarModal from '@/components/home/AutoAthkarModal';
import OfflineDownloadModal from '@/components/mushaf/OfflineDownloadModal';
import MultiSurahLoopModal from '@/components/mushaf/MultiSurahLoopModal';
import AthkarToast from '@/components/common/AthkarToast';
import AnimatedLogo from '@/components/common/AnimatedLogo';
import EditReadingProgressModal from '@/components/home/EditReadingProgressModal';
import { AccessibilityModal } from '@/components/common/AccessibilityModal';
import PrayerTimesModal from '@/components/home/PrayerTimesModal';
import ReadQuranModal from '@/components/home/ReadQuranModal';
import QuranRadiosModal from '@/components/home/QuranRadiosModal';
import AudioControlModal from '@/components/home/AudioControlModal';
import { useQuranRadio } from '@/hooks/useQuranRadio';
import BlindVoiceAssistantModal from '@/components/common/BlindVoiceAssistantModal';
import type { VoiceCommandResult } from '@/lib/voice-command-engine';
import { usePrayerTimes } from '@/hooks/usePrayerTimes';
import { triggerHaptic, speakAccessibility, stopAccessibilitySpeech, announceToScreenReader, getAccessibilitySettings } from '@/lib/accessibility';
import { forcePwaUpdate } from '@/components/PwaRegister';
import { downloadAndInstallNativeUpdate } from '@/lib/adhan-native-bridge';
import { requestNativePermissions } from '@/lib/athkar-native-bridge';
import { requestNotificationPermission } from '@/lib/athkar-notifications';
import { Capacitor } from '@capacitor/core';
import { useTranslation } from '@/lib/i18n';
import LanguageModal from '@/components/common/LanguageModal';
import PillarsOfIslamModal from '@/components/home/PillarsOfIslamModal';
import { getLocalizedSurahName, formatSurahLabel, getLocalizedReciterName } from '@/lib/localized-data';

export default function HomePage() {
  const router = useRouter();
  const audio = useAudioPlayer();
  const autoAthkar = useAutoAthkar();
  const prayerTimes = usePrayerTimes();
  const [updateToast, setUpdateToast] = useState<string | null>(null);
  const [progress, setProgress] = useState<ReadingProgress | null>(null);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [pagesRead, setPagesRead] = useState(0);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [selectedReciterId, setSelectedReciterId] = useState<number>(7);
  const [selectedSurahForAudio, setSelectedSurahForAudio] = useState<number>(1);
  const [showReciterModal, setShowReciterModal] = useState(false);
  const [showOfflineAudioModal, setShowOfflineAudioModal] = useState(false);
  const [showAthkarModal, setShowAthkarModal] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);
  const [ayahRangeStart, setAyahRangeStart] = useState<number>(1);
  const [ayahRangeEnd, setAyahRangeEnd] = useState<number>(1);
  const [rangeRepeatCount, setRangeRepeatCount] = useState<number>(3);
  const [repeatTab, setRepeatTab] = useState<'ayahs' | 'surah' | 'multi'>('ayahs');
  const [ayahRepeatMode, setAyahRepeatMode] = useState<'each_verse' | 'whole_range'>('each_verse');
  const [showMultiSurahModal, setShowMultiSurahModal] = useState(false);
  const [showEditProgressModal, setShowEditProgressModal] = useState(false);
  const [showAccessibilityModal, setShowAccessibilityModal] = useState(false);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [showReadQuranModal, setShowReadQuranModal] = useState(false);
  const [showVoiceAssistantModal, setShowVoiceAssistantModal] = useState(false);
  const [showAudioModal, setShowAudioModal] = useState(false);
  const quranRadio = useQuranRadio();
  const [showRadiosModal, setShowRadiosModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showPillarsModal, setShowPillarsModal] = useState(false);
  const { t, lang, isRtl, currentLanguageInfo } = useTranslation();

  // Refresh reading progress freshly from localStorage
  const refreshProgress = useCallback(() => {
    const prog = getReadingProgress();
    setProgress(prog);
    setBookmarks(getBookmarks());
    setPagesRead(getPagesVisited().length);
    const settings = getSettings();
    if (settings.selectedReciterId) {
      setSelectedReciterId(settings.selectedReciterId);
    }
    if (prog?.surahNumber) {
      setSelectedSurahForAudio(prog.surahNumber);
    }
  }, []);

  useEffect(() => {
    refreshProgress();
    const handleFocus = () => refreshProgress();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshProgress();
      }
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pageshow', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('noor-reading-progress-updated', refreshProgress);
    window.addEventListener('noor-pages-visited-updated', refreshProgress);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pageshow', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('noor-reading-progress-updated', refreshProgress);
      window.removeEventListener('noor-pages-visited-updated', refreshProgress);
    };
  }, [refreshProgress]);

  // Auto update on launch: checks and updates app automatically, and automatically requests all permissions
  useEffect(() => {
    // Silent PWA service worker update
    forcePwaUpdate().catch(() => {});

    // Automatically request all permissions as soon as app is installed/opened
    if (Capacitor.isNativePlatform()) {
      requestNativePermissions().catch(() => {});
    } else {
      requestNotificationPermission().catch(() => {});
    }

    const handlePwaUpdated = () => {
      setUpdateToast('تم تحديث التطبيق تلقائياً لأحدث إصدار ✨');
      setTimeout(() => setUpdateToast(null), 4000);
    };
    window.addEventListener('noor-pwa-updated', handlePwaUpdated);

    return () => {
      window.removeEventListener('noor-pwa-updated', handlePwaUpdated);
    };
  }, []);

  // Navigate directly to the last saved read page
  const handleContinueReading = useCallback(() => {
    const saved = getReadingProgress();
    const targetPage =
      saved && saved.pageNumber >= 1 && saved.pageNumber <= 604
        ? saved.pageNumber
        : progress && progress.pageNumber >= 1 && progress.pageNumber <= 604
        ? progress.pageNumber
        : 1;
    router.push(`/mushaf?page=${targetPage}`);
  }, [progress, router]);

  // Keep selectedSurahForAudio synchronized when audio plays a different surah (e.g. auto next)
  useEffect(() => {
    if (audio.currentSurah > 0 && audio.currentSurah !== selectedSurahForAudio) {
      setSelectedSurahForAudio(audio.currentSurah);
    }
  }, [audio.currentSurah, selectedSurahForAudio]);

  // Reset Ayah range limits to Ayah 1 when selectedSurahForAudio changes
  useEffect(() => {
    setAyahRangeStart(1);
    setAyahRangeEnd(1);
  }, [selectedSurahForAudio]);

  const currentReciter = POPULAR_RECITERS.find((r) => r.id === selectedReciterId) || POPULAR_RECITERS[0];

  // Start repeating a specific range of Ayahs from start to end
  const handleStartAyahRangeLoop = useCallback(() => {
    const meta = SURAH_METADATA[selectedSurahForAudio];
    const total = meta?.versesCount || 7;
    const start = Math.max(1, Math.min(total, ayahRangeStart));
    const end = Math.max(start, Math.min(total, ayahRangeEnd));
    triggerHaptic('repeat');
    stopAccessibilitySpeech();
    const modeDesc = ayahRepeatMode === 'each_verse' ? 'تكرار كل آية على حدة' : 'تكرار كامل المقطع معاً';
    const sName = getLocalizedSurahName(selectedSurahForAudio, lang);
    const rName = getLocalizedReciterName(selectedReciterId, lang);
    announceToScreenReader(
      lang === 'en'
        ? `Starting repetition for Surah ${sName} Ayahs ${start} to ${end}`
        : lang === 'tr'
        ? `${sName} Suresi ${start}-${end}. ayetler tekrar başlatıldı`
        : lang === 'ur'
        ? `سورۃ ${sName} آیات ${start} تا ${end} کا تکرار شروع ہوا`
        : `بدء ${modeDesc} من سورة ${meta?.name || ''} الآيات ${start} إلى ${end} بعدد ${
            rangeRepeatCount === 999 ? 'مستمر' : rangeRepeatCount
          } مرات`
    );
    audio.startAyahRangeLoop(
      selectedSurahForAudio,
      start,
      end,
      selectedReciterId,
      rName,
      rangeRepeatCount,
      ayahRepeatMode
    );
  }, [
    selectedSurahForAudio,
    ayahRangeStart,
    ayahRangeEnd,
    selectedReciterId,
    rangeRepeatCount,
    ayahRepeatMode,
    audio,
    lang,
  ]);

  // Toggle audio playback
  const handleTogglePlay = useCallback(() => {
    const sName = getLocalizedSurahName(selectedSurahForAudio, lang);
    const sLabel = formatSurahLabel(selectedSurahForAudio, lang);
    const rName = getLocalizedReciterName(selectedReciterId, lang);
    if (audio.isPlaying) {
      triggerHaptic('pause');
      announceToScreenReader(t('paused'));
      audio.pause();
    } else if (
      audio.currentSurah === selectedSurahForAudio &&
      audio.currentReciter === selectedReciterId &&
      audio.currentTime > 0
    ) {
      triggerHaptic('play');
      stopAccessibilitySpeech();
      announceToScreenReader(`${t('resume')} ${sLabel}`);
      audio.play();
    } else {
      triggerHaptic('play');
      stopAccessibilitySpeech();
      announceToScreenReader(`${t('play')} ${sLabel} - ${rName}`);
      audio.setAutoPlayNext(true);
      audio.loadAndPlay(
        selectedSurahForAudio,
        selectedReciterId,
        sName,
        rName
      );
    }
  }, [audio, selectedSurahForAudio, selectedReciterId, lang, t]);

  // Reciter change handler
  const handleReciterChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    const newId = parseInt(e.target.value, 10);
    setSelectedReciterId(newId);
    saveSettings({ selectedReciterId: newId });
    const rName = getLocalizedReciterName(newId, lang);
    triggerHaptic('tap');
    announceToScreenReader(`${t('select_reciter')}: ${rName}`);
    let targetSurah = audio.currentSurah || selectedSurahForAudio;
    if (newId === 114 && !isSurahAvailableForReciter(114, targetSurah)) {
      targetSurah = getNextSurahForReciter(114, targetSurah);
      setSelectedSurahForAudio(targetSurah);
    }
    const sName = getLocalizedSurahName(targetSurah, lang);
    audio.setAutoPlayNext(true);
    audio.loadAndPlay(
      targetSurah,
      newId,
      sName,
      rName
    );
  }, [audio, selectedSurahForAudio, lang, t]);

  // Play specific surah
  const handlePlaySurah = useCallback((surahNumber: number) => {
    const sName = getLocalizedSurahName(surahNumber, lang);
    const sLabel = formatSurahLabel(surahNumber, lang);
    const rName = getLocalizedReciterName(selectedReciterId, lang);
    if (selectedReciterId === 114 && !isSurahAvailableForReciter(114, surahNumber)) {
      const warnMsg =
        lang === 'en'
          ? `Surah ${sName} is not available in Sheikh Muhammad Rifat's rare radio archive (only 31 surahs available).`
          : lang === 'tr'
          ? `${sName} Suresi Şeyh Muhammed Rifat radyo arşivinde mevcut değildir (sadece 31 sure mevcuttur).`
          : lang === 'ur'
          ? `سورۃ ${sName} شیخ محمد رفعت کے نایاب ریڈیو ریکارڈ میں دستیاب نہیں ہے (صرف 31 سورتیں دستیاب ہیں)۔`
          : `سورة ${sName} غير متوفرة ضمن التسجيلات الإذاعية النادرة للشيخ محمد رفعت (متوفر 31 سورة فقط).`;
      announceToScreenReader(warnMsg);
      alert(warnMsg);
      return;
    }
    setSelectedSurahForAudio(surahNumber);
    if (audio.isPlaying && audio.currentSurah === surahNumber && audio.currentReciter === selectedReciterId) {
      triggerHaptic('pause');
      announceToScreenReader(`${t('listening_stop')}: ${sLabel}`);
      audio.pause();
    } else {
      triggerHaptic('play');
      stopAccessibilitySpeech();
      announceToScreenReader(`${t('play')} ${sLabel} - ${rName}`);
      audio.setAutoPlayNext(true);
      audio.loadAndPlay(
        surahNumber,
        selectedReciterId,
        sName,
        rName
      );
    }
  }, [audio, selectedReciterId, lang, t]);

  // Handle voice command results from BlindVoiceAssistantModal or Google Assistant
  const handleVoiceCommandResult = useCallback((res: VoiceCommandResult) => {
    if (res.action === 'repeat_ayah_range') {
      let sNum = res.surahNumber || audio.currentSurah || selectedSurahForAudio || 1;
      const recId = res.reciterId || selectedReciterId || 7;
      if (recId === 114 && !isSurahAvailableForReciter(114, sNum)) {
        sNum = getNextSurahForReciter(114, sNum);
      }
      const maxVerses = SURAH_METADATA[sNum]?.versesCount || 286;
      const startAyah = Math.max(1, Math.min(maxVerses, res.ayahStart || 1));
      const endAyah = Math.max(startAyah, Math.min(maxVerses, res.ayahEnd || startAyah));
      const repeats = Math.max(1, Math.min(999, res.repeatCount || 3));
      const mode = res.repeatMode || 'whole_range';

      const sName = res.surahName || getSurahName(sNum);
      const rName = res.reciterName || POPULAR_RECITERS.find((r) => r.id === recId)?.name || currentReciter.name;

      if (res.reciterId && res.reciterId !== selectedReciterId) {
        setSelectedReciterId(res.reciterId);
        saveSettings({ selectedReciterId: res.reciterId });
      }

      setSelectedSurahForAudio(sNum);
      setAyahRangeStart(startAyah);
      setAyahRangeEnd(endAyah);
      setRangeRepeatCount(repeats);
      setAyahRepeatMode(mode);
      setRepeatTab('ayahs');

      triggerHaptic('repeat');
      const repLabel = repeats === 999 ? 'بشكل مستمر' : repeats === 2 ? 'مرتين' : `${repeats} مرات`;
      const rangeLabel = startAyah === endAyah ? `الآية ${startAyah}` : `من الآية ${startAyah} إلى الآية ${endAyah}`;
      announceToScreenReader(`جاري تكرار ${rangeLabel} من سورة ${sName} ${repLabel} بصوت الشيخ ${rName}`);
      audio.startAyahRangeLoop(sNum, startAyah, endAyah, recId, rName, repeats, mode);
    } else if (res.action === 'repeat_surah') {
      const repeats = Math.max(2, Math.min(999, res.repeatCount || 3));
      const recId = res.reciterId || selectedReciterId || 7;

      // إذا طلب تكرار المقطع أو الآية الحالية دون أرقام جديدة وكان نطاق الآيات نشطاً بالفعل
      if (!res.surahNumber && audio.isAyahRangeLooping && audio.ayahRangeStart && audio.ayahRangeEnd) {
        const sNum = audio.currentSurah || selectedSurahForAudio || 1;
        const rName = res.reciterName || POPULAR_RECITERS.find((r) => r.id === recId)?.name || currentReciter.name;
        const mode = res.repeatMode || audio.ayahRepeatMode || 'whole_range';
        setRangeRepeatCount(repeats);
        setAyahRepeatMode(mode);
        triggerHaptic('repeat');
        audio.startAyahRangeLoop(sNum, audio.ayahRangeStart, audio.ayahRangeEnd, recId, rName, repeats, mode);
        return;
      }

      // إذا طلب تكرار الآية الحالية بدون رقم آية وكان يقرأ مقطع آية الآن
      if (!res.surahNumber && res.isAyahRepeat && audio.currentAyahNumber && audio.currentSurah) {
        const sNum = audio.currentSurah;
        const ayah = audio.currentAyahNumber;
        const rName = res.reciterName || POPULAR_RECITERS.find((r) => r.id === recId)?.name || currentReciter.name;
        setAyahRangeStart(ayah);
        setAyahRangeEnd(ayah);
        setRangeRepeatCount(repeats);
        triggerHaptic('repeat');
        audio.startAyahRangeLoop(sNum, ayah, ayah, recId, rName, repeats, 'each_verse');
        return;
      }

      let sNum = res.surahNumber || audio.currentSurah || selectedSurahForAudio || 1;
      if (recId === 114 && !isSurahAvailableForReciter(114, sNum)) {
        sNum = getNextSurahForReciter(114, sNum);
      }
      const sName = res.surahName || getSurahName(sNum);
      const rName = res.reciterName || POPULAR_RECITERS.find((r) => r.id === recId)?.name || currentReciter.name;

      if (res.reciterId && res.reciterId !== selectedReciterId) {
        setSelectedReciterId(res.reciterId);
        saveSettings({ selectedReciterId: res.reciterId });
      }

      audio.stopAyahRangeLoop();
      audio.setRepeatCount(repeats);
      setSelectedSurahForAudio(sNum);
      setRepeatTab('surah');
      triggerHaptic('repeat');
      const repLabel = repeats === 999 ? 'بشكل مستمر' : repeats === 2 ? 'مرتين' : `${repeats} مرات`;
      announceToScreenReader(`جاري تشغيل وتكرار سورة ${sName} ${repLabel} بصوت الشيخ ${rName}`);
      audio.loadAndPlay(sNum, recId, sName, rName, undefined, true);
    } else if (res.action === 'play_surah' && res.surahNumber) {
      let sNum = res.surahNumber;
      const recId = res.reciterId || selectedReciterId || 7;
      if (recId === 114 && !isSurahAvailableForReciter(114, sNum)) {
        sNum = getNextSurahForReciter(114, sNum);
      }
      const sName = res.surahName || getSurahName(sNum);
      const rName = res.reciterName || POPULAR_RECITERS.find((r) => r.id === recId)?.name || currentReciter.name;

      if (res.reciterId && res.reciterId !== selectedReciterId) {
        setSelectedReciterId(res.reciterId);
        saveSettings({ selectedReciterId: res.reciterId });
      }

      // تفعيل الانتقال التلقائي للسور التالية للمكفوفين والمستخدمين
      audio.setAutoPlayNext(true);

      setSelectedSurahForAudio(sNum);
      triggerHaptic('play');
      announceToScreenReader(`جاري تشغيل سورة ${sName} بصوت الشيخ ${rName} وسوف تتلوها السور التالية تلقائياً`);
      audio.loadAndPlay(sNum, recId, sName, rName);
    } else if (res.action === 'pause') {
      triggerHaptic('pause');
      audio.pause();
      if (quranRadio.isPlaying) {
        quranRadio.stopRadio();
      }
    } else if (res.action === 'resume') {
      triggerHaptic('play');
      if (quranRadio.currentStation && !quranRadio.isPlaying) {
        quranRadio.togglePlayPause();
      } else {
        audio.play();
      }
    } else if (res.action === 'next') {
      triggerHaptic('next');
      audio.playNextSurah();
    } else if (res.action === 'previous') {
      triggerHaptic('prev');
      audio.playPreviousSurah();
    } else if (res.action === 'where_am_i') {
      triggerHaptic('alert');
      const saved = getReadingProgress();
      const p = saved?.pageNumber || 1;
      const s = saved?.surahNumber || 1;
      const sn = getSurahName(s);
      speakAccessibility(`آخر موضع توقفت عنده هو سورة ${sn}، صفحة ${p}`, { force: true });
      announceToScreenReader(`آخر موضع توقفت عنده هو سورة ${sn}، صفحة ${p}`);
    } else if (res.action === 'open_read_quran') {
      triggerHaptic('tap');
      setShowReadQuranModal(true);
    } else if (res.action === 'open_radios') {
      triggerHaptic('tap');
      setShowRadiosModal(true);
      speakAccessibility('تم فتح نافذة إذاعات القرآن الكريم', { force: true });
      announceToScreenReader('تم فتح نافذة إذاعات القرآن الكريم');
    } else if (res.action === 'play_radio') {
      triggerHaptic('play');
      const stId = res.stationId || 'cairo-egypt';
      const targetStation = quranRadio.stations.find((st) => st.id === stId) || quranRadio.stations[0];
      if (targetStation) {
        // إذا كان هناك تلاوة عادية تعمل، نوقفها لتجنب تداخل الأصوات
        if (audio.isPlaying) {
          audio.pause();
        }
        quranRadio.playStation(targetStation);
        setShowRadiosModal(true);
        const speechMsg = `جاري تشغيل ${targetStation.name} وفتح نافذة الإذاعات`;
        speakAccessibility(speechMsg, { force: true });
        announceToScreenReader(speechMsg);
      } else {
        setShowRadiosModal(true);
      }
    }
  }, [selectedReciterId, selectedSurahForAudio, currentReciter.name, audio, quranRadio]);

  // Keep a stable ref for handleVoiceCommandResult to avoid re-triggering effects
  const handleVoiceCommandResultRef = useRef(handleVoiceCommandResult);
  useEffect(() => {
    handleVoiceCommandResultRef.current = handleVoiceCommandResult;
  }, [handleVoiceCommandResult]);

  // Track if auto-launch has already been evaluated for this session
  const hasAutoVoiceCheckedRef = useRef(false);

  // Stable callback to close the voice assistant modal
  const handleCloseVoiceModal = useCallback(() => {
    setShowVoiceAssistantModal(false);
  }, []);

  // Listen for native voice commands triggered by Android intents (Google Assistant / Voice Match)
  useEffect(() => {
    // 1. Check if Comprehensive Blind Mode (وضع المكفوفين الشامل) or auto voice launch is enabled
    if (!hasAutoVoiceCheckedRef.current) {
      hasAutoVoiceCheckedRef.current = true;
      const acc = getAccessibilitySettings();
      const shouldLaunch = acc.blindMode || isAutoVoiceAssistantOnLaunch();
      if (shouldLaunch) {
        setTimeout(() => {
          setShowVoiceAssistantModal(true);
        }, 350);
      }
    }

    // 2. Check if launched by Google Assistant intent
    consumeNativeVoiceLaunch().then(({ isVoiceLaunch, query }) => {
      if (isVoiceLaunch) {
        if (query) {
          import('@/lib/voice-command-engine').then(({ parseVoiceCommand }) => {
            const res = parseVoiceCommand(query);
            handleVoiceCommandResultRef.current(res);
          });
        } else {
          setShowVoiceAssistantModal(true);
        }
      }
    }).catch(() => {});

    // 3. Also listen for custom events if already mounted
    const handleVoiceTrigger = () => {
      setShowVoiceAssistantModal(true);
    };

    const handleVoiceSearch = (e: Event) => {
      const custom = e as CustomEvent<{ query?: string }>;
      const query = custom.detail?.query;
      if (query) {
        import('@/lib/voice-command-engine').then(({ parseVoiceCommand }) => {
          const res = parseVoiceCommand(query);
          handleVoiceCommandResultRef.current(res);
        });
      } else {
        setShowVoiceAssistantModal(true);
      }
    };

    window.addEventListener('noor-voice-command-trigger', handleVoiceTrigger);
    window.addEventListener('noor-voice-play-search', handleVoiceSearch);

    return () => {
      window.removeEventListener('noor-voice-command-trigger', handleVoiceTrigger);
      window.removeEventListener('noor-voice-play-search', handleVoiceSearch);
    };
  }, []);

  // Modals state ref to guarantee instant, reliable back navigation without stale closures
  const homeModalsRef = useRef({
    showReadQuranModal,
    showAudioModal,
    showPrayerModal,
    showRadiosModal,
    showOfflineModal,
    showAthkarModal,
    showAccessibilityModal,
    showVoiceAssistantModal,
    showReciterModal,
    showOfflineAudioModal,
    showMultiSurahModal,
    showEditProgressModal,
    showBarcodeModal,
    showInstallModal,
    showLanguageModal,
    showPillarsModal,
  });

  useEffect(() => {
    homeModalsRef.current = {
      showReadQuranModal,
      showAudioModal,
      showPrayerModal,
      showRadiosModal,
      showOfflineModal,
      showAthkarModal,
      showAccessibilityModal,
      showVoiceAssistantModal,
      showReciterModal,
      showOfflineAudioModal,
      showMultiSurahModal,
      showEditProgressModal,
      showBarcodeModal,
      showInstallModal,
      showLanguageModal,
      showPillarsModal,
    };
  });

  // Close all open modals helper
  const closeAllHomeModals = useCallback(() => {
    setShowReadQuranModal(false);
    setShowAudioModal(false);
    setShowPrayerModal(false);
    setShowRadiosModal(false);
    setShowOfflineModal(false);
    setShowAthkarModal(false);
    setShowAccessibilityModal(false);
    setShowVoiceAssistantModal(false);
    setShowReciterModal(false);
    setShowOfflineAudioModal(false);
    setShowMultiSurahModal(false);
    setShowEditProgressModal(false);
    setShowBarcodeModal(false);
    setShowInstallModal(false);
    setShowLanguageModal(false);
    setShowPillarsModal(false);
  }, []);

  const isAnyHomeModalOpen = Boolean(
    showReadQuranModal ||
    showAudioModal ||
    showPrayerModal ||
    showRadiosModal ||
    showOfflineModal ||
    showAthkarModal ||
    showAccessibilityModal ||
    showVoiceAssistantModal ||
    showReciterModal ||
    showOfflineAudioModal ||
    showMultiSurahModal ||
    showEditProgressModal ||
    showBarcodeModal ||
    showInstallModal ||
    showLanguageModal ||
    showPillarsModal
  );

  const modalHistoryPushedRef = useRef(false);

  // Push state to browser history whenever any window/modal opens so the phone's back button closes the window instead of exiting to phone home screen
  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (isAnyHomeModalOpen) {
      if (!modalHistoryPushedRef.current) {
        modalHistoryPushedRef.current = true;
        window.history.pushState({ noorModalOpen: true }, '');
      }
    } else {
      if (modalHistoryPushedRef.current) {
        modalHistoryPushedRef.current = false;
        if (window.history.state && window.history.state.noorModalOpen) {
          window.history.back();
        }
      }
    }
  }, [isAnyHomeModalOpen]);

  // Universal Popstate listener: catches phone hardware back button on Chrome, mobile browsers, PWA, and WebView
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = () => {
      const s = homeModalsRef.current;
      const anyOpen = Boolean(
        s.showReadQuranModal ||
        s.showAudioModal ||
        s.showPrayerModal ||
        s.showRadiosModal ||
        s.showOfflineModal ||
        s.showAthkarModal ||
        s.showAccessibilityModal ||
        s.showVoiceAssistantModal ||
        s.showReciterModal ||
        s.showOfflineAudioModal ||
        s.showMultiSurahModal ||
        s.showEditProgressModal ||
        s.showBarcodeModal ||
        s.showInstallModal ||
        s.showLanguageModal ||
        s.showPillarsModal
      );

      if (anyOpen) {
        modalHistoryPushedRef.current = false;
        closeAllHomeModals();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [closeAllHomeModals]);

  // Hardware Back Button Handler for Home Page (closes any open modal, returns false if on home page with no modal open)
  useEffect(() => {
    window.__handleHardwareBack = () => {
      const s = homeModalsRef.current;
      const anyOpen = Boolean(
        s.showReadQuranModal ||
        s.showAudioModal ||
        s.showPrayerModal ||
        s.showRadiosModal ||
        s.showOfflineModal ||
        s.showAthkarModal ||
        s.showAccessibilityModal ||
        s.showVoiceAssistantModal ||
        s.showReciterModal ||
        s.showOfflineAudioModal ||
        s.showMultiSurahModal ||
        s.showEditProgressModal ||
        s.showBarcodeModal ||
        s.showInstallModal ||
        s.showLanguageModal ||
        s.showPillarsModal
      );

      if (anyOpen) {
        closeAllHomeModals();
        if (modalHistoryPushedRef.current) {
          modalHistoryPushedRef.current = false;
          if (typeof window !== 'undefined' && window.history.state?.noorModalOpen) {
            window.history.back();
          }
        }
        return true;
      }

      return false;
    };

    return () => {
      window.__handleHardwareBack = undefined;
    };
  }, [closeAllHomeModals]);

  // Select reciter from modal
  const handleSelectReciterFromModal = useCallback((id: number, name: string) => {
    setSelectedReciterId(id);
    saveSettings({ selectedReciterId: id });
    setShowReciterModal(false);
    let targetSurah = audio.currentSurah || selectedSurahForAudio;
    if (id === 114 && !isSurahAvailableForReciter(114, targetSurah)) {
      targetSurah = getNextSurahForReciter(114, targetSurah);
      setSelectedSurahForAudio(targetSurah);
    }
    const sName = getLocalizedSurahName(targetSurah, lang);
    const rName = getLocalizedReciterName(id, lang);
    triggerHaptic('play');
    stopAccessibilitySpeech();
    announceToScreenReader(`${t('play')} ${formatSurahLabel(targetSurah, lang)} - ${rName}`);
    audio.setAutoPlayNext(true);
    audio.loadAndPlay(targetSurah, id, sName, rName);
  }, [audio, selectedSurahForAudio, lang, t]);

  const currentStoppedPage =
    progress && progress.pageNumber >= 1 && progress.pageNumber <= 604
      ? progress.pageNumber
      : 1;
  const stoppedSurahMeta = getSurahForPage(currentStoppedPage);
  const actualPagesRead = Math.max(pagesRead, currentStoppedPage > 1 ? currentStoppedPage : pagesRead);
  const percentage = Math.min(
    100,
    Math.round(((actualPagesRead > 0 ? actualPagesRead : currentStoppedPage) / 604) * 1000) / 10
  );

  const formatLastReadTime = (isoString?: string) => {
    if (!isoString) return 'اليوم';
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return 'اليوم';
      const now = new Date();
      const diffHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
      if (diffHours < 1) return 'منذ قليل';
      if (diffHours < 24 && now.getDate() === date.getDate()) {
        return `اليوم ${date.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}`;
      }
      if (diffHours < 48) return 'أمس';
      return date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' });
    } catch {
      return 'اليوم';
    }
  };
  const currentSurahMeta = SURAH_METADATA[selectedSurahForAudio] || SURAH_METADATA[1];
  const totalVerses = currentSurahMeta?.versesCount || 7;

  return (
    <div className={`min-h-screen ${audio.currentSurah > 0 ? 'pb-28' : 'pb-8'}`} style={{ backgroundColor: '#FBF8EF' }} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Main Container */}
      <header
        className="px-4 sm:px-6 pt-2.5 pb-5 shadow-md"
        style={{ backgroundColor: '#123B2A', color: 'white' }}
      >
        <div className="max-w-xl mx-auto space-y-2 sm:space-y-2.5">
          {/* 1. TOP BANNER: صدقة جارية (تأثير فلاشي جذاب مع نجمة فلاشية يميناً وشمالاً) */}
          <div
            className="w-full py-1.5 px-3 rounded-xl border-2 border-[#C8A85B] shadow-md text-center select-none flash-window flash-delay-1 relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, #184E38 0%, #123B2A 50%, #0A271B 100%)',
              boxShadow: '0 3px 12px -2px rgba(200, 168, 91, 0.3)',
            }}
          >
            <div className="flex items-center justify-between gap-1.5">
              {/* Flashing Islamic Star on the Right (نجمة فلاشية عن اليمين) */}
              <div
                className="sadaqah-flash-star-right shrink-0 p-0.5"
                aria-hidden="true"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="w-5 h-5 sm:w-6 sm:h-6 overflow-visible">
                  <defs>
                    <linearGradient id="sadaqahStarGradRight" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="35%" stopColor="#FFF275" />
                      <stop offset="70%" stopColor="#FFD700" />
                      <stop offset="100%" stopColor="#C8A85B" />
                    </linearGradient>
                    <radialGradient id="sadaqahAuraRight" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                      <stop offset="45%" stopColor="#FFD700" stopOpacity="0.55" />
                      <stop offset="100%" stopColor="#C8A85B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="12" cy="12" r="9" fill="url(#sadaqahAuraRight)" className="sadaqah-star-rays" />
                  <path
                    d="M12 2L14.4 7.6L20 5.2L17.6 10.8L22 12L17.6 13.2L20 18.8L14.4 16.4L12 22L9.6 16.4L4 18.8L6.4 13.2L2 12L6.4 10.8L4 5.2L9.6 7.6L12 2Z"
                    fill="url(#sadaqahStarGradRight)"
                    stroke="#FFFFFF"
                    strokeWidth="0.85"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="2.4" fill="#FFFFFF" />
                </svg>
              </div>

              {/* Center Content: العنوان والدعاء مع الحفاظ التام على الخطوط والأحجام */}
              <div className="flex-1 min-w-0 flex flex-col items-center justify-center">
                <div className="flex items-center justify-center gap-1.5">
                  <span className="text-base sm:text-lg text-[#C8A85B]">🤲</span>
                  <h2
                    className="text-base sm:text-lg font-black text-[#F7EED8] tracking-wider"
                    style={{ fontFamily: "'Amiri', serif" }}
                  >
                    {t('sadaqah_title')}
                  </h2>
                  <span className="text-base sm:text-lg text-[#C8A85B]">🤲</span>
                </div>
                <p className="text-[11px] sm:text-xs text-[#C8A85B] font-medium mt-0.5 truncate max-w-full" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('sadaqah_subtitle')}
                </p>
                {/* نافذة صغيرة: حمّل التطبيق + زر لغة التطبيق */}
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 mt-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setShowBarcodeModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-[#C8A85B] hover:bg-[#dfc278] text-[#123B2A] border border-[#C8A85B] active:scale-95 transition-all shadow-xs cursor-pointer"
                    style={{ fontFamily: "'Tajawal', sans-serif" }}
                    title="اضغط للانتقال إلى باركود تحميل التطبيق"
                  >
                    <span>📲</span>
                    <span>{t('download_app')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLanguageModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-bold bg-white/15 hover:bg-white/25 text-[#F7EED8] border border-[#C8A85B]/60 active:scale-95 transition-all shadow-xs cursor-pointer"
                    style={{ fontFamily: "'Tajawal', sans-serif" }}
                    title={t('select_language')}
                  >
                    <span>{currentLanguageInfo.flag}</span>
                    <span>{currentLanguageInfo.nativeName}</span>
                  </button>
                </div>
              </div>

              {/* Flashing Islamic Star on the Left (نجمة فلاشية على الشمال قوية ومطابقة لليمين) */}
              <div
                className="sadaqah-flash-star-left shrink-0 p-0.5"
                aria-hidden="true"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="w-5 h-5 sm:w-6 sm:h-6 overflow-visible">
                  <defs>
                    <linearGradient id="sadaqahStarGradLeft" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="35%" stopColor="#FFF275" />
                      <stop offset="70%" stopColor="#FFD700" />
                      <stop offset="100%" stopColor="#C8A85B" />
                    </linearGradient>
                    <radialGradient id="sadaqahAuraLeft" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
                      <stop offset="45%" stopColor="#FFD700" stopOpacity="0.55" />
                      <stop offset="100%" stopColor="#C8A85B" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="12" cy="12" r="9" fill="url(#sadaqahAuraLeft)" className="sadaqah-star-rays" />
                  <path
                    d="M12 2L14.4 7.6L20 5.2L17.6 10.8L22 12L17.6 13.2L20 18.8L14.4 16.4L12 22L9.6 16.4L4 18.8L6.4 13.2L2 12L6.4 10.8L4 5.2L9.6 7.6L12 2Z"
                    fill="url(#sadaqahStarGradLeft)"
                    stroke="#FFFFFF"
                    strokeWidth="0.85"
                    strokeLinejoin="round"
                  />
                  <circle cx="12" cy="12" r="2.4" fill="#FFFFFF" />
                </svg>
              </div>
            </div>
          </div>

          {/* 2. CENTER: شعار التطبيق (تأثير فلاشي جذاب مع الحفاظ التام على حجم الشعار وحجم الخطوط) */}
          <div
            className="w-full max-w-[270px] mx-auto py-2.5 px-3 sm:py-3 sm:px-4 rounded-2xl border-2 border-[#C8A85B]/70 shadow-lg flex flex-col items-center justify-center text-center transition-transform hover:scale-[1.01] flash-window flash-delay-2"
            style={{
              background: 'linear-gradient(135deg, #184E38 0%, #123B2A 50%, #0A271B 100%)',
              boxShadow: '0 4px 16px -3px rgba(0, 0, 0, 0.4), 0 0 10px rgba(200, 168, 91, 0.2)',
            }}
          >
            <AnimatedLogo size="lg" />
            <h1
              className="text-2xl sm:text-3xl font-black text-[#F7EED8] mt-0.5 tracking-wide"
              style={{ fontFamily: "'Amiri', serif" }}
            >
              {t('app_name', 'أنيس المحراب')}
            </h1>
            <p
              className="text-xs text-[#C8A85B] font-bold mt-0.5"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              {t('app_subtitle', 'نور وهدى • رفيقك مع القرآن الكريم')}
            </p>
          </div>

          {/* 3. WIDE CARD: تقدمك في القراءة (بنفس نمط باقي النوافذ: العاج والذهب الملكي) */}
          <div
            className="w-full rounded-2xl py-2.5 px-3.5 sm:py-3 sm:px-4 border-2 border-[#C8A85B] shadow-lg text-right transition-all flash-window flash-delay-3"
            style={{
              background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
            }}
          >
            {/* Header: Title, Owner Badge, Percentage & Edit */}
            <div className="flex justify-between items-center mb-1.5">
              <div className="flex items-center gap-1.5">
                <span className="text-xl shrink-0 filter drop-shadow">📖</span>
                <span
                  className="text-sm sm:text-base font-extrabold text-[#123B2A] flex items-center gap-2"
                  style={{ fontFamily: "'Amiri', serif" }}
                >
                  <span>{t('current_progress_title')}</span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-sm font-mono font-black text-[#7A5C1E]" dir="ltr">
                  {percentage}%
                </span>
                <button
                  type="button"
                  onClick={() => setShowEditProgressModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-bold bg-[#123B2A]/10 hover:bg-[#123B2A]/15 text-[#123B2A] border border-[#C8A85B]/60 active:scale-95 transition cursor-pointer"
                  title="تعديل صفحة التوقف وعدد الصفحات المقروءة"
                >
                  <span>✏️</span>
                  <span>{t('edit')}</span>
                </button>
              </div>
            </div>

            {/* Quick Stats Line */}
            <div className="flex items-center justify-between text-xs mb-1.5 bg-white/85 rounded-xl px-2.5 py-1.5 border border-[#C8A85B]/40 shadow-2xs">
              <div className="flex items-center gap-2 min-w-0 truncate">
                <span className="text-[#123B2A] font-black text-sm sm:text-base shrink-0" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('page')} {currentStoppedPage}
                </span>
                {stoppedSurahMeta && (
                  <span className="text-xs text-[#7A5C1E] font-bold truncate">
                    ({getLocalizedSurahName(stoppedSurahMeta.number, lang)} • {t('juz')} {stoppedSurahMeta.startPage})
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[#7A5C1E] flex items-center gap-2 shrink-0 font-bold">
                <span>{actualPagesRead} {t('of_pages')}</span>
                <span className="text-[#C8A85B]">•</span>
                <span className="text-[10px] text-[#7A5C1E]/80">{formatLastReadTime(progress?.updatedAt)}</span>
              </div>
            </div>

            {/* Slim Progress Bar */}
            <div className="h-1.5 rounded-full overflow-hidden bg-[#123B2A]/15 mb-2 relative">
              <div
                className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-[#C8A85B] via-[#eed596] to-[#C8A85B]"
                style={{ width: `${Math.max(2, percentage)}%` }}
              />
            </div>

            {/* Action Button: Continue Reading */}
            <button
              type="button"
              onClick={handleContinueReading}
              className="w-full py-2 px-3.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-[#123B2A] via-[#1a4e39] to-[#123B2A] text-[#F7EED8] hover:brightness-110 active:scale-[0.99] transition shadow-md cursor-pointer flex items-center justify-between border border-[#C8A85B]"
              style={{ fontFamily: "'Tajawal', sans-serif" }}
            >
              <div className="flex items-center gap-2 truncate min-w-0">
                <span className="text-sm text-[#FFD700]">▶</span>
                <span className="truncate">
                  {t('continue_reading')} {currentStoppedPage} {stoppedSurahMeta ? `(${formatSurahLabel(stoppedSurahMeta.number, lang)})` : ''}
                </span>
              </div>
              <span className="text-xs font-black text-[#FFD700] shrink-0 mx-2">{t('open_mushaf')}</span>
            </button>
          </div>

          {/* 4. THE 2-COLUMN GRID (8 SECTIONS EXACTLY AS IN THE DIAGRAM) */}
          <div className="w-full grid grid-cols-2 gap-2.5 sm:gap-3">
            {/* ROW 1: RIGHT = اقرأ القرآن */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowReadQuranModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.02] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-28 sm:min-h-32 overflow-hidden flash-window flash-delay-1 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('read_quran')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow">📖</span>
                <span className="text-[11px] font-black text-[#FFD700] bg-[#123B2A] px-2 py-0.5 rounded-full border border-[#C8A85B]/60 shadow-xs">
                  {t('index')}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[15px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('read_quran')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('read_quran_sub')}
                </p>
              </div>
            </button>

            {/* ROW 1: LEFT = استمع للقرآن */}
            <div
              onClick={() => {
                triggerHaptic('tap');
                setShowAudioModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 transition-all shadow-lg hover:shadow-2xl hover:scale-[1.02] cursor-pointer min-h-28 sm:min-h-32 overflow-hidden ${isRtl ? 'text-right' : 'text-left'} ${
                audio.isPlaying
                  ? 'border-emerald-500 ring-2 ring-emerald-400/50 flash-window-emerald'
                  : 'border-[#C8A85B] flash-window'
              } flash-delay-2`}
              style={{
                background: audio.isPlaying
                  ? 'linear-gradient(135deg, #E8F5E9 0%, #D2EBD4 50%, #BFE4C3 100%)'
                  : 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              role="button"
              tabIndex={0}
              aria-label={t('listen_quran')}
            >
              <div className="flex items-center justify-between w-full">
                <span className={`text-3xl filter drop-shadow ${audio.isPlaying ? 'animate-pulse' : ''}`}>🎧</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTogglePlay();
                  }}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm shadow-md transition active:scale-90 cursor-pointer ${
                    audio.isPlaying
                      ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                      : 'bg-[#123B2A] hover:bg-[#0B5B43] text-[#FFD700] border border-[#C8A85B]'
                  }`}
                  title={audio.isPlaying ? 'إيقاف مؤقت' : 'تشغيل الاستماع'}
                  aria-label={audio.isPlaying ? 'إيقاف مؤقت' : 'تشغيل الاستماع'}
                >
                  {audio.isPlaying ? '⏸' : '▶'}
                </button>
              </div>
              <div className="mt-auto">
                <div className="flex items-center justify-between">
                  <h3
                    className={`text-[15px] sm:text-lg md:text-xl font-black leading-snug ${audio.isPlaying ? 'text-[#0B5B43]' : 'text-[#123B2A]'}`}
                    style={{ fontFamily: "'Amiri', serif" }}
                  >
                    {t('listen_quran')}
                  </h3>
                  {audio.isPlaying && (
                    <span className="text-[10px] bg-emerald-700 text-white px-1.5 py-0.5 rounded-full font-black shadow-xs">
                      {t('active')}
                    </span>
                  )}
                </div>
                <p
                  className={`text-xs sm:text-[13px] font-extrabold mt-0.5 truncate ${audio.isPlaying ? 'text-[#083526]' : 'text-[#5C410D]'}`}
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  {t('reciter_prefix')} {getLocalizedReciterName(selectedReciterId, lang)}
                </p>
              </div>
            </div>

            {/* ROW 2: RIGHT = أوقات الصلوات (الآذان) */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowPrayerModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.02] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-28 sm:min-h-32 overflow-hidden flash-window flash-delay-3 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('prayer_times')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow">🕌</span>
                <span className="text-[11px] font-black text-[#FFD700] bg-[#123B2A] px-2 py-0.5 rounded-full border border-[#C8A85B]/60 truncate max-w-[105px] shadow-xs">
                  {prayerTimes.prayerData.nextPrayer.name}: {prayerTimes.prayerData.nextPrayer.time12}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[15px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('prayer_times')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('remaining')} {prayerTimes.prayerData.nextPrayer.remainingFormatted}
                </p>
              </div>
            </button>

            {/* ROW 2: LEFT = إذاعات القرآن الكريم */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowRadiosModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 transition-all shadow-lg hover:shadow-2xl hover:scale-[1.02] cursor-pointer min-h-28 sm:min-h-32 overflow-hidden ${isRtl ? 'text-right' : 'text-left'} ${
                quranRadio.isPlaying
                  ? 'border-amber-600 ring-2 ring-amber-400/50 flash-window-emerald'
                  : 'border-[#C8A85B] active:scale-95 flash-window'
              } flash-delay-4`}
              style={{
                background: quranRadio.isPlaying
                  ? 'linear-gradient(135deg, #FFF3E0 0%, #FFE0B2 50%, #FFCC80 100%)'
                  : 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('quran_radios')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow">📻</span>
                <span className={`text-[11px] font-black px-2 py-0.5 rounded-full border shadow-xs ${
                  quranRadio.isPlaying
                    ? 'bg-red-600 text-white border-red-500 animate-pulse'
                    : 'bg-[#123B2A] text-[#FFD700] border-[#C8A85B]/60'
                }`}>
                  {quranRadio.isPlaying ? t('live_broadcast_active') : t('live_broadcast')}
                </span>
              </div>
              <div className="mt-auto">
                <h3
                  className={`text-[17px] sm:text-lg md:text-xl font-black leading-snug ${quranRadio.isPlaying ? 'text-[#7A3E00]' : 'text-[#123B2A]'}`}
                  style={{ fontFamily: "'Amiri', serif" }}
                >
                  {t('quran_radios')}
                </h3>
                <p
                  className={`text-xs sm:text-[13px] font-extrabold mt-0.5 truncate ${quranRadio.isPlaying ? 'text-[#934800]' : 'text-[#5C410D]'}`}
                  style={{ fontFamily: "'Tajawal', sans-serif" }}
                >
                  {quranRadio.isPlaying ? quranRadio.currentStation?.name : t('quran_radios_sub')}
                </p>
              </div>
            </button>

            {/* ROW 3: RIGHT = تحميل المصحف */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowOfflineModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.02] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-28 sm:min-h-32 overflow-hidden flash-window flash-delay-5 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('download_mushaf')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow">📥</span>
                <span className="text-[11px] font-black text-[#FFD700] bg-[#123B2A] px-2 py-0.5 rounded-full border border-[#C8A85B]/60 shadow-xs">
                  {t('offline')}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[17px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('download_mushaf')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('download_mushaf_sub')}
                </p>
              </div>
            </button>

            {/* ROW 3: LEFT = الأذكار */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowAthkarModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 transition-all shadow-lg hover:shadow-2xl hover:scale-[1.02] cursor-pointer min-h-28 sm:min-h-32 overflow-hidden ${isRtl ? 'text-right' : 'text-left'} ${
                autoAthkar?.settings?.enabled
                  ? 'border-emerald-500 ring-2 ring-emerald-400/40 flash-window-emerald'
                  : 'border-[#C8A85B] active:scale-95 flash-window'
              } flash-delay-6`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('athkar')}
            >
              <div className="flex items-center justify-between w-full">
                <span className={`text-3xl filter drop-shadow ${autoAthkar?.settings?.enabled ? 'animate-bounce' : ''}`}>🔔</span>
                <span className={`text-[11px] font-black px-2 py-0.5 rounded-full border shadow-xs ${
                  autoAthkar?.settings?.enabled
                    ? 'bg-emerald-800 text-white border-emerald-600'
                    : 'bg-[#123B2A] text-[#FFD700] border-[#C8A85B]/60'
                }`}>
                  {autoAthkar?.settings?.enabled ? `${t('every_mins')} ${autoAthkar?.settings?.intervalMinutes ?? 10} ${t('min_short')}` : t('paused')}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[15px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('athkar')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('athkar_sub')}
                </p>
              </div>
            </button>

            {/* ROW 4: RIGHT = المكفوفين */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowAccessibilityModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.02] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-28 sm:min-h-32 overflow-hidden flash-window flash-delay-7 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('accessibility')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow">🦯</span>
                <span className="text-[11px] font-black text-[#FFD700] bg-[#123B2A] px-2 py-0.5 rounded-full border border-[#C8A85B]/60 shadow-xs">
                  {t('access_badge')}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[17px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('accessibility')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('accessibility_sub')}
                </p>
              </div>
            </button>

            {/* ROW 4: LEFT = نطق السورة */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowVoiceAssistantModal(true);
              }}
              className={`group relative flex flex-col justify-between p-3 sm:p-3.5 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.02] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-28 sm:min-h-32 overflow-hidden flash-window flash-delay-8 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('voice_assistant')}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-3xl filter drop-shadow animate-bounce">🎙️</span>
                <span className="text-[11px] font-black text-[#FFD700] bg-[#123B2A] px-2 py-0.5 rounded-full border border-[#C8A85B]/60 shadow-xs">
                  {t('voice_badge')}
                </span>
              </div>
              <div className="mt-auto">
                <h3 className="text-[17px] sm:text-lg md:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                  {t('voice_assistant')}
                </h3>
                <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                  {t('voice_assistant_sub')}
                </p>
              </div>
            </button>

            {/* ROW 5 (FULL WIDTH): نافذة أركان الإسلام الخمسة */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                setShowPillarsModal(true);
              }}
              className={`col-span-2 group relative flex items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl border-2 border-[#C8A85B] hover:scale-[1.01] active:scale-95 transition-all shadow-lg hover:shadow-2xl cursor-pointer min-h-[5.25rem] sm:min-h-[5.75rem] overflow-hidden flash-window flash-delay-2 ${isRtl ? 'text-right' : 'text-left'}`}
              style={{
                background: 'linear-gradient(135deg, #FFFDF8 0%, #F8F2E2 50%, #EFE4C8 100%)',
              }}
              aria-label={t('pillars_of_islam', 'أركان الإسلام')}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="text-3xl sm:text-4xl filter drop-shadow shrink-0">🕋</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg sm:text-xl font-black text-[#123B2A] leading-snug" style={{ fontFamily: "'Amiri', serif" }}>
                    {t('pillars_of_islam', 'أركان الإسلام')}
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#5C410D] font-extrabold mt-0.5 truncate" style={{ fontFamily: "'Tajawal', sans-serif" }}>
                    {t('pillars_of_islam_sub', 'الشهادتان • الصلاة • الزكاة • الصيام • الحج (أحكام ومصادر)')}
                  </p>
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-black text-[#FFD700] bg-[#123B2A] px-2.5 py-1 rounded-full border border-[#C8A85B]/60 shadow-xs shrink-0">
                {t('pillars_badge', '٥ أركان')}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Audio Control & Repetition Modal */}
      <AudioControlModal
        isOpen={showAudioModal}
        onClose={() => setShowAudioModal(false)}
        isPlaying={audio.isPlaying}
        isLoading={audio.isLoading}
        currentSurah={audio.currentSurah}
        selectedSurahForAudio={selectedSurahForAudio}
        selectedReciterId={selectedReciterId}
        currentReciter={currentReciter}
        autoPlayNext={audio.autoPlayNext}
        repeatCount={audio.repeatCount}
        remainingRepeats={audio.remainingRepeats}
        isAyahRangeLooping={audio.isAyahRangeLooping}
        ayahRangeStart={ayahRangeStart}
        ayahRangeEnd={ayahRangeEnd}
        currentAyahNumber={audio.currentAyahNumber}
        rangeRepeatCount={rangeRepeatCount}
        repeatTab={repeatTab}
        isMultiSurahLoop={audio.isMultiSurahLoop}
        selectedSurahsToLoop={audio.selectedSurahsToLoop}
        onTogglePlay={handleTogglePlay}
        onPlaySurah={handlePlaySurah}
        onReciterChange={(newId) => {
          setSelectedReciterId(newId);
          saveSettings({ selectedReciterId: newId });
          const rName = getLocalizedReciterName(newId, lang);
          triggerHaptic('play');
          stopAccessibilitySpeech();
          const targetSurah = audio.currentSurah || selectedSurahForAudio;
          const sName = getLocalizedSurahName(targetSurah, lang);
          announceToScreenReader(`${t('play')} ${formatSurahLabel(targetSurah, lang)} - ${rName}`);
          audio.setAutoPlayNext(true);
          audio.loadAndPlay(
            targetSurah,
            newId,
            sName,
            rName
          );
        }}
        onOpenReciterModal={() => setShowReciterModal(true)}
        onOpenOfflineAudioModal={() => setShowOfflineAudioModal(true)}
        onToggleAutoPlayNext={audio.toggleAutoPlayNext}
        onStopAyahRangeLoop={audio.stopAyahRangeLoop}
        onStartAyahRangeLoop={handleStartAyahRangeLoop}
        setAyahRangeStart={setAyahRangeStart}
        setAyahRangeEnd={setAyahRangeEnd}
        setRangeRepeatCount={setRangeRepeatCount}
        setRepeatTab={setRepeatTab}
        setRepeatCount={audio.setRepeatCount}
        ayahRepeatMode={ayahRepeatMode}
        setAyahRepeatMode={setAyahRepeatMode}
        onOpenMultiSurahModal={() => setShowMultiSurahModal(true)}
        onToggleMultiSurahLoop={(enable) => audio.toggleMultiSurahLoop(enable)}
      />

      {/* Android & PWA Installation Modal */}
      <InstallAppModal
        isOpen={showInstallModal}
        onClose={() => setShowInstallModal(false)}
      />

      {/* Download Barcode Modal */}
      <DownloadBarcodeModal
        isOpen={showBarcodeModal}
        onClose={() => setShowBarcodeModal(false)}
      />

      {/* Global Audio Player Bar when audio is active */}
      {audio.currentSurah > 0 && (
        <AudioPlayerComponent
          isPlaying={audio.isPlaying}
          currentTime={audio.currentTime}
          duration={audio.duration}
          isLoading={audio.isLoading}
          surahName={audio.surahName}
          reciterName={audio.reciterName}
          currentSurah={audio.currentSurah || selectedSurahForAudio}
          currentReciterId={audio.currentReciter || selectedReciterId}
          playbackRate={audio.playbackRate}
          isRepeat={audio.isRepeat}
          repeatCount={audio.repeatCount}
          remainingRepeats={audio.remainingRepeats}
          segmentA={audio.segmentA}
          segmentB={audio.segmentB}
          isSegmentLooping={audio.isSegmentLooping}
          isAyahRangeLooping={audio.isAyahRangeLooping}
          ayahRangeStart={audio.ayahRangeStart}
          ayahRangeEnd={audio.ayahRangeEnd}
          currentAyahNumber={audio.currentAyahNumber}
          ayahRepeatMode={audio.ayahRepeatMode}
          ayahRemainingRepeats={audio.ayahRemainingRepeats}
          onStopAyahRangeLoop={audio.stopAyahRangeLoop}
          onTogglePlay={audio.togglePlayPause}
          onSeek={audio.seek}
          onSetSpeed={audio.setPlaybackRate}
          onToggleRepeat={audio.toggleRepeat}
          onSetRepeatCount={audio.setRepeatCount}
          onSetSegmentA={() => audio.setSegmentA()}
          onSetSegmentB={() => audio.setSegmentB()}
          onClearSegment={audio.clearSegment}
          onToggleSegmentLoop={audio.toggleSegmentLoop}
          onSkip={audio.skipTime}
          autoPlayNext={audio.autoPlayNext}
          onNextSurah={audio.playNextSurah}
          onPreviousSurah={audio.playPreviousSurah}
          onToggleAutoPlayNext={audio.toggleAutoPlayNext}
          onClose={audio.stop}
          onOpenReciterSelect={() => setShowReciterModal(true)}
          onOpenOfflineAudio={() => setShowOfflineAudioModal(true)}
        />
      )}

      {/* Reciter Modal for Extended List of Reciters */}
      {showReciterModal && (
        <ReciterModal
          isOpen={showReciterModal}
          selectedReciterId={selectedReciterId}
          onSelectReciter={handleSelectReciterFromModal}
          onClose={() => setShowReciterModal(false)}
          onOpenOfflineAudio={() => setShowOfflineAudioModal(true)}
        />
      )}

      {/* Offline Audio Recitations Download Modal */}
      {showOfflineAudioModal && (
        <OfflineAudioModal
          isOpen={showOfflineAudioModal}
          selectedReciterId={selectedReciterId}
          currentSurah={audio.currentSurah || selectedSurahForAudio || 1}
          onClose={() => setShowOfflineAudioModal(false)}
          onSelectReciter={(id) => {
            const locName = getLocalizedReciterName(id, lang);
            handleSelectReciterFromModal(id, locName);
          }}
        />
      )}

      {/* Floating Auto Voice Athkar Toast Notification */}
      {autoAthkar.currentToast && (
        <AthkarToast
          thikr={autoAthkar.currentToast}
          onDismiss={autoAthkar.dismissToast}
          onReplay={(t) => autoAthkar.triggerThikr(t)}
          isSpeaking={autoAthkar.isSpeaking}
        />
      )}

      {/* Automatic Update Toast Notification */}
      {updateToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-[#123B2A] text-[#F7EED8] border-2 border-[#C8A85B] px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs sm:text-sm font-black animate-fade-in"
          style={{ fontFamily: "'Tajawal', sans-serif" }}
        >
          <span className="text-lg text-[#FFD700]">✨</span>
          <span>{updateToast}</span>
        </div>
      )}

      {/* Automatic Athkar Settings Modal */}
      {showAthkarModal && (
        <AutoAthkarModal
          isOpen={showAthkarModal}
          onClose={() => setShowAthkarModal(false)}
          settings={autoAthkar.settings}
          onUpdateSettings={autoAthkar.updateSettings}
          onTestThikr={(t) => autoAthkar.triggerThikr(t)}
          isSpeaking={autoAthkar.isSpeaking}
        />
      )}

      {/* Offline Download Mushaf Modal */}
      <OfflineDownloadModal
        isOpen={showOfflineModal}
        onClose={() => setShowOfflineModal(false)}
      />

      {/* Multi-Surah Loop Modal */}
      <MultiSurahLoopModal
        isOpen={showMultiSurahModal}
        onClose={() => setShowMultiSurahModal(false)}
        selectedSurahs={audio.selectedSurahsToLoop}
        isMultiSurahLoop={audio.isMultiSurahLoop}
        currentPlayingSurah={audio.currentSurah || selectedSurahForAudio}
        onSave={(surahs, enabled) => {
          audio.setSelectedSurahsToLoop(surahs);
          audio.toggleMultiSurahLoop(enabled);
        }}
        onStartPlayback={(surahNum) => {
          setSelectedSurahForAudio(surahNum);
          audio.loadAndPlay(
            surahNum,
            selectedReciterId,
            getLocalizedSurahName(surahNum, lang),
            getLocalizedReciterName(selectedReciterId, lang)
          );
        }}
      />

      {/* Edit Reading Progress Modal (Linked to Mobile User) */}
      <EditReadingProgressModal
        isOpen={showEditProgressModal}
        onClose={() => setShowEditProgressModal(false)}
        currentPage={currentStoppedPage}
        pagesRead={actualPagesRead}
        onProgressUpdated={refreshProgress}
      />

      {/* Accessibility & Blind Assistance Modal */}
      <AccessibilityModal
        isOpen={showAccessibilityModal}
        onClose={() => setShowAccessibilityModal(false)}
      />

      {/* Prayer Times Modal */}
      <PrayerTimesModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerHook={prayerTimes}
      />

      {/* Comprehensive Read Quran Modal (All tabs, search & audio) */}
      <ReadQuranModal
        isOpen={showReadQuranModal}
        onClose={() => setShowReadQuranModal(false)}
        bookmarks={bookmarks}
        progress={progress}
        isPlayingAudio={audio.isPlaying}
        currentPlayingSurah={audio.currentSurah || selectedSurahForAudio}
        currentReciterName={getLocalizedReciterName(selectedReciterId, lang)}
        onPlaySurah={handlePlaySurah}
      />

      {/* Floating Blind Voice Assistant Button (FAB) for Instant One-Tap Voice Access */}
      <div className={`fixed ${audio.currentSurah > 0 ? 'bottom-20' : 'bottom-6'} left-4 z-40`}>
        <button
          type="button"
          onClick={() => {
            triggerHaptic('tap');
            setShowVoiceAssistantModal(true);
          }}
          className="relative group flex items-center gap-2 p-3 sm:px-4 sm:py-3 rounded-full bg-gradient-to-r from-[#C8A85B] to-[#997732] text-[#123B2A] font-bold shadow-2xl border-2 border-[#F7EED8] hover:scale-105 active:scale-95 transition-all cursor-pointer ring-4 ring-[#C8A85B]/30"
          aria-label="المساعد الصوتي لأنيس المحراب - انطق اسم السورة لتشغيلها بصوتك"
          title="المساعد الصوتي لأنيس المحراب - انطق اسم السورة لتشغيلها"
        >
          <span className="text-xl sm:text-2xl animate-bounce">🎙️</span>
          <span className="hidden sm:inline text-xs font-black tracking-wide text-[#123B2A] whitespace-nowrap">
            انطق اسم السورة
          </span>
          {/* Subtle pulsating glow ring */}
          <span className="absolute -inset-1 rounded-full bg-[#C8A85B]/30 animate-pulse -z-10 pointer-events-none" />
        </button>
      </div>

      {/* Blind Voice Assistant Modal (Speech Recognition & Hands-Free Player) */}
      <BlindVoiceAssistantModal
        isOpen={showVoiceAssistantModal}
        onClose={handleCloseVoiceModal}
        onExecuteCommand={handleVoiceCommandResult}
      />

      {/* Quran Live Radios Modal */}
      <QuranRadiosModal
        isOpen={showRadiosModal}
        onClose={() => setShowRadiosModal(false)}
      />

      {/* Floating Radio Mini Player when a station is active and playing */}
      {quranRadio.currentStation && quranRadio.isPlaying && (
        <div
          className={`fixed ${audio.currentSurah > 0 ? 'bottom-20' : 'bottom-4'} right-4 left-4 sm:left-auto sm:right-6 sm:w-96 z-40 p-3 rounded-2xl border-2 border-[#C8A85B] shadow-2xl backdrop-blur-md flex items-center justify-between gap-3 text-white transition-all`}
          style={{ backgroundColor: 'rgba(18, 59, 42, 0.95)' }}
          dir="rtl"
        >
          <div
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
            onClick={() => setShowRadiosModal(true)}
          >
            <span className="text-2xl shrink-0">{quranRadio.currentStation.flag}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping shrink-0" />
                <p className="text-xs font-bold text-[#FFD700] truncate">
                  {quranRadio.currentStation.name}
                </p>
              </div>
              <p className="text-[10px] text-white/70 truncate">
                بث مباشر • انقر لفتح قائمة الإذاعات
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => quranRadio.togglePlayPause()}
              className="p-2 rounded-xl bg-[#C8A85B] text-[#123B2A] font-bold text-xs hover:bg-[#d6b76c] transition active:scale-95 cursor-pointer shadow-sm"
              title={quranRadio.isPlaying ? 'إيقاف مؤقت' : 'تشغيل'}
            >
              {quranRadio.isPlaying ? '⏸' : '▶️'}
            </button>
            <button
              type="button"
              onClick={() => quranRadio.stopRadio()}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 transition active:scale-95 cursor-pointer text-xs"
              title="إغلاق الإذاعة"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Language Selection Modal */}
      <LanguageModal
        isOpen={showLanguageModal}
        onClose={() => setShowLanguageModal(false)}
      />

      {/* Five Pillars of Islam Modal */}
      <PillarsOfIslamModal
        isOpen={showPillarsModal}
        onClose={() => setShowPillarsModal(false)}
      />
    </div>
  );
}
