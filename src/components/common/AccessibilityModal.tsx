'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  AccessibilitySettings,
  getAccessibilitySettings,
  saveAccessibilitySettings,
  triggerHaptic,
  speakAccessibility,
  stopAccessibilitySpeech,
  announceToScreenReader,
} from '@/lib/accessibility';
import {
  isSpeechRecognitionSupported,
  startVoiceListening,
  stopVoiceListening,
  VoiceCommandResult,
} from '@/lib/voice-command-engine';
import {
  openNativeVoiceMatchSettings,
  checkNativeAudioPermission,
  requestNativeAudioPermission,
  openNativeAppSettings,
} from '@/lib/athkar-native-bridge';
import { setAutoVoiceAssistantOnLaunch, isAutoVoiceAssistantOnLaunch } from '@/lib/storage';
import { useTranslation } from '@/lib/i18n';

interface AccessibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecuteCommand?: (command: VoiceCommandResult) => void;
  autoStartVoice?: boolean;
}

export function AccessibilityModal({
  isOpen,
  onClose,
  onExecuteCommand,
  autoStartVoice = false,
}: AccessibilityModalProps) {
  const { t, isRtl, lang } = useTranslation();
  const [settings, setSettings] = useState<AccessibilitySettings>(getAccessibilitySettings);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const [voiceMatchStatus, setVoiceMatchStatus] = useState<'idle' | 'opened' | 'manual'>('idle');

  // Voice Assistant ("نطق السورة") states
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [feedback, setFeedback] = useState('');
  const [statusText, setStatusText] = useState('');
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

  const copy = {
    ar: {
      modalTitle: 'المكفوفين ونطق السورة',
      openAnnounce: 'تم فتح نافذة إعدادات المكفوفين ونطق السورة',
      openSpeak: 'نافذة إعدادات المكفوفين ونطق السورة',
      voiceHeaderBadge: 'المساعد الصوتي الذكي ونطق السورة',
      voiceSubTitle: 'انطق اسم السورة أو الشيخ أو التكرار أو الإذاعة فوراً',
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
      cmdDesc: 'تشغيل أي سورة وتكرارها بمجرد نطقها بصوتك',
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
      modalTitle: 'Blind Mode & Voice Surah',
      openAnnounce: 'Opened Blind Mode & Voice Surah settings window',
      openSpeak: 'Blind Mode and Voice Surah settings',
      voiceHeaderBadge: 'Smart Voice Assistant & Surah Speech',
      voiceSubTitle: 'Speak a Surah, Reciter, Repeat range, or Radio name',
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
      cmdDesc: 'Play or repeat any Surah just by speaking its name',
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
      modalTitle: 'نابینا افراد اور سورۃ بولنا',
      openAnnounce: 'نابینا افراد کی معاونت اور صوتی سورۃ کی ترتیبات کھل گئیں',
      openSpeak: 'نابینا افراد کی معاونت اور صوتی سورۃ کی ترتیبات',
      voiceHeaderBadge: 'اسمارٹ صوتی معاون اور سورۃ بولنا',
      voiceSubTitle: 'فوری سننے کے لیے سورۃ، قاری، تکرار یا ریڈیو کا نام بولیں',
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
      cmdDesc: 'صرف نام بول کر کوئی بھی سورۃ چلائیں یا دہرائیں',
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
      modalTitle: 'Görme Engelli ve Sesli Sure',
      openAnnounce: 'Görme Engelli Desteği ve Sesli Sure penceresi açıldı',
      openSpeak: 'Görme Engelli Desteği ve Sesli Sure ayarları',
      voiceHeaderBadge: 'Akıllı Sesli Asistan ve Sesli Sure',
      voiceSubTitle: 'Dinlemek için sure, hafız, tekrar veya radyo adı söyleyin',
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
      cmdDesc: 'Sadece sure adını söyleyerek tilaveti başlatın veya tekrarlayın',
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
    fr: {
      modalTitle: 'Mode non-voyant & Sourate vocale',
      openAnnounce: 'Fenêtre d’accessibilité et sourate vocale ouverte',
      openSpeak: 'Paramètres non-voyant et sourate vocale',
      voiceHeaderBadge: 'Assistant vocal intelligent & Sourate vocale',
      voiceSubTitle: 'Dites le nom d’une sourate, récitateur, répétition ou radio',
      blindOn: 'Mode non-voyant complet activé. L’assistant vocal s’ouvrira au lancement.',
      blindOff: 'Mode non-voyant désactivé.',
      voiceOn: 'Assistant vocal activé',
      voiceOff: 'Assistant vocal désactivé',
      hapticOn: 'Vibration haptique activée',
      blindTitle: 'Mode non-voyant complet',
      blindDesc: 'Activer l’assistant vocal intelligent et les vibrations à chaque action',
      blindAria: 'Activer/désactiver le mode non-voyant',
      voiceTitle: 'Lecteur d’écran vocal',
      voiceDesc: 'Annoncer les sourates, versets et actions à haute voix',
      cmdTitle: 'Reconnaissance des commandes vocales',
      cmdDesc: 'Lire ou répéter toute sourate simplement en la prononçant',
      cmdOn: 'Commandes vocales activées',
      cmdOff: 'Commandes vocales désactivées',
      hapticTitle: 'Retour haptique intelligent',
      hapticDesc: 'Légère vibration pour confirmer les appuis et bascules',
      hapticAria: 'Retour haptique intelligent',
      rateLabel: 'Vitesse de lecture vocale :',
      rates: [
        { label: 'Lent', rate: 0.85 },
        { label: 'Normal', rate: 1.0 },
        { label: 'Rapide', rate: 1.2 },
      ],
      rateSpeakPrefix: 'Vitesse vocale',
      testPhrase: 'Bienvenue dans Anis Al-Mihrab. La synthèse vocale est maintenant claire et prête.',
      testAria: 'Tester la voix maintenant',
      testingBtn: 'Lecture de la voix claire en cours...',
      testBtn: 'Tester la voix maintenant (Écouter)',
      voiceMatchTitle: 'Ouverture mains libres (Hey Google) :',
      voiceMatchDescPre: 'Lorsque votre téléphone est déverrouillé, dites :',
      voiceMatchCmd: 'Hey Google, ouvre Anis Al-Mihrab',
      voiceMatchDescPost: 'et l’application s’ouvrira ; puis dites la sourate souhaitée.',
      voiceMatchOpening: 'Ouverture des paramètres Voice Match sur votre téléphone...',
      voiceMatchBtn: 'Activer Voice Match en un clic sur mon téléphone',
      gesturesTitle: 'Gestes tactiles rapides :',
      doubleTapLabel: 'Double appui :',
      doubleTapDesc: 'Lire ou mettre en pause la récitation instantanément',
      swipeLabel: 'Glisser à gauche / droite :',
      swipeDesc: 'Passer rapidement à la sourate suivante ou précédente',
    },
  }[lang];

  const getListeningPrompt = useCallback(() => {
    if (lang === 'en') return 'Listening now... speak a Surah or Radio name';
    if (lang === 'tr') return 'Dinliyorum... Bir sure veya radyo adı söyleyin';
    if (lang === 'ur') return 'میں سن رہا ہوں... سورۃ یا ریڈیو کا نام بولیں';
    if (lang === 'fr') return 'À l’écoute... dites le nom d’une sourate ou radio';
    return 'أنا أستمع إليك الآن... تفضل بنطق اسم السورة أو الإذاعة';
  }, [lang]);

  const getOpeningPrompt = useCallback(() => {
    if (lang === 'en') return 'Opening voice input...';
    if (lang === 'tr') return 'Sesli konuşma penceresi açılıyor...';
    if (lang === 'ur') return 'بولنے کے لیے ونڈو کھل رہی ہے...';
    if (lang === 'fr') return 'Ouverture de la saisie vocale...';
    return 'جاري فتح نافذة التحدث...';
  }, [lang]);

  const getRecognizedPrompt = useCallback(() => {
    if (lang === 'en') return 'Your request was recognized successfully';
    if (lang === 'tr') return 'İsteğiniz başarıyla tanındı';
    if (lang === 'ur') return 'آپ کی درخواست کی کامیابی سے شناخت ہو گئی ہے';
    if (lang === 'fr') return 'Votre demande a été reconnue avec succès';
    return 'تم التعرف على طلبك بنجاح';
  }, [lang]);

  const startListeningSession = useCallback(
    (forceDialog = false) => {
      stopAccessibilitySpeech();
      setTranscript('');
      setFeedback('');
      setStatusText(forceDialog ? getOpeningPrompt() : getListeningPrompt());

      const started = startVoiceListening({
        forceDialog,
        onStart: () => {
          setIsListening(true);
          setPermissionGranted(true);
          setStatusText(getListeningPrompt());
          announceToScreenReader(getListeningPrompt(), true);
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

          setStatusText(getRecognizedPrompt());
          speakAccessibility(result.feedbackMessage, { force: true });
          announceToScreenReader(result.feedbackMessage, true);

          if (onExecuteCommandRef.current) {
            timeoutRef.current = setTimeout(() => {
              isActionExecutedRef.current = true;
              stopAccessibilitySpeech();
              onExecuteCommandRef.current?.(result);
              onCloseRef.current();
            }, 1200);
          }
        },
        onError: (errMsg) => {
          setIsListening(false);
          if (
            errMsg.includes('صلاحية الميكروفون') ||
            errMsg.includes('إذن الميكروفون') ||
            errMsg.includes('permission_denied') ||
            errMsg.includes('permission')
          ) {
            setPermissionGranted(false);
            const permMsg =
              lang === 'en'
                ? 'Please grant microphone permission to speak'
                : lang === 'tr'
                ? 'Konuşmak için lütfen mikrofon izni verin'
                : lang === 'ur'
                ? 'بات کرنے کے لیے مائیکروفون کی اجازت دیں'
                : lang === 'fr'
                ? 'Veuillez autoriser le microphone pour parler'
                : 'يرجى منح صلاحية الميكروفون للتحدث';
            setStatusText(permMsg);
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
        setStatusText(
          lang === 'en'
            ? 'Click microphone to speak'
            : lang === 'tr'
            ? 'Konuşmak için mikrofona tıklayın'
            : lang === 'ur'
            ? 'بولنے کے لیے مائیکروفون دبائیں'
            : lang === 'fr'
            ? 'Appuyez sur le micro pour parler'
            : 'انقر على الميكروفون للتحدث'
        );
      }
    },
    [lang, getListeningPrompt, getOpeningPrompt, getRecognizedPrompt]
  );

  const handleRequestPermission = useCallback(async () => {
    triggerHaptic('tap');
    const reqMsg =
      lang === 'en'
        ? 'Requesting microphone permission...'
        : lang === 'tr'
        ? 'Mikrofon izni isteniyor...'
        : lang === 'ur'
        ? 'مائیکروفون کی اجازت طلب کی جا رہی ہے...'
        : lang === 'fr'
        ? 'Demande d’autorisation du microphone...'
        : 'جاري طلب صلاحية الميكروفون...';
    speakAccessibility(reqMsg);
    const granted = await requestNativeAudioPermission();
    if (granted) {
      setPermissionGranted(true);
      triggerHaptic('success');
      const actMsg =
        lang === 'en'
          ? 'Microphone enabled, listening now...'
          : lang === 'tr'
          ? 'Mikrofon etkinleştirildi, dinliyorum...'
          : lang === 'ur'
          ? 'مائیکروفون فعال ہو گیا، سن رہا ہوں...'
          : lang === 'fr'
          ? 'Microphone activé, à l’écoute...'
          : 'تم تفعيل الميكروفون بنجاح، أستمع إليك الآن...';
      setStatusText(actMsg);
      speakAccessibility(actMsg, { force: true });
      startListeningSession(true);
    } else {
      setPermissionGranted(false);
      const denMsg =
        lang === 'en'
          ? 'Please enable microphone permission in device settings'
          : lang === 'tr'
          ? 'Lütfen cihaz ayarlarından mikrofon iznini etkinleştirin'
          : lang === 'ur'
          ? 'براہ کرم ڈیوائس سیٹنگز سے مائیکروفون فعال کریں'
          : lang === 'fr'
          ? 'Veuillez activer l’autorisation du microphone dans les paramètres'
          : 'يرجى تفعيل صلاحية الميكروفون من إعدادات الهاتف';
      setStatusText(denMsg);
      speakAccessibility(denMsg);
      await openNativeAppSettings();
    }
  }, [lang, startListeningSession]);

  useEffect(() => {
    let isCancelled = false;

    if (isOpen) {
      openTimeRef.current = Date.now();
      isActionExecutedRef.current = false;
      setSettings(getAccessibilitySettings());
      setAutoLaunch(isAutoVoiceAssistantOnLaunch());
      setSupported(isSpeechRecognitionSupported());
      setVoiceMatchStatus('idle');
      setTranscript('');
      setFeedback('');

      if (autoStartVoice) {
        const greetingSpeech =
          lang === 'en'
            ? 'Voice assistant: please speak a Surah or Quran Radio name'
            : lang === 'tr'
            ? 'Sesli asistan: lütfen bir sure veya Kuran radyosu adı söyleyin'
            : lang === 'ur'
            ? 'صوتی معاون: برائے مہربانی سورۃ یا قرآن ریڈیو کا نام بولیں'
            : lang === 'fr'
            ? 'Assistant vocal : veuillez dire le nom d’une sourate ou d’une radio'
            : 'المساعد الصوتي، تفضل بنطق اسم السورة أو إذاعة القرآن الكريم';
        announceToScreenReader(copy.openAnnounce, true);
        speakAccessibility(greetingSpeech, { force: true });
        setStatusText(getListeningPrompt());

        checkNativeAudioPermission().then((granted) => {
          if (isCancelled) return;
          setPermissionGranted(granted);
          if (!granted) {
            const permReq =
              lang === 'en'
                ? 'Please click grant permission to enable microphone'
                : lang === 'tr'
                ? 'Mikrofonu açmak için lütfen izin ver düğmesine tıklayın'
                : lang === 'ur'
                ? 'مائیکروفون چلانے کے لیے براہ کرم اجازت دینے والے بٹن پر کلک کریں'
                : lang === 'fr'
                ? 'Veuillez appuyer sur Autoriser pour activer le microphone'
                : 'يرجى النقر على زر منح الصلاحية لتشغيل الميكروفون';
            setStatusText(permReq);
            speakAccessibility(permReq, { force: true });
          }
        });

        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          if (!isCancelled) {
            startListeningSession(true);
          }
        }, 1800);
      } else {
        announceToScreenReader(copy.openAnnounce, true);
        speakAccessibility(copy.openSpeak);
        setStatusText(
          lang === 'en'
            ? 'Tap the microphone to speak a Surah or command'
            : lang === 'tr'
            ? 'Sure veya komut söylemek için mikrofona dokunun'
            : lang === 'ur'
            ? 'سورۃ یا کمانڈ بولنے کے لیے مائیکروفون دبائیں'
            : 'اضغط على الميكروفون لنطق اسم السورة أو أمر التكرار'
        );
        checkNativeAudioPermission().then((granted) => {
          if (!isCancelled) setPermissionGranted(granted);
        });
      }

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
  }, [isOpen, autoStartVoice, lang, copy.openAnnounce, copy.openSpeak, getListeningPrompt, startListeningSession]);

  if (!isOpen) return null;

  const handleCloseClean = () => {
    stopVoiceListening();
    stopAccessibilitySpeech();
    triggerHaptic('tap');
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && Date.now() - openTimeRef.current > 400) {
      handleCloseClean();
    }
  };

  const handleManualMicClick = () => {
    if (permissionGranted === false) {
      handleRequestPermission();
      return;
    }
    if (isListening) {
      stopVoiceListening();
      setIsListening(false);
      triggerHaptic('tap');
      return;
    }
    stopAccessibilitySpeech();
    triggerHaptic('tap');
    startListeningSession(true);
  };

  const sampleCommands =
    lang === 'en'
      ? ['Surah Al-Kahf', 'Egypt Quran Radio', 'Saudi Quran Radio', 'Surah Yasin by Alafasy', 'Quran Radios', 'Where did I stop']
      : lang === 'tr'
      ? ['Kehf Suresi', 'Mısır Kuran Radyosu', 'Suudi Kuran Radyosu', 'Alafasy Yasin Suresi', 'Kuran Radyoları', 'Nerede kaldım']
      : lang === 'ur'
      ? ['سورۃ الکہف', 'مصر قرآن ریڈیو', 'سعودی قرآن ریڈیو', 'سورۃ یس قاری عفاسی', 'قرآن ریڈیو', 'میں کہاں رکا تھا']
      : lang === 'fr'
      ? ['Sourate Al-Kahf', 'Radio Coran Égypte', 'Radio Coran Arabie', 'Sourate Ya-Sin par Alafasy', 'Radios du Coran', 'Où me suis-je arrêté']
      : ['سورة الكهف', 'إذاعة القرآن الكريم مصر', 'إذاعة السعودية', 'سورة يس بصوت العفاسي', 'إذاعات القرآن الكريم', 'أين توقفت'];

  const handleSampleClick = (cmd: string) => {
    stopVoiceListening();
    triggerHaptic('tap');
    const reqPrompt =
      lang === 'en'
        ? `Requesting: ${cmd}`
        : lang === 'tr'
        ? `İsteniyor: ${cmd}`
        : lang === 'ur'
        ? `درخواست کی جا رہی ہے: ${cmd}`
        : lang === 'fr'
        ? `Demande : ${cmd}`
        : `جاري طلب: ${cmd}`;
    speakAccessibility(reqPrompt, { force: true });
    import('@/lib/voice-command-engine').then(({ parseVoiceCommand }) => {
      const res = parseVoiceCommand(cmd, lang);
      setTranscript(cmd);
      setFeedback(res.feedbackMessage);
      speakAccessibility(res.feedbackMessage, { force: true });
      if (onExecuteCommandRef.current) {
        timeoutRef.current = setTimeout(() => {
          isActionExecutedRef.current = true;
          onExecuteCommandRef.current?.(res);
          onCloseRef.current();
        }, 900);
      }
    });
  };

  const handleToggleBlindMode = () => {
    const newVal = !settings.blindMode;
    const updated = saveAccessibilitySettings({
      blindMode: newVal,
      voiceGuidance: newVal ? true : settings.voiceGuidance,
      hapticFeedback: true,
    });
    setAutoVoiceAssistantOnLaunch(newVal);
    setAutoLaunch(newVal);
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
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-1 sm:p-2 md:p-4 overflow-y-auto animate-in fade-in"
      onClick={handleBackdropClick}
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      <div
        className="relative bg-gradient-to-b from-[#123B2A] to-[#0A2318] border-2 border-[#C8A85B] rounded-2xl sm:rounded-3xl w-full max-w-2xl h-[95vh] sm:h-[94vh] max-h-[96vh] my-auto p-4 sm:p-5 text-white shadow-2xl flex flex-col gap-4 overflow-y-auto flash-modal-window"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#C8A85B]/30 pb-3 flash-modal-header shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-2xl" aria-hidden="true">🦯🎙️</span>
            <h2 id="accessibility-title" className="text-lg font-bold text-[#F7EED8]">
              {copy.modalTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseClean}
            aria-label={t('close', 'إغلاق')}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* SECTION 1: Voice Surah & Smart Voice Assistant (من نافذة نطق السورة كاملة) */}
        <div className="bg-[#0D281C]/90 p-4 rounded-2xl border border-[#C8A85B]/55 flex flex-col items-center gap-4 shadow-lg">
          <div className="text-center w-full">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C8A85B]/20 border border-[#C8A85B]/40 text-[#F7EED8] text-xs font-semibold mb-1.5">
              <span>🎙️</span>
              <span>{copy.voiceHeaderBadge}</span>
            </div>
            <p className="text-sm font-bold text-[#F7EED8]">{copy.voiceSubTitle}</p>
          </div>

          {/* Big Central Mic Button */}
          <div className="relative my-1">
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
              className={`relative w-24 h-24 sm:w-28 sm:h-28 rounded-full flex flex-col items-center justify-center shadow-2xl transition-all cursor-pointer transform active:scale-95 ${
                isListening
                  ? 'bg-gradient-to-br from-[#C8A85B] to-[#997732] ring-4 ring-[#C8A85B]/60 scale-105'
                  : 'bg-gradient-to-br from-[#0B5B43] to-[#123B2A] border-2 border-[#C8A85B]/60 hover:border-[#C8A85B]'
              }`}
            >
              <span className="text-3xl sm:text-4xl mb-1">{isListening ? '🎙️' : '🎤'}</span>
              <span className="text-[11px] font-bold text-white tracking-wide">
                {isListening ? t('voice_listening_now', 'أستمع إليك...') : t('voice_speaking_now', 'تحدث الآن')}
              </span>
            </button>
          </div>

          {/* Status & Transcript Box */}
          <div className="w-full bg-black/30 border border-[#C8A85B]/30 rounded-2xl p-3.5 text-center space-y-1.5">
            <p className="text-xs font-bold text-[#C8A85B]">{statusText}</p>
            {transcript && (
              <p className="text-sm font-semibold text-white bg-white/10 py-1.5 px-3 rounded-xl inline-block max-w-full break-words">
                &ldquo;{transcript}&rdquo;
              </p>
            )}
            {feedback && (
              <p className="text-xs text-emerald-300 leading-relaxed pt-0.5">{feedback}</p>
            )}
            {!supported && (
              <p className="text-xs text-red-300 pt-1">
                {t('voice_not_supported', 'عذراً، متصفحك لا يدعم ميزة التحدث الصوتي المباشر، يمكنك اختيار السورة أو الإذاعة بالضغط على الأمثلة أدناه.')}
              </p>
            )}
          </div>

          {/* Permission Action Banner if not granted */}
          {permissionGranted === false && (
            <div className="w-full bg-[#2A1515] border-2 border-red-400/50 rounded-2xl p-3.5 flex flex-col items-center gap-2 text-center shadow-lg">
              <span className="text-sm font-bold text-red-200 flex items-center gap-1.5">
                <span>🎙️</span>
                <span>{t('voice_permission_required', 'يلزم تفعيل إذن الميكروفون')}</span>
              </span>
              <p className="text-[11px] text-white/80 leading-relaxed">
                {t('voice_permission_desc', 'لتتمكن من نطق اسم أي سورة أو إذاعة والاستماع إليها فوراً، يرجى السماح بصلاحية الميكروفون.')}
              </p>
              <div className="flex w-full gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRequestPermission}
                  className="flex-1 py-2 px-3 rounded-xl bg-gradient-to-r from-[#C8A85B] via-[#dfc278] to-[#C8A85B] text-[#123B2A] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition cursor-pointer hover:brightness-105"
                >
                  <span>🎙️</span>
                  <span>{t('voice_grant_perm_now', 'منح الصلاحية الآن')}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    triggerHaptic('tap');
                    await openNativeAppSettings();
                  }}
                  className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold cursor-pointer transition"
                >
                  ⚙️ {t('settings', 'الإعدادات')}
                </button>
              </div>
            </div>
          )}

          {/* Quick Sample Voice Pills */}
          <div className="w-full">
            <p className="text-[11px] text-[#F7EED8]/80 mb-2 font-semibold">
              {t('voice_quick_samples', 'أو اختر سورة أو إذاعة بنقرة سريعة:')}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {sampleCommands.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => handleSampleClick(cmd)}
                  className="py-2 px-2.5 rounded-xl bg-white/10 hover:bg-[#C8A85B]/20 border border-white/10 hover:border-[#C8A85B]/50 text-xs text-white text-center transition cursor-pointer font-medium"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>

          <p className="w-full text-[11px] text-white/80 bg-black/20 px-3 py-2 rounded-xl border border-white/10 leading-relaxed">
            {t('voice_guidance_footer', '💡 يمكنك نطق: «سورة الكهف بصوت العفاسي» أو «كرر من آية 1 إلى 5 ثلاث مرات» أو «افتح إذاعة القرآن الكريم مصر»')}
          </p>
        </div>

        {/* SECTION 2: Master Toggle: Blind Mode & Auto-Launch */}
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

        {/* Auto Launch Voice Assistant on Startup */}
        <div className="bg-black/25 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-2 text-xs text-white">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg">⚡</span>
            <span className="font-bold truncate">
              {t('voice_auto_launch_label', 'فتح المساعد الصوتي دائماً عند تشغيل التطبيق:')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !autoLaunch;
              setAutoLaunch(next);
              setAutoVoiceAssistantOnLaunch(next);
              triggerHaptic('tap');
              const autoLaunchMsg = next
                ? lang === 'en'
                  ? 'Voice assistant on launch enabled'
                  : lang === 'tr'
                  ? 'Açılışta sesli asistan etkinleştirildi'
                  : lang === 'ur'
                  ? 'ایپ کھلنے پر صوتی معاون کا آغاز فعال ہو گیا ہے'
                  : lang === 'fr'
                  ? 'Assistant vocal activé au démarrage'
                  : 'تم تفعيل فتح المساعد الصوتي تلقائياً عند تشغيل التطبيق'
                : lang === 'en'
                ? 'Auto launch disabled'
                : lang === 'tr'
                ? 'Otomatik başlatma devre dışı'
                : lang === 'ur'
                ? 'خودکار آغاز غیر فعال ہو گیا ہے'
                : lang === 'fr'
                ? 'Ouverture automatique désactivée'
                : 'تم إيقاف الفتح التلقائي';
              speakAccessibility(autoLaunchMsg, { force: true });
            }}
            role="switch"
            aria-checked={autoLaunch}
            aria-label={t('voice_auto_launch_label', 'الفتح التلقائي للمساعد الصوتي')}
            className={`w-12 h-6 rounded-full transition-colors p-0.5 cursor-pointer flex items-center shrink-0 ${
              autoLaunch ? 'bg-[#C8A85B] justify-end' : 'bg-white/20 justify-start'
            }`}
          >
            <div className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </button>
        </div>

        {/* SECTION 3: Individual Accessibility Switches */}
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

        {/* SECTION 4: Voice Match / Assistant Guide & 1-Click Setup */}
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
              stopVoiceListening();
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
                    : lang === 'fr'
                    ? 'Paramètres de l’Assistant et saisie vocale ouverts. Sélectionnez Assistant Google → Hey Google et Voice Match pour l’activer.'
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
                    : lang === 'fr'
                    ? 'Ouvrez l’application Google → Paramètres → Assistant Google → Hey Google et Voice Match pour l’activer.'
                    : 'افتح تطبيق Google في هاتفك ← الإعدادات ← مساعد Google ← Hey Google و Voice Match لتفعيل بصمة الصوت.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* SECTION 5: Gesture Guide for the Blind */}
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
            stopVoiceListening();
            stopAccessibilitySpeech();
            triggerHaptic('success');
            onClose();
          }}
          className="w-full py-2.5 rounded-xl font-bold text-xs bg-[#C8A85B] text-[#123B2A] hover:bg-[#dfc278] transition cursor-pointer shadow-md text-center shrink-0"
        >
          {t('save', 'تم وحفظ الإعدادات')}
        </button>
      </div>
    </div>
  );
}
