// Smart Quranic Recitation Verifier and Arabic Phonetic & Tajweed Alignment Engine
// High-precision Arabic speech verification with Uthmani script normalization,
// Tajweed phonetic rules (Idgham, Madd, Kasrah/Dammah endings, Hamzat Wasl, Muqatta'at),
// and Needleman-Wunsch dynamic sequence alignment.

export interface QuranWord {
  index: number;
  original: string;
  clean: string;
  status: 'pending' | 'current' | 'correct' | 'incorrect';
  spokenText?: string;
  hint?: string;
}

export interface VerificationResult {
  words: QuranWord[];
  currentWordIndex: number;
  correctCount: number;
  totalWords: number;
  accuracyPercentage: number;
  isComplete: boolean;
  hasErrors: boolean;
  lastError: {
    expectedWord: string;
    spokenWord: string;
    wordIndex: number;
    tip?: string;
  } | null;
  fullTranscript: string;
}

// Common Uthmani normalized keys (AFTER \u0670 -> 'ا' and 'ة' -> 'ه') to standard spoken/ASR Arabic
const UTHMANI_MAPPINGS: Record<string, string> = {
  // Al-Rahman & common dagger-alif words where standard Arabic omits Alif
  'الرحمان': 'الرحمن',
  'رحمان': 'رحمن',
  'هاذا': 'هذا',
  'هاذه': 'هذه',
  'ذالك': 'ذلك',
  'كذالك': 'كذلك',
  'لذالك': 'لذلك',
  'لاكن': 'لكن',
  'لاكنه': 'لكنه',
  'الاه': 'اله',
  'الاهكم': 'الهكم',
  'الاهنا': 'الهنا',
  'الاهي': 'الهي',
  'اولايك': 'اولئك',
  'اوليك': 'اولئك',
  'هاولاء': 'هؤلاء',
  'هاولا': 'هؤلاء',
  'هولاء': 'هؤلاء',
  // Waw-written-as-Alif words in Uthmani (after \u0670 -> ا and ة -> ه)
  'الصلواه': 'الصلاه',
  'صلواه': 'صلاه',
  'بالصلواه': 'بالصلاه',
  'والصلواه': 'والصلاه',
  'الصلوه': 'الصلاه',
  'صلوه': 'صلاه',
  'الزكواه': 'الزكاه',
  'زكواه': 'زكاه',
  'بالزكواه': 'بالزكاه',
  'والزكواه': 'والزكاه',
  'الزكوه': 'الزكاه',
  'الحيواه': 'الحياه',
  'حيواه': 'حياه',
  'بالحيواه': 'بالحياه',
  'والحيواه': 'والحياه',
  'الحيوه': 'الحياه',
  'الربوا': 'الربا',
  'ربوا': 'ربا',
  'مشكواه': 'مشكاه',
  'مشكوه': 'مشكاه',
  'كمشكواه': 'كمشكاه',
  'بالغدواه': 'بالغداه',
  'الغدوه': 'الغداه',
  'منواه': 'مناه',
  'منوه': 'مناه',
  'نجواه': 'نجاه',
  'نجوه': 'نجاه',
  // Prophets & proper nouns in Uthmani
  'ابراهم': 'ابراهيم',
  'ابرهيم': 'ابراهيم',
  'اسمعيل': 'اسماعيل',
  'اسحق': 'اسحاق',
  'اسحاق': 'اسحاق',
  'هرون': 'هارون',
  'سليمن': 'سليمان',
  'داوود': 'داود',
  'يحيي': 'يحيى',
  'عيسي': 'عيسى',
  'موسي': 'موسى',
  // Plurals & Uthmani spellings
  'السموات': 'السماوات',
  'سموات': 'سماوات',
  'السموت': 'السماوات',
  'ءامنوا': 'امنوا',
  'ايت': 'ايات',
  'ميايه': 'مائه',
  'مايه': 'مائه',
  'ميه': 'مائه',
};

