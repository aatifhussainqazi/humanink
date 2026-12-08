export type HumanizeTone = 'natural' | 'casual' | 'editorial' | 'academic' | 'simple';

export type HumanizeIntensity = 'light' | 'balanced' | 'deep';

export interface HumanizeOptions {
  tone: HumanizeTone;
  intensity: HumanizeIntensity;
  stripWatermarks: boolean;
  varyBurstiness: boolean;
  useContractions: boolean;
  seed?: number;
}

export interface SentenceAudit {
  index: number;
  text: string;
  wordCount: number;
  aiScore: number; // 0 - 100
  flagged: boolean;
  reasons: string[];
}

export interface DetectorCheck {
  id: string;
  name: string;
  passed: boolean;
  detail: string;
}

export interface TextAuditResult {
  aiScore: number; // 0 - 100
  humanScore: number; // 0 - 100
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  burstiness: number; // 0 - 100 (higher = more human variance)
  aiPhraseHits: number;
  emDashCount: number;
  invisibleCharCount: number;
  contractionRatio: number; // 0 - 100
  sentences: SentenceAudit[];
  detectors: DetectorCheck[];
}

export interface ChangeStats {
  watermarksRemoved: number;
  aiPhrasesReplaced: number;
  contractionsApplied: number;
  sentencesReshaped: number;
  punctuationNormalized: number;
}

export interface HumanizeResult {
  original: string;
  humanized: string;
  beforeAudit: TextAuditResult;
  afterAudit: TextAuditResult;
  stats: ChangeStats;
  appliedNotes: string[];
}
