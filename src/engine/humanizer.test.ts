import { describe, expect, it } from 'vitest';
import { analyzeText } from './analyzer';
import { humanizeText } from './humanizer';

const SAMPLE_AI_TEXT = `Why Nothing in the Universe Is Really Standing Still

For more than two thousand years, everyday experience sold us a convincing lie: objects naturally want to sit still. Push a wooden cart down a dirt road, take your hands off, and it grinds to a halt. Watching things slow down everywhere around him, Aristotle decided rest is the natural state of matter, while movement requires a constant push. Furthermore, it is worth noting that this intuitive idea plays a crucial role in how people conceptualize motion in today's fast-paced world. Consequently, we must delve into the intricate tapestry of physics to utilize modern mechanics — and understand why motion is actually the baseline.`;

describe('HumanInk engine', () => {
  it('handles empty text safely', () => {
    const res = humanizeText('   ', {
      tone: 'natural',
      intensity: 'balanced',
      stripWatermarks: true,
      varyBurstiness: true,
      useContractions: true,
      seed: 42,
    });
    expect(res.humanized).toBe('');
    expect(res.beforeAudit.wordCount).toBe(0);
    expect(res.afterAudit.wordCount).toBe(0);
  });

  it('strips invisible zero-width watermarks and normalizes em-dashes', () => {
    const dirty = `It is important\u200B to note\uFEFF that modern tools\u00A0— especially AI writers — cannot be trusted.`;
    const res = humanizeText(dirty, {
      tone: 'natural',
      intensity: 'balanced',
      stripWatermarks: true,
      varyBurstiness: true,
      useContractions: true,
      seed: 101,
    });

    expect(res.stats.watermarksRemoved).toBeGreaterThanOrEqual(3);
    expect(res.humanized).not.toMatch(/[\u200B\uFEFF\u00A0—]/);
    expect(res.afterAudit.invisibleCharCount).toBe(0);
  });

  it('reduces AI risk score and replaces GPT-isms on sample text', () => {
    const res = humanizeText(SAMPLE_AI_TEXT, {
      tone: 'natural',
      intensity: 'balanced',
      stripWatermarks: true,
      varyBurstiness: true,
      useContractions: true,
      seed: 4201,
    });

    expect(res.humanized.startsWith('Why Nothing in the Universe Is Really Standing Still\n\n')).toBe(true);
    expect(res.humanized.toLowerCase()).not.toContain('tapestry');
    expect(res.humanized.toLowerCase()).not.toContain('delve into');
    expect(res.humanized.toLowerCase()).not.toContain('utilize');
    expect(res.humanized).not.toMatch(/,[.!?]/);
    expect(res.humanized).not.toMatch(/^Watching things/m);
    expect(res.stats.sentencesReshaped).toBeGreaterThanOrEqual(2);
    expect(res.afterAudit.aiScore).toBeLessThan(res.beforeAudit.aiScore);
    expect(res.stats.aiPhrasesReplaced).toBeGreaterThanOrEqual(4);
  });

  it('flags participial openers, imperative triads, and AI phrases in sentence audit', () => {
    const audit = analyzeText(
      `Moreover, it is worth noting that we must delve into this multifaceted landscape — without delay.`
    );
    expect(audit.aiPhraseHits).toBeGreaterThanOrEqual(3);
    expect(audit.emDashCount).toBe(1);
    expect(audit.sentences[0]?.flagged).toBe(true);
    expect(audit.aiScore).toBeGreaterThan(50);
  });
});