// Reverse mapping for Muqatta'at (الحروف المقطعة) spoken expansions from Arabic ASR
const MUQATTAAT_PHRASES: { pattern: RegExp; replacement: string }[] = [
  { pattern: /كاف\s+ها\s+يا\s+عين\s+صاد/g, replacement: 'كهيعص' },
  { pattern: /طا\s+سين\s+ميم/g, replacement: 'طسم' },
  { pattern: /الف\s+لام\s+ميم\s+صاد/g, replacement: 'المص' },
  { pattern: /الف\s+لام\s+ميم\s+را/g, replacement: 'المر' },
  { pattern: /الف\s+لام\s+ميم/g, replacement: 'الم' },
  { pattern: /الف\s+لام\s+را/g, replacement: 'الر' },
  { pattern: /الفلام\s+ميم/g, replacement: 'الم' },
  { pattern: /عين\s+سين\s+قاف/g, replacement: 'عسق' },
  { pattern: /طا\s+ها/g, replacement: 'طه' },
  { pattern: /طا\s+سين/g, replacement: 'طس' },
  { pattern: /يا\s+سين/g, replacement: 'يس' },
  { pattern: /ياسين/g, replacement: 'يس' },
  { pattern: /حا\s+ميم/g, replacement: 'حم' },
  { pattern: /حاميم/g, replacement: 'حم' },
  { pattern: /^صاد$|\sصاد(?=\s|$)/g, replacement: ' ص' },
  { pattern: /^قاف$|\sقاف(?=\s|$)/g, replacement: ' ق' },
  { pattern: /^نون$|\sنون(?=\s|$)/g, replacement: ' ن' },
];

/**
 * Normalizes Arabic text for fair, phonetic & Tajweed-compatible comparison:
 * - Converts dagger alif (\u0670), small waw (\u06E5), small yaa (\u06E6/\u06E7), small noon (\u06E8)
 * - Strips all Quranic waqf marks and special Uthmani symbols
 * - Strips all Arabic harakat / diacritics
 * - Normalizes Alif variants (أ, إ, آ, ٱ -> ا) and Uthmani leading ءا -> ا
 * - Normalizes Yaa / Alif Maqsura (ى -> ي) and Taa Marbuta (ة -> ه)
 */
