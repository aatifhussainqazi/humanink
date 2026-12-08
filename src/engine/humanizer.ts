import { analyzeText, countWords, splitSentences } from './analyzer';
import { CONTRACTION_PAIRS, INVISIBLE_CHARS_REGEX, PHRASE_RULES } from './lexicon';
import type { ChangeStats, HumanizeOptions, HumanizeResult, HumanizeTone } from './types';

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function pick<T>(items: T[], rng: () => number): T {
  return items[Math.floor(rng() * items.length)] ?? items[0];
}

function matchCase(source: string, replacement: string): string {
  if (!replacement) return replacement;
  if (source === source.toUpperCase() && /[A-Z]/.test(source)) {
    return replacement.toUpperCase();
  }
  const firstAlpha = source.match(/[A-Za-z]/)?.[0];
  if (firstAlpha && firstAlpha === firstAlpha.toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement.charAt(0).toLowerCase() + replacement.slice(1);
}

function fixArticleAgreement(text: string): string {
  return text.replace(/\b(a|an)\s+([a-zA-Z][\w-]*)/gi, (full, article: string, nextWord: string) => {
    const lowerNext = nextWord.toLowerCase();
    const isSilentH = /^(?:honest|honor|hour|heir)/i.test(lowerNext);
    const isConsonantU = /^(?:uni(?:que|versal|form|t|on)|use|user|usual|eu|one|once)/i.test(lowerNext);
    const needsAn = (/^[aeiou]/i.test(lowerNext) && !isConsonantU) || isSilentH;
    const isUpper = article[0] === article[0].toUpperCase();
    const target = needsAn ? (isUpper ? 'An' : 'an') : isUpper ? 'A' : 'a';
    if (article === target) return full;
    return `${target} ${nextWord}`;
  });
}

function cleanTypography(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/,\s*([.!?])/g, '$1')
    .replace(/([.!?])([A-Za-z])/g, '$1 $2')
    .replace(/,\s*,+/g, ',')
    .replace(/\.\s*\./g, '.')
    .replace(/^\s+|\s+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeSentenceStarts(text: string): string {
  return text.replace(/(^|[.!?]\s+|\n+)([a-z])/g, (_, prefix: string, letter: string) => {
    return `${prefix}${letter.toUpperCase()}`;
  });
}

function stripWatermarksAndPunctuation(
  text: string,
  stripWatermarks: boolean,
  rng: () => number
): { text: string; watermarksRemoved: number; punctuationNormalized: number } {
  let watermarksRemoved = 0;
  let punctuationNormalized = 0;
  let out = text;

  if (stripWatermarks) {
    const inv = out.match(INVISIBLE_CHARS_REGEX);
    if (inv) {
      watermarksRemoved += inv.length;
      out = out.replace(INVISIBLE_CHARS_REGEX, '');
    }
    const nbsp = out.match(/\u00A0/g);
    if (nbsp) {
      watermarksRemoved += nbsp.length;
      out = out.replace(/\u00A0/g, ' ');
    }
  }

  // Normalize curly quotes & ellipsis
  const curly = out.match(/[“”‘’…]/g);
  if (curly) {
    punctuationNormalized += curly.length;
    out = out
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/…/g, '...');
  }

  // Replace AI em-dashes and en-dashes between words with natural punctuation
  out = out.replace(/\s*[—–]\s*/g, () => {
    punctuationNormalized += 1;
    const r = rng();
    if (r < 0.55) return ', ';
    if (r < 0.8) return ' - ';
    return '. ';
  });

  return { text: out, watermarksRemoved, punctuationNormalized };
}

function applyToneSentenceRewrites(
  sentence: string,
  tone: HumanizeTone,
  intensity: HumanizeOptions['intensity'],
  rng: () => number
): { text: string; reshaped: number } {
  let out = sentence.trim();
  let reshaped = 0;

  // Soften dramatic "X: Y" reveals common in GPT explainers
  if (intensity !== 'light' && /:\s+[a-z]/.test(out) && !/^https?:/i.test(out)) {
    const colonIdx = out.indexOf(': ');
    if (colonIdx > 12 && colonIdx < out.length - 12) {
      const left = out.slice(0, colonIdx);
      const right = out.slice(colonIdx + 2);
      const bridge =
        tone === 'casual'
          ? pick([' — basically, ', '. Put simply, ', ', meaning '], rng)
          : tone === 'academic'
            ? pick([', namely that ', '; specifically, '], rng)
            : pick(['. Specifically, ', ', meaning ', '. In short, '], rng);

      if (bridge.startsWith('.')) {
        out = `${left}${bridge}${right.charAt(0).toUpperCase()}${right.slice(1)}`;
      } else {
        out = `${left}${bridge}${right}`;
      }
      reshaped += 1;
    }
  }

  // Rewrite symmetric "Not only X, but also Y" AI constructions
  const notOnlyMatch = out.match(/\bnot only ([^,]+),\s*but also ([^.!?]+)/i);
  if (notOnlyMatch) {
    const [, first, second] = notOnlyMatch;
    const replacement =
      tone === 'casual'
        ? `${first.trim()}, and ${second.trim()} too`
        : `${first.trim()} as well as ${second.trim()}`;
    out = out.replace(notOnlyMatch[0], replacement);
    reshaped += 1;
  }

  // Rewrite "This/These + abstract noun" starters in balanced/deep mode
  if (intensity !== 'light') {
    if (/^This (?:means|shows|suggests|highlights|demonstrates) that\s+/i.test(out)) {
      const opener =
        tone === 'casual'
          ? pick(['What that really means is ', 'In practice, that shows ', 'Simply put, '], rng)
          : tone === 'editorial'
            ? pick(['In practice, that means ', 'Put another way, ', 'That points to a clear takeaway: '], rng)
            : pick(['In practical terms, ', 'That tells us ', 'Put simply, '], rng);
      out = out.replace(/^This (?:means|shows|suggests|highlights|demonstrates) that\s+/i, opener);
      reshaped += 1;
    }

    // Break overly long sentences (>25 words) to raise burstiness
    const wc = countWords(out);
    if (wc >= 25) {
      const splitCandidates = [', and ', ', while ', ', which ', '; ', ', whereas ', ', because '];
      for (const sep of splitCandidates) {
        const idx = out.indexOf(sep);
        if (idx > 24 && idx < out.length - 20) {
          const head = out.slice(0, idx).trim();
          let tail = out.slice(idx + sep.length).trim();
          if (sep === ', which ') {
            tail = `That ${tail}`;
          } else if (sep === ', while ') {
            tail = `Meanwhile, ${tail}`;
          } else if (sep === ', and ') {
            tail = `${pick(['And ', 'Plus, ', ''], rng)}${tail}`;
          } else if (sep === ', because ') {
            tail = `That happens because ${tail}`;
          }
          out = `${head}. ${tail.charAt(0).toUpperCase()}${tail.slice(1)}`;
          reshaped += 1;
          break;
        }
      }
    }
  }

  // Deep mode: inject occasional natural conversational openers on mid-paragraph stiff sentences
  if (intensity === 'deep' && tone !== 'academic') {
    const wc = countWords(out);
    if (
      wc >= 14 &&
      wc <= 24 &&
      /^(?:Watching|Seeing|Looking|Studying|Understanding|Knowing)\b/.test(out) &&
      rng() < 0.65
    ) {
      const prefix =
        tone === 'casual'
          ? pick(['Think about it: ', 'Notice how ', 'When you look closely, '], rng)
          : pick(['Look closely, and you notice ', 'At first glance, '], rng);
      if (prefix.endsWith(': ') || prefix.endsWith(', ')) {
        out = `${prefix}${out.charAt(0).toLowerCase()}${out.slice(1)}`;
      }
      reshaped += 1;
    }
  }

  return { text: out, reshaped };
}

function shapeBurstinessAcrossParagraph(
  sentences: string[],
  tone: HumanizeTone,
  intensity: HumanizeOptions['intensity'],
  rng: () => number
): { sentences: string[]; merges: number } {
  if (sentences.length < 3) return { sentences, merges: 0 };

  const result: string[] = [];
  let merges = 0;
  let i = 0;

  while (i < sentences.length) {
    const current = sentences[i];
    const next = sentences[i + 1];

    // If two adjacent sentences are medium-short and similar length, merge some for natural rhythm
    if (next && i > 0) {
      const w1 = countWords(current);
      const w2 = countWords(next);
      const shouldMerge =
        intensity !== 'light' &&
        w1 >= 5 &&
        w1 <= 13 &&
        w2 >= 5 &&
        w2 <= 13 &&
        !/^(?:However|Still|Plus|Also|But|And|So|Meanwhile|Put|In short)\b/.test(next) &&
        rng() < (intensity === 'deep' ? 0.45 : 0.3);

      if (shouldMerge) {
        const cleanCurrent = current.replace(/[.!?]+$/, '');
        const connector =
          tone === 'academic'
            ? pick([', and ', '; in turn, '], rng)
            : pick([', and ', ', so ', ' — and ', ', while '].map((c) => (c.includes('—') ? ', and ' : c)), rng);
        const loweredNext = /^[A-Z][a-z]/.test(next)
          ? next.charAt(0).toLowerCase() + next.slice(1)
          : next;
        result.push(`${cleanCurrent}${connector}${loweredNext}`);
        merges += 1;
        i += 2;
        continue;
      }
    }

    result.push(current);
    i += 1;
  }

  return { sentences: result, merges };
}

export function humanizeText(input: string, options: HumanizeOptions): HumanizeResult {
  const beforeAudit = analyzeText(input);

  if (!input.trim()) {
    return {
      original: input,
      humanized: '',
      beforeAudit,
      afterAudit: beforeAudit,
      stats: {
        watermarksRemoved: 0,
        aiPhrasesReplaced: 0,
        contractionsApplied: 0,
        sentencesReshaped: 0,
        punctuationNormalized: 0,
      },
      appliedNotes: [],
    };
  }

  const rng = createRng(options.seed ?? Date.now());
  const stats: ChangeStats = {
    watermarksRemoved: 0,
    aiPhrasesReplaced: 0,
    contractionsApplied: 0,
    sentencesReshaped: 0,
    punctuationNormalized: 0,
  };

  // Pass 1: Watermarks & punctuation normalization
  const pass1 = stripWatermarksAndPunctuation(input, options.stripWatermarks, rng);
  stats.watermarksRemoved = pass1.watermarksRemoved;
  stats.punctuationNormalized = pass1.punctuationNormalized;

  // Process paragraph by paragraph so headings & blank lines stay intact
  const paragraphs = pass1.text.replace(/\r\n/g, '\n').split(/\n{2,}/);
  const processedParagraphs: string[] = [];

  for (const rawParagraph of paragraphs) {
    const lines = rawParagraph.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const rebuiltLines: string[] = [];

    for (const line of lines) {
      // Preserve short title/heading lines (no terminal punctuation & <= 14 words)
      const isHeading = !/[.!?]$/.test(line) && countWords(line) <= 14;
      if (isHeading) {
        rebuiltLines.push(line);
        continue;
      }

      // Pass 2: AI cliché & stiff vocabulary replacement
      let working = line;
      for (const rule of PHRASE_RULES) {
        const candidates = rule.replacements[options.tone] ?? rule.replacements.natural;
        working = working.replace(rule.pattern, (match, ...groups: string[]) => {
          stats.aiPhrasesReplaced += 1;
          let picked = pick(candidates, rng);
          if (groups.length > 0 && typeof groups[0] === 'string' && picked.includes('$1')) {
            picked = picked.replace(/\$1/g, groups[0]);
          }
          if (!picked) return '';
          return matchCase(match, picked);
        });
      }

      // Pass 3: Natural contractions (unless disabled or academic mode on light)
      const allowContractions =
        options.useContractions && !(options.tone === 'academic' && options.intensity === 'light');
      if (allowContractions) {
        for (const [pattern, contracted] of CONTRACTION_PAIRS) {
          const fresh = new RegExp(pattern.source, 'g');
          working = working.replace(fresh, (match) => {
            if (options.tone === 'academic' && rng() > 0.45) {
              return contracted === "it's" || contracted === "It's" ? contracted : match;
            }
            stats.contractionsApplied += 1;
            return contracted;
          });
        }
      }

      // Pass 4: Sentence-level rhythm & burstiness shaping
      let lineSentences = splitSentences(working);
      if (options.varyBurstiness) {
        const shapedSentences: string[] = [];
        for (const sent of lineSentences) {
          const res = applyToneSentenceRewrites(sent, options.tone, options.intensity, rng);
          stats.sentencesReshaped += res.reshaped;
          shapedSentences.push(...splitSentences(res.text));
        }

        const merged = shapeBurstinessAcrossParagraph(
          shapedSentences,
          options.tone,
          options.intensity,
          rng
        );
        stats.sentencesReshaped += merged.merges;
        lineSentences = merged.sentences;
      }

      const joined = normalizeSentenceStarts(
        fixArticleAgreement(cleanTypography(lineSentences.join(' ')))
      );
      rebuiltLines.push(joined);
    }

    processedParagraphs.push(rebuiltLines.join('\n'));
  }

  const humanized = processedParagraphs.join('\n\n').trim();
  const afterAudit = analyzeText(humanized);

  const appliedNotes: string[] = [];
  if (stats.watermarksRemoved > 0) {
    appliedNotes.push(`Stripped ${stats.watermarksRemoved} hidden watermark character${stats.watermarksRemoved > 1 ? 's' : ''}`);
  }
  if (stats.aiPhrasesReplaced > 0) {
    appliedNotes.push(`Rewrote ${stats.aiPhrasesReplaced} AI-favored phrase${stats.aiPhrasesReplaced > 1 ? 's' : ''}`);
  }
  if (stats.contractionsApplied > 0) {
    appliedNotes.push(`Added ${stats.contractionsApplied} natural contraction${stats.contractionsApplied > 1 ? 's' : ''}`);
  }
  if (stats.sentencesReshaped > 0) {
    appliedNotes.push(`Reshaped ${stats.sentencesReshaped} sentence rhythm${stats.sentencesReshaped > 1 ? 's' : ''} for burstiness`);
  }
  if (stats.punctuationNormalized > 0) {
    appliedNotes.push(`Normalized ${stats.punctuationNormalized} robotic punctuation mark${stats.punctuationNormalized > 1 ? 's' : ''}`);
  }
  if (appliedNotes.length === 0) {
    appliedNotes.push('Text already looked clean — applied light readability polish');
  }

  return {
    original: input,
    humanized,
    beforeAudit,
    afterAudit,
    stats,
    appliedNotes,
  };
}
