import {
  AI_CLICHE_PHRASES,
  AI_VOCAB_PATTERNS,
  CONTRACTION_PAIRS,
  INVISIBLE_CHARS_REGEX,
} from './lexicon';
import type { DetectorCheck, SentenceAudit, TextAuditResult } from './types';

export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];

  const lines = cleaned.split(/\n+/);
  const sentences: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const protectedText = trimmed
      .replace(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|e\.g|i\.e|Fig|No)\./gi, '$1__DOT__')
      .replace(/(\d)\.(\d)/g, '$1__DOT__$2');

    const parts = protectedText
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
      .map((part) => part.replace(/__DOT__/g, '.').trim())
      .filter(Boolean);

    sentences.push(...parts);
  }

  return sentences;
}

export function countWords(text: string): number {
  const matches = text.trim().match(/\b[\w'’-]+\b/g);
  return matches ? matches.length : 0;
}

function countPatternMatches(text: string, patterns: RegExp[]): number {
  let count = 0;
  for (const regex of patterns) {
    const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
    const fresh = new RegExp(regex.source, flags);
    const hits = text.match(fresh);
    if (hits) count += hits.length;
  }
  return count;
}

export function analyzeText(text: string): TextAuditResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      aiScore: 0,
      humanScore: 100,
      wordCount: 0,
      sentenceCount: 0,
      avgSentenceLength: 0,
      burstiness: 100,
      aiPhraseHits: 0,
      emDashCount: 0,
      invisibleCharCount: 0,
      contractionRatio: 0,
      sentences: [],
      detectors: [
        { id: 'burstiness', name: 'Rhythm & Burstiness', passed: true, detail: 'Waiting for text' },
        { id: 'syntax', name: 'Syntax Variety', passed: true, detail: 'Waiting for text' },
        { id: 'lexicon', name: 'No GPT Clichés', passed: true, detail: 'Waiting for text' },
        { id: 'voice', name: 'Natural Contractions', passed: true, detail: 'Waiting for text' },
        { id: 'punctuation', name: 'Clean Punctuation', passed: true, detail: 'Waiting for text' },
        { id: 'watermarks', name: 'Zero Watermarks', passed: true, detail: 'Waiting for text' },
      ],
    };
  }

  const wordCount = countWords(trimmed);
  const rawSentences = splitSentences(trimmed);
  const sentenceLengths = rawSentences.map((s) => Math.max(1, countWords(s)));
  const sentenceCount = rawSentences.length;

  const avgSentenceLength =
    sentenceCount > 0
      ? sentenceLengths.reduce((sum, len) => sum + len, 0) / sentenceCount
      : 0;

  let burstiness = 68;
  if (sentenceCount >= 3 && avgSentenceLength > 0) {
    const variance =
      sentenceLengths.reduce((sum, len) => sum + (len - avgSentenceLength) ** 2, 0) /
      sentenceCount;
    const stdDev = Math.sqrt(variance);
    const cv = stdDev / avgSentenceLength;
    burstiness = Math.max(8, Math.min(100, Math.round(cv * 155)));
  } else if (sentenceCount === 2) {
    const diff = Math.abs(sentenceLengths[0] - sentenceLengths[1]);
    burstiness = Math.max(25, Math.min(90, 35 + diff * 4));
  }

  const invisibleMatches = text.match(INVISIBLE_CHARS_REGEX);
  const invisibleCharCount = invisibleMatches ? invisibleMatches.length : 0;

  const emDashMatches = trimmed.match(/[—–]/g);
  const emDashCount = emDashMatches ? emDashMatches.length : 0;

  const aiVocabHits = countPatternMatches(trimmed, AI_VOCAB_PATTERNS);
  const aiClicheHits = countPatternMatches(trimmed, AI_CLICHE_PHRASES);
  const aiPhraseHits = aiVocabHits + aiClicheHits;

  const existingContractions = (trimmed.match(/\b\w+'(?:t|s|re|ve|ll|d|m)\b/gi) ?? []).length;
  const uncontractedOpportunities = CONTRACTION_PAIRS.reduce((acc, [regex]) => {
    const hits = trimmed.match(new RegExp(regex.source, 'g'));
    return acc + (hits ? hits.length : 0);
  }, 0);
  const totalContractables = existingContractions + uncontractedOpportunities;
  const contractionRatio =
    totalContractables > 0
      ? Math.round((existingContractions / totalContractables) * 100)
      : 55;

  let syntaxTemplateHits = 0;

  const sentences: SentenceAudit[] = rawSentences.map((sentence, index) => {
    const wc = countWords(sentence);
    const reasons: string[] = [];
    let sScore = 18;

    const vocabCount = countPatternMatches(sentence, AI_VOCAB_PATTERNS);
    const clicheCount = countPatternMatches(sentence, AI_CLICHE_PHRASES);
    if (vocabCount > 0) {
      sScore += Math.min(34, vocabCount * 18);
      reasons.push(`${vocabCount} AI-favored word${vocabCount > 1 ? 's' : ''}`);
    }
    if (clicheCount > 0) {
      sScore += Math.min(38, clicheCount * 24);
      reasons.push('Templated AI phrase');
    }

    if (/[—–]/.test(sentence)) {
      sScore += 14;
      reasons.push('Em-dash cadence');
    }

    if (/:\s+[a-z]/.test(sentence) && wc >= 10) {
      sScore += 16;
      syntaxTemplateHits += 1;
      reasons.push('Dramatic colon reveal');
    }

    if (/^[A-Z][a-z]+ing\b[^,]{6,},\s+[A-Z]/.test(sentence)) {
      sScore += 18;
      syntaxTemplateHits += 1;
      reasons.push('Participial AI opener');
    }

    if (/,\s+(?:while|whereas)\s+/.test(sentence) && wc >= 16) {
      sScore += 12;
      syntaxTemplateHits += 1;
      reasons.push('Balanced dual-clause template');
    }

    if (/^(?:Push|Take|Put|Drop|Give|Open|Click)\s+[^,]+,\s+[^,]+,\s+and\s+/i.test(sentence)) {
      sScore += 18;
      syntaxTemplateHits += 1;
      reasons.push('Imperative triad template');
    }

    const sUncontracted = CONTRACTION_PAIRS.reduce((acc, [regex]) => {
      const hits = sentence.match(new RegExp(regex.source, 'g'));
      return acc + (hits ? hits.length : 0);
    }, 0);
    if (sUncontracted > 0) {
      sScore += Math.min(16, sUncontracted * 9);
      reasons.push('Uncontracted formal phrasing');
    }

    if (/^(?:This|These|It|The|In|By|When|While|However|Moreover|Furthermore)\b/.test(sentence) && wc >= 14 && wc <= 26) {
      sScore += 10;
      reasons.push('Uniform AI sentence cadence');
    }

    if (/\b(?:not only|both .+ and|whether .+ or)\b/i.test(sentence)) {
      sScore += 14;
      syntaxTemplateHits += 1;
      reasons.push('Symmetric AI parallelism');
    }

    if (wc <= 9 && vocabCount === 0 && clicheCount === 0) {
      sScore -= 12;
    }
    if (/\b\w+'(?:t|s|re|ve|ll|d|m)\b/i.test(sentence)) {
      sScore -= 10;
    }

    const clamped = Math.max(5, Math.min(98, Math.round(sScore)));
    return {
      index,
      text: sentence,
      wordCount: wc,
      aiScore: clamped,
      flagged: clamped >= 44,
      reasons,
    };
  });

  const avgSentenceAi =
    sentences.length > 0
      ? sentences.reduce((sum, s) => sum + s.aiScore, 0) / sentences.length
      : 0;

  const phraseDensityPenalty = Math.min(30, (aiPhraseHits / Math.max(25, wordCount)) * 380);
  const lowBurstinessPenalty = Math.max(0, (55 - burstiness) * 0.55);
  const syntaxPenalty = Math.min(20, syntaxTemplateHits * 6);
  const uncontractedPenalty =
    totalContractables >= 2 ? Math.max(0, (45 - contractionRatio) * 0.22) : 0;
  const punctuationPenalty = Math.min(16, emDashCount * 5 + (invisibleCharCount > 0 ? 10 : 0));

  const starters = rawSentences.map((s) => (s.split(/\s+/)[0] ?? '').toLowerCase());
  let repeatStarters = 0;
  for (let i = 1; i < starters.length; i += 1) {
    if (starters[i] && starters[i] === starters[i - 1]) repeatStarters += 1;
  }
  const starterPenalty = Math.min(12, repeatStarters * 5);

  const rawAiScore =
    avgSentenceAi * 0.56 +
    phraseDensityPenalty +
    lowBurstinessPenalty +
    syntaxPenalty +
    uncontractedPenalty +
    punctuationPenalty +
    starterPenalty;

  const aiScore = Math.max(4, Math.min(99, Math.round(rawAiScore)));
  const humanScore = 100 - aiScore;

  const detectors: DetectorCheck[] = [
    {
      id: 'burstiness',
      name: 'Rhythm & Burstiness',
      passed: burstiness >= 48,
      detail: burstiness >= 48 ? `Strong variation (${burstiness}%)` : `Flat sentence lengths (${burstiness}%)`,
    },
    {
      id: 'syntax',
      name: 'Syntax Variety',
      passed: syntaxTemplateHits === 0,
      detail: syntaxTemplateHits === 0 ? 'No rigid GPT clause templates' : `${syntaxTemplateHits} GPT template(s) detected`,
    },
    {
      id: 'lexicon',
      name: 'No GPT Clichés',
      passed: aiPhraseHits === 0,
      detail: aiPhraseHits === 0 ? 'Zero flagged AI phrases' : `${aiPhraseHits} AI phrase(s) flagged`,
    },
    {
      id: 'voice',
      name: 'Natural Voice',
      passed: contractionRatio >= 45 || totalContractables === 0,
      detail: totalContractables === 0 ? 'Natural conversational voice' : `${contractionRatio}% contractions used`,
    },
    {
      id: 'punctuation',
      name: 'Clean Punctuation',
      passed: emDashCount === 0,
      detail: emDashCount === 0 ? 'No robotic em-dashes' : `${emDashCount} em-dash(es) found`,
    },
    {
      id: 'watermarks',
      name: 'Zero Watermarks',
      passed: invisibleCharCount === 0,
      detail: invisibleCharCount === 0 ? 'No hidden Unicode characters' : `${invisibleCharCount} hidden char(s) found`,
    },
  ];

  return {
    aiScore,
    humanScore,
    wordCount,
    sentenceCount,
    avgSentenceLength: Number(avgSentenceLength.toFixed(1)),
    burstiness,
    aiPhraseHits,
    emDashCount,
    invisibleCharCount,
    contractionRatio,
    sentences,
    detectors,
  };
}