export function normalizeArabicForComparison(text: string): string {
  if (!text) return '';

  let normalized = text
    // Replace dagger alif with standard Alif before stripping diacritics
    .replace(/\u0670/g, 'ا')
    // Replace small waw, small yaa, small high yaa, small high noon
    .replace(/\u06E5/g, 'و')
    .replace(/[\u06E6\u06E7]/g, 'ي')
    .replace(/\u06E8/g, 'ن')
    // Remove Quranic waqf and annotation marks (\u06D6 - \u06ED and others)
    .replace(/[\u06D6-\u06ED\u0610-\u061A\u0600-\u0605\uFD3E\uFD3F]/g, '')
    // Remove all Arabic tashkeel / diacritics / Maddah / Subscript Alef / Inverted Damma
    .replace(/[\u064B-\u065F]/g, '')
    // Normalize Alif Wasla and variants to bare Alif
    .replace(/[أإآٱ]/g, 'ا')
    // Normalize Uthmani standalone Hamza before Alif (e.g. ءامنوا -> امنوا, ءايات -> ايات)
    .replace(/ءا/g, 'ا')
    // Normalize Alif Maqsura to Yaa
    .replace(/ى/g, 'ي')
    // Normalize Taa Marbuta to Haa for speech recognition equivalence
    .replace(/ة/g, 'ه')
    // Normalize Hamza on Waw / Yaa
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    // Remove Tatweel (Kashida)
    .replace(/ـ/g, '')
    // Remove punctuation, brackets, ayah end symbols
    .replace(/[.,/#!$%^&*;:{}=\-_`~()؟،«»""''?!]/g, ' ')
    .replace(/[\u0660-\u0669\d﴿﴾\[\]]/g, '')
    // Normalize whitespace
    .replace(/\s+/g, ' ')
    .trim();

  // Normalize spoken Muqatta'at letter sequences if present
  for (const rule of MUQATTAAT_PHRASES) {
    normalized = normalized.replace(rule.pattern, rule.replacement).replace(/\s+/g, ' ').trim();
  }

  // Apply Uthmani mapping for known normalized words
  const words = normalized.split(/\s+/).filter(Boolean).map((w) => UTHMANI_MAPPINGS[w] || w);
  return words.join(' ');
}

/**
 * Splits Quranic Uthmani text into words with both original and normalized representation.
 */
export function splitQuranWords(textUthmani: string): QuranWord[] {
  if (!textUthmani) return [];

  // Remove trailing ayah end numbers / waqf-only markers
  const cleanedText = textUthmani
    .replace(/[\u0660-\u0669\d\(\)\[\]﴿﴾]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const rawWords = cleanedText.split(/\s+/).filter((w) => {
    const clean = normalizeArabicForComparison(w);
    return w.length > 0 && clean.length > 0;
  });

  return rawWords.map((original, index) => {
    const clean = normalizeArabicForComparison(original);
    return {
      index,
      original,
      clean,
      status: index === 0 ? 'current' : 'pending',
    };
  });
}

function levenshteinDistance(a: string, b: string): number {
  const s1 = a.length < b.length ? a : b;
  const s2 = a.length < b.length ? b : a;
  const costs: number[] = [];
  for (let i = 0; i <= s1.length; i++) {
    costs[i] = i;
  }
  for (let i = 1; i <= s2.length; i++) {
    costs[0] = i;
    let nw = i - 1;
    for (let j = 1; j <= s1.length; j++) {
      const cj = Math.min(
        1 + Math.min(costs[j], costs[j - 1]),
        s2.charAt(i - 1) === s1.charAt(j - 1) ? nw : nw + 1
      );
      nw = costs[j];
      costs[j] = cj;
    }
  }
  return costs[s1.length];
}

function rawEditSimilarity(a: string, b: string): number {
  const longerLength = Math.max(a.length, b.length);
  if (longerLength === 0) return 1.0;
  return (longerLength - levenshteinDistance(a, b)) / longerLength;
}

// Collapse doubled long vowels introduced by Tajweed Madd elongation in ASR (e.g. الضاليين -> الضالين)
function collapseLongVowels(s: string): string {
  return s.replace(/([اوي])\1+/g, '$1');
}

// Strip trailing silent Uthmani Alif after plural Waw (e.g. قالوا vs قالو, اولوا vs اولو)
function stripPluralWawAlif(s: string): string {
  return s.length > 3 && s.endsWith('وا') ? s.slice(0, -1) : s;
}

function stripAlPrefix(s: string): string {
  return s.startsWith('ال') && s.length > 3 ? s.substring(2) : s;
}

/**
 * Phonetically & Tajweed-aware similarity between an expected Quran word and a spoken Arabic word.
 * Accepts optional original Uthmani form of the expected word to honor harakat (kasrah/dammah/tanween)
 * and catch Lahn Jali mistakes (like ون vs ين or core root substitution).
 */
export function wordSimilarity(word1: string, word2: string, expectedOriginal?: string): number {
  if (!word1 || !word2) return 0.0;
  if (word1 === word2) return 1.0;

  // Guard against grammatical plural suffix error (المؤمنون vs المؤمنين / العالمون vs العالمين)
  if (
    word1.length >= 5 &&
    word2.length >= 5 &&
    ((word1.endsWith('ون') && word2.endsWith('ين')) || (word1.endsWith('ين') && word2.endsWith('ون'))) &&
    word1.slice(0, -2) === word2.slice(0, -2)
  ) {
    return 0.45;
  }

  // 0. Tajweed Kasrah / Dammah / Tanween final-vowel ASR spellings (e.g. رَبِّ -> ربي, بِهِ -> بهي, لَهُ -> لهو)
  if (expectedOriginal) {
    const endsWithKasrah = /[\u0650\u064D]\u0651?|\u0651[\u0650\u064D]$/.test(expectedOriginal.slice(-3));
    const endsWithDammah = /[\u064F\u064C]\u0651?|\u0651[\u064F\u064C]$/.test(expectedOriginal.slice(-3));
    const hasTanween = /[\u064B\u064C\u064D]/.test(expectedOriginal);

    if (endsWithKasrah && (word2 === `${word1}ي` || word1 === `${word2}ي`)) {
      return 0.96;
    }
    if (endsWithDammah && (word2 === `${word1}و` || word1 === `${word2}و`)) {
      return 0.96;
    }
    if (hasTanween) {
      const stripTanweenAsr = (s: string) => (s.length > 2 && (s.endsWith('ن') || s.endsWith('ا')) ? s.slice(0, -1) : s);
      if (stripTanweenAsr(word1) === stripTanweenAsr(word2)) {
        return 0.93;
      }
    }
  } else {
    // Even without original diacritics, 2-letter word + trailing ي/و matches kasrah/dammah ASR spellout (رب <-> ربي)
    if (word1.length === 2 && word2 === `${word1}ي`) {
      return 0.95;
    }
  }

  // 1. Plural Waw+Alif silent-Alif equivalence (قالوا <-> قالو)
  if (stripPluralWawAlif(word1) === stripPluralWawAlif(word2)) {
    return 0.96;
  }

  // 2. Tajweed Madd elongation vowel collapse (الضاليين <-> الضالين)
  const col1 = collapseLongVowels(word1);
  const col2 = collapseLongVowels(word2);
  if (col1 === col2) {
    return 0.94;
  }

  // 3. Definite article handling (ال التعريف)
  const w1NoAl = stripAlPrefix(word1);
  const w2NoAl = stripAlPrefix(word2);
  if (w1NoAl === w2NoAl) {
    return 0.93;
  }

  // 4. Conjunction prefixes (و / ف / ب / ل): e.g. "وبالحق" vs "بالحق" when Hamzat Wasl blends
  const stripConj = (w: string) =>
    w.length > 3 && (w.startsWith('و') || w.startsWith('ف') || w.startsWith('ب') || w.startsWith('ل'))
      ? w.substring(1)
      : w;
  if (stripConj(word1) === stripConj(word2)) {
    return 0.88;
  }

  // 5. Mild ASR sibilant/interdental tolerance ONLY (ذ<->ز, ث<->س) without masking ص/س or ط/ت Lahn Jali
  const mildPhonetize = (s: string) => s.replace(/[ذز]/g, 'ز').replace(/[ثس]/g, 'س');
  if (word1.length >= 3 && mildPhonetize(word1) === mildPhonetize(word2)) {
    return 0.86;
  }

  // 6. Core Levenshtein similarity (compare cores without shared 'ال' so 'الرحمن' vs 'الرحيم' isn't inflated!)
  let rawSim: number;
  if (word1.startsWith('ال') && word2.startsWith('ال') && w1NoAl.length >= 2 && w2NoAl.length >= 2) {
    rawSim = rawEditSimilarity(w1NoAl, w2NoAl);
  } else {
    rawSim = rawEditSimilarity(col1, col2);
  }

  // Small prefix/suffix boost only when core already exceeds 0.55 and words are >= 3 chars
  if (
    rawSim > 0.55 &&
    Math.min(word1.length, word2.length) >= 3 &&
    (word1.startsWith(word2) || word2.startsWith(word1) || word1.endsWith(word2) || word2.endsWith(word1))
  ) {
    return Math.min(0.95, rawSim + 0.10);
  }

  return rawSim;
}

function getWordThreshold(cleanWord: string): number {
  const coreLen = stripAlPrefix(cleanWord).length;
  if (cleanWord.length <= 2) return 0.78;
  if (coreLen <= 4) return 0.72;
  return 0.70;
}

// Checks Tajweed 2-word -> 1-spoken merge (including التقاء الساكنين e.g. ولا + الضالين -> ولضالين, في + السماء -> فسماء)
// Requires BOTH words to meaningfully contribute so a single word like "العالمين" can never swallow a skipped "رب".
function compoundTwoToOneSimilarity(w1: string, w2: string, spoken: string): number {
  const direct = wordSimilarity(w1 + w2, spoken);
  // Drop trailing Madd letter on w1 before Al- (التقاء الساكنين: ولا + الضالين -> ولضالين / والضالين)
  const w1Short = w1.length >= 2 && /[اوي]$/.test(w1) ? w1.slice(0, -1) : w1;
  const w2Short = stripAlPrefix(w2);
  const elided1 = wordSimilarity(w1Short + w2, spoken);
  const elided2 = wordSimilarity(w1Short + w2Short, spoken);
  const elided3 = wordSimilarity(w1 + w2Short, spoken);
  const bestCombined = Math.max(direct, elided1, elided2, elided3);

  // Spoken must start with the opening character of w1 (e.g. 'و' for 'ولا', 'ح'/'ا' for 'الحمد')
  if (spoken[0] !== w1[0]) {
    return 0;
  }

  // Combined score must strictly beat matching w1 or w2 individually
  const singleBest = Math.max(wordSimilarity(w1, spoken), wordSimilarity(w2, spoken));
  if (bestCombined <= singleBest + 0.08) {
    return 0;
  }

  return bestCombined >= 0.82 ? bestCombined : 0;
}

function generateCorrectionTip(expected: QuranWord, spokenWord?: string): string {
  if (!spokenWord) {
    return `تم تجاوز كلمة «${expected.original}» — اقرأها لإكمال الآية بشكل صحيح`;
  }
  const cleanExp = expected.clean;
  if (cleanExp.length >= 5 && spokenWord.length >= 5 && cleanExp.slice(0, -2) === spokenWord.slice(0, -2)) {
    if ((cleanExp.endsWith('ون') && spokenWord.endsWith('ين')) || (cleanExp.endsWith('ين') && spokenWord.endsWith('ون'))) {
      return `انتبه لحرف المد والإعراب في نهاية «${expected.original}» (الواو والنون / الياء والنون)`;
    }
  }
  if (cleanExp.startsWith('ال') && !spokenWord.startsWith('ال')) {
    return `انتبه لهمزة الوصل واللام في «${expected.original}»`;
  }
  if (cleanExp.length > spokenWord.length + 1) {
    return `تأكد من نطق جميع حروف «${expected.original}» والمد الطبيعي دون اختصار`;
  }
  return `نُطقت «${spokenWord}» — الصحيح «${expected.original}»، انتبه لمخارج الحروف والتشكيل`;
}

type AlignmentOp =
  | { type: 'match'; vStart: number; vCount: number; sStart: number; sCount: number; spoken: string }
  | { type: 'sub'; vIndex: number; sIndex: number; spoken: string }
  | { type: 'skip_verse'; vIndex: number }
  | { type: 'skip_spoken'; sIndex: number };

/**
 * Compare spoken transcript against the Quranic verse words using optimal DP alignment
 * with compound word resolution, Tajweed phonetic rules, and exact error localization.
 */
export function verifyRecitation(
  verseWords: QuranWord[],
  spokenTranscript: string
): VerificationResult {
  const normalizedSpoken = normalizeArabicForComparison(spokenTranscript);
  const spokenWords = normalizedSpoken.split(/\s+/).filter((w) => w.length > 0);

  const updatedWords: QuranWord[] = verseWords.map((w) => ({
    ...w,
    status: 'pending',
    spokenText: undefined,
    hint: undefined,
  }));

  const N = updatedWords.length;
  const M = spokenWords.length;

  if (N === 0 || M === 0) {
    if (N > 0) updatedWords[0].status = 'current';
    return {
      words: updatedWords,
      currentWordIndex: 0,
      correctCount: 0,
      totalWords: N,
      accuracyPercentage: 0,
      isComplete: false,
      hasErrors: false,
      lastError: null,
      fullTranscript: spokenTranscript,
    };
  }

  // Semi-global DP alignment over verse prefix 0..i and all spoken words 0..M
  // Allows stopping cleanly at any verse index i <= N once all spoken words are consumed,
  // while penalizing skipped verse words and extra spoken insertions fairly.
  const NEG_INF = -1e9;
  const dp: number[][] = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(NEG_INF));
  const back: (AlignmentOp | null)[][] = Array.from({ length: N + 1 }, () => new Array(M + 1).fill(null));

  dp[0][0] = 0;
  for (let i = 1; i <= N; i++) {
    dp[i][0] = dp[i - 1][0] - 8;
    back[i][0] = { type: 'skip_verse', vIndex: i - 1 };
  }
  for (let j = 1; j <= M; j++) {
    dp[0][j] = dp[0][j - 1] - 2.5;
    back[0][j] = { type: 'skip_spoken', sIndex: j - 1 };
  }

  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= M; j++) {
      const cur = dp[i][j];
      if (cur <= NEG_INF / 2) continue;

      // Transition 1: Skip extra/stuttered spoken word (e.g. repetition or false start before self-correction)
      if (j + 1 <= M) {
        const score = cur - 2.5;
        if (score > dp[i][j + 1]) {
          dp[i][j + 1] = score;
          back[i][j + 1] = { type: 'skip_spoken', sIndex: j };
        }
      }

      // Transition 2: Skip a verse word (deletion error if followed by later matched words)
      if (i + 1 <= N && j < M) {
        const score = cur - 7.5;
        if (score > dp[i + 1][j]) {
          dp[i + 1][j] = score;
          back[i + 1][j] = { type: 'skip_verse', vIndex: i };
        }
      }

      // Transition 3: 1-to-1 match or substitution
      if (i + 1 <= N && j + 1 <= M) {
        const qWord = updatedWords[i];
        const sWord = spokenWords[j];
        const sim = wordSimilarity(qWord.clean, sWord, qWord.original);
        const thresh = getWordThreshold(qWord.clean);

        if (sim >= thresh) {
          const score = cur + 10 + sim * 2;
          if (score > dp[i + 1][j + 1]) {
            dp[i + 1][j + 1] = score;
            back[i + 1][j + 1] = {
              type: 'match',
              vStart: i,
              vCount: 1,
              sStart: j,
              sCount: 1,
              spoken: sWord,
            };
          }
        } else {
          // Substitution (wrong word spoken in place of qWord)
          const score = cur - 4.5 + sim;
          if (score > dp[i + 1][j + 1]) {
            dp[i + 1][j + 1] = score;
            back[i + 1][j + 1] = {
              type: 'sub',
              vIndex: i,
              sIndex: j,
              spoken: sWord,
            };
          }
        }
      }

      // Transition 4: 2 spoken words -> 1 Quran word (e.g. "في" + "ما" -> "فيما", "ال" + "عالمين" -> "العالمين")
      if (i + 1 <= N && j + 2 <= M) {
        const qWord = updatedWords[i];
        const combined = spokenWords[j] + spokenWords[j + 1];
        const sim = wordSimilarity(qWord.clean, combined, qWord.original);
        if (sim >= 0.76) {
          const score = cur + 9.5 + sim * 2;
          if (score > dp[i + 1][j + 2]) {
            dp[i + 1][j + 2] = score;
            back[i + 1][j + 2] = {
              type: 'match',
              vStart: i,
              vCount: 1,
              sStart: j,
              sCount: 2,
              spoken: `${spokenWords[j]} ${spokenWords[j + 1]}`,
            };
          }
        }
      }

      // Transition 5: 1 spoken word -> 2 Quran words (e.g. "الحمدلله", "ولضالين" -> "ولا الضالين")
      if (i + 2 <= N && j + 1 <= M) {
        const sim = compoundTwoToOneSimilarity(
          updatedWords[i].clean,
          updatedWords[i + 1].clean,
          spokenWords[j]
        );
        if (sim >= 0.75) {
          const score = cur + 19.5 + sim * 2;
          if (score > dp[i + 2][j + 1]) {
            dp[i + 2][j + 1] = score;
            back[i + 2][j + 1] = {
              type: 'match',
              vStart: i,
              vCount: 2,
              sStart: j,
              sCount: 1,
              spoken: spokenWords[j],
            };
          }
        }
      }
    }
  }

  // Pick the end verse index iBest in [0..N] that best accounts for all spokenWords[0..M]
  let iBest = N;
  let bestEndScore = NEG_INF;
  for (let i = 0; i <= N; i++) {
    if (dp[i][M] > bestEndScore) {
      bestEndScore = dp[i][M];
      iBest = i;
    }
  }

  // Backtrack optimal path from (iBest, M) to (0, 0)
  const ops: AlignmentOp[] = [];
  let ci = iBest;
  let cj = M;
  while (ci > 0 || cj > 0) {
    const op = back[ci][cj];
    if (!op) break;
    ops.push(op);
    if (op.type === 'match') {
      ci -= op.vCount;
      cj -= op.sCount;
    } else if (op.type === 'sub') {
      ci -= 1;
      cj -= 1;
    } else if (op.type === 'skip_verse') {
      ci -= 1;
    } else {
      cj -= 1;
    }
  }
  ops.reverse();

  let correctCount = 0;
  let hasErrors = false;
  let lastError: VerificationResult['lastError'] = null;
  let trailingUnmatchedStart = -1;

  for (const op of ops) {
    if (op.type === 'match') {
      for (let k = 0; k < op.vCount; k++) {
        const idx = op.vStart + k;
        updatedWords[idx].status = 'correct';
        updatedWords[idx].spokenText = op.spoken;
        correctCount++;
      }
    } else if (op.type === 'sub') {
      const idx = op.vIndex;
      updatedWords[idx].status = 'incorrect';
      updatedWords[idx].spokenText = op.spoken;
      const tip = generateCorrectionTip(updatedWords[idx], op.spoken);
      updatedWords[idx].hint = tip;
      hasErrors = true;
      lastError = {
        expectedWord: updatedWords[idx].original,
        spokenWord: op.spoken,
        wordIndex: idx,
        tip,
      };
    } else if (op.type === 'skip_verse') {
      const idx = op.vIndex;
      updatedWords[idx].status = 'incorrect';
      const tip = generateCorrectionTip(updatedWords[idx]);
      updatedWords[idx].hint = tip;
      hasErrors = true;
      lastError = {
        expectedWord: updatedWords[idx].original,
        spokenWord: '—',
        wordIndex: idx,
        tip,
      };
    } else if (op.type === 'skip_spoken') {
      trailingUnmatchedStart = op.sIndex;
    }
  }

  // If the user finished speaking at the frontier and there's an unaligned trailing spoken word
  // right after all matched words (e.g., user stopped mid-verse right after mispronouncing word iBest),
  // surface that word as incorrect instead of silently swallowing it as skip_spoken.
  const firstPendingIdx = updatedWords.findIndex((w) => w.status === 'pending');
  if (
    firstPendingIdx !== -1 &&
    !hasErrors &&
    trailingUnmatchedStart !== -1 &&
    trailingUnmatchedStart === M - 1
  ) {
    const trailingWord = spokenWords[trailingUnmatchedStart];
    // Only flag if there was no later match after this trailing spoken word
    const qWord = updatedWords[firstPendingIdx];
    const sim = wordSimilarity(qWord.clean, trailingWord, qWord.original);
    if (sim < getWordThreshold(qWord.clean)) {
      qWord.status = 'incorrect';
      qWord.spokenText = trailingWord;
      qWord.hint = generateCorrectionTip(qWord, trailingWord);
      hasErrors = true;
      lastError = {
        expectedWord: qWord.original,
        spokenWord: trailingWord,
        wordIndex: firstPendingIdx,
        tip: qWord.hint,
      };
    }
  }

  const totalWords = updatedWords.length;
  const accuracyPercentage = totalWords > 0 ? Math.round((correctCount / totalWords) * 100) : 0;
  const isComplete = correctCount === totalWords && !hasErrors;

  // Mark first non-correct pending word as current
  const nextPending = updatedWords.findIndex((w) => w.status === 'pending');
  if (nextPending !== -1) {
    updatedWords[nextPending].status = 'current';
  }
  const firstNonCorrect = updatedWords.findIndex((w) => w.status !== 'correct');
  const currentWordIndex = firstNonCorrect !== -1 ? firstNonCorrect : Math.max(0, totalWords - 1);

  return {
    words: updatedWords,
    currentWordIndex,
    correctCount,
    totalWords,
    accuracyPercentage,
    isComplete,
    hasErrors,
    lastError,
    fullTranscript: spokenTranscript,
  };
}
