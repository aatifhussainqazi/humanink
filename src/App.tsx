import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  AlertTriangle,
} from 'lucide-react';
import { analyzeText } from './engine/analyzer';
import { humanizeText } from './engine/humanizer';
import type { HumanizeIntensity, HumanizeResult, HumanizeTone } from './engine/types';
import { DetectorGauge } from './components/DetectorGauge';
import { FloatingShapes } from './components/FloatingShapes';
import { SAMPLE_PRESETS } from './components/Samples';

const TONE_OPTIONS: Array<{ id: HumanizeTone; label: string; hint: string }> = [
  { id: 'natural', label: 'Natural', hint: 'Balanced everyday human flow' },
  { id: 'casual', label: 'Casual', hint: 'Relaxed, conversational tone' },
  { id: 'editorial', label: 'Editorial', hint: 'Crisp magazine & blog prose' },
  { id: 'academic', label: 'Academic', hint: 'Clean, scholarly without fluff' },
  { id: 'simple', label: 'Simple', hint: 'Short, clear plain English' },
];

const INTENSITY_OPTIONS: Array<{ id: HumanizeIntensity; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'deep', label: 'Deep' },
];

export default function App() {
  const [inputText, setInputText] = useState<string>(SAMPLE_PRESETS[0].text);
  const [tone, setTone] = useState<HumanizeTone>('natural');
  const [intensity, setIntensity] = useState<HumanizeIntensity>('balanced');
  const [stripWatermarks, setStripWatermarks] = useState<boolean>(true);
  const [varyBurstiness, setVaryBurstiness] = useState<boolean>(true);
  const [useContractions, setUseContractions] = useState<boolean>(true);
  const [seed, setSeed] = useState<number>(4201);

  const [inputTab, setInputTab] = useState<'edit' | 'highlights'>('edit');
  const [outputTab, setOutputTab] = useState<'clean' | 'highlights' | 'changes'>('clean');
  const [result, setResult] = useState<HumanizeResult | null>(() =>
    humanizeText(SAMPLE_PRESETS[0].text, {
      tone: 'natural',
      intensity: 'balanced',
      stripWatermarks: true,
      varyBurstiness: true,
      useContractions: true,
      seed: 4201,
    })
  );
  const [editableOutput, setEditableOutput] = useState<string>(result?.humanized ?? '');
  const [copied, setCopied] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const liveInputAudit = useMemo(() => analyzeText(inputText), [inputText]);
  const liveOutputAudit = useMemo(() => analyzeText(editableOutput), [editableOutput]);

  const runHumanizer = (
    nextText = inputText,
    nextTone = tone,
    nextIntensity = intensity,
    nextSeed = seed,
    nextWatermarks = stripWatermarks,
    nextBurstiness = varyBurstiness,
    nextContractions = useContractions
  ) => {
    const res = humanizeText(nextText, {
      tone: nextTone,
      intensity: nextIntensity,
      stripWatermarks: nextWatermarks,
      varyBurstiness: nextBurstiness,
      useContractions: nextContractions,
      seed: nextSeed,
    });
    setResult(res);
    setEditableOutput(res.humanized);
  };

  const handleHumanize = () => {
    const nextSeed = seed + 137;
    setSeed(nextSeed);
    runHumanizer(inputText, tone, intensity, nextSeed);
  };

  const handlePreset = (text: string) => {
    const nextSeed = seed + 17;
    setSeed(nextSeed);
    setInputText(text);
    runHumanizer(text, tone, intensity, nextSeed);
  };

  const handleToneChange = (nextTone: HumanizeTone) => {
    setTone(nextTone);
    if (inputText.trim()) {
      runHumanizer(inputText, nextTone, intensity, seed);
    }
  };

  const handleIntensityChange = (nextIntensity: HumanizeIntensity) => {
    setIntensity(nextIntensity);
    if (inputText.trim()) {
      runHumanizer(inputText, tone, nextIntensity, seed);
    }
  };

  const handlePaste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) {
        setInputText(clip);
        runHumanizer(clip, tone, intensity, seed);
      }
    } catch {
      // Clipboard read denied by browser permissions
    }
  };

  const handleClear = () => {
    setInputText('');
    setEditableOutput('');
    setResult(null);
  };

  const handleCopyOutput = async () => {
    if (!editableOutput.trim()) return;
    try {
      await navigator.clipboard.writeText(editableOutput);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadTxt = () => {
    if (!editableOutput.trim()) return;
    const blob = new Blob([editableOutput], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'humanink-output.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (content) {
        setInputText(content);
        runHumanizer(content, tone, intensity, seed);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleUseOutputAsInput = () => {
    if (!editableOutput.trim()) return;
    const nextSeed = seed + 91;
    setSeed(nextSeed);
    setInputText(editableOutput);
    runHumanizer(editableOutput, tone, intensity, nextSeed);
  };

  const hasInput = inputText.trim().length > 0;
  const hasOutput = editableOutput.trim().length > 0;
  const scoreDrop = hasInput && hasOutput ? liveInputAudit.aiScore - liveOutputAudit.aiScore : 0;

  return (
    <div className="min-h-screen bg-cream bg-graph-paper text-ink flex flex-col relative overflow-hidden">
      <FloatingShapes />

      {/* Floating Header */}
      <header className="relative z-20 w-full max-w-6xl mx-auto px-4 pt-4 sm:pt-6 pb-2">
        <div className="flex items-center justify-between gap-3 bg-white/90 backdrop-blur-md border-[2.5px] border-ink rounded-2xl px-4 py-2.5 shadow-pop sm:px-5 sm:py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-sunny border-2 border-ink flex items-center justify-center font-heading text-base font-bold shadow-pop-sm">
              HI
            </div>
            <div className="truncate">
              <div className="flex items-center gap-2">
                <span className="font-heading font-bold text-lg sm:text-xl tracking-tight text-ink truncate">
                  HumanInk
                </span>
                <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-mint border border-ink text-ink uppercase">
                  100% Free &amp; Local
                </span>
              </div>
              <p className="text-[11px] text-ink-muted hidden sm:block -mt-0.5">
                AI Text Humanizer &amp; Stylometric Signal Scrubber
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://aatifhussainqazi.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="pop-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-light text-xs font-extrabold text-ink"
            >
              <span>AQ Vault</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 py-6 sm:py-8">
        {/* Hero */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white border-2 border-ink shadow-pop-sm text-xs font-heading font-bold uppercase tracking-wider mb-3">
              <Sparkles className="w-3.5 h-3.5 text-coral" />
              <span>Zero-Key Browser Studio</span>
            </div>

            <h1 className="font-heading font-bold text-3xl sm:text-5xl text-ink leading-[1.1] tracking-tight">
              Make AI Text Sound{' '}
              <span className="inline-block px-3 py-0.5 bg-sunny border-2 border-ink rounded-2xl -rotate-1 shadow-pop-sm">
                Truly Human
              </span>
            </h1>

            <p className="mt-3 text-sm sm:text-base text-ink-muted font-semibold max-w-2xl">
              Spot flagged AI patterns, strip invisible Unicode watermarks &amp; robotic clichés,
              and reshape flat sentence rhythm into natural human writing — all inside your browser.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="pop-card rounded-2xl bg-mint px-3.5 py-2.5 text-center">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
                Input AI Risk
              </div>
              <div className="font-heading font-bold text-xl sm:text-2xl text-ink">
                {hasInput ? `${liveInputAudit.aiScore}%` : '--'}
              </div>
            </div>
            <div className="pop-card rounded-2xl bg-sunny px-3.5 py-2.5 text-center">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
                After Rewrite
              </div>
              <div className="font-heading font-bold text-xl sm:text-2xl text-ink">
                {hasOutput ? `${liveOutputAudit.aiScore}%` : '--'}
              </div>
            </div>
            <div className="pop-card rounded-2xl bg-lavender px-3.5 py-2.5 text-center">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">
                Risk Reduced
              </div>
              <div className="font-heading font-bold text-xl sm:text-2xl text-ink">
                {scoreDrop > 0 ? `-${scoreDrop}%` : hasOutput ? '0%' : '--'}
              </div>
            </div>
          </div>
        </section>

        {/* Controls Panel */}
        <section className="pop-card rounded-3xl bg-white p-4 sm:p-5 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Tones */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-2">
                Voice &amp; Tone
              </div>
              <div className="flex flex-wrap gap-2">
                {TONE_OPTIONS.map((opt) => {
                  const active = tone === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.hint}
                      onClick={() => handleToneChange(opt.id)}
                      className={`pop-btn px-3.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                        active ? 'bg-sunny text-ink' : 'bg-cream-50 text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Intensity */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-2">
                Rewrite Depth
              </div>
              <div className="flex flex-wrap gap-2">
                {INTENSITY_OPTIONS.map((opt) => {
                  const active = intensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleIntensityChange(opt.id)}
                      className={`pop-btn px-3.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                        active ? 'bg-sky text-ink' : 'bg-cream-50 text-ink-muted hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Samples */}
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-2">
                Try Sample AI Text
              </div>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_PRESETS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handlePreset(sample.text)}
                    className="pop-btn px-3 py-1.5 rounded-xl text-xs bg-lavender-light text-ink cursor-pointer"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scrubbing Options */}
          <div className="mt-4 pt-3.5 border-t-2 border-ink/10 flex flex-wrap items-center gap-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
              Active Scrubbers:
            </span>

            <label className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream-50 px-3 py-1.5 text-xs font-extrabold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={stripWatermarks}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setStripWatermarks(checked);
                  if (inputText.trim()) {
                    runHumanizer(inputText, tone, intensity, seed, checked, varyBurstiness, useContractions);
                  }
                }}
                className="accent-[#242424] w-3.5 h-3.5"
              />
              <span>Strip Invisible Watermarks &amp; Em-Dashes</span>
            </label>

            <label className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream-50 px-3 py-1.5 text-xs font-extrabold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={varyBurstiness}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setVaryBurstiness(checked);
                  if (inputText.trim()) {
                    runHumanizer(inputText, tone, intensity, seed, stripWatermarks, checked, useContractions);
                  }
                }}
                className="accent-[#242424] w-3.5 h-3.5"
              />
              <span>Vary Sentence Burstiness</span>
            </label>

            <label className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-cream-50 px-3 py-1.5 text-xs font-extrabold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useContractions}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseContractions(checked);
                  if (inputText.trim()) {
                    runHumanizer(inputText, tone, intensity, seed, stripWatermarks, varyBurstiness, checked);
                  }
                }}
                className="accent-[#242424] w-3.5 h-3.5"
              />
              <span>Natural Contractions</span>
            </label>
          </div>
        </section>

        {/* Dual Workspace Grid */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* LEFT: Input & Highlighted AI Scan */}
          <div className="pop-card rounded-3xl bg-white p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-ink/10">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full border-2 border-ink bg-coral-light text-[11px] font-extrabold uppercase">
                  1. Original Input
                </span>
                <span className="text-xs font-extrabold text-ink-muted">
                  {liveInputAudit.wordCount} words · {liveInputAudit.sentenceCount} sentences
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInputTab(inputTab === 'edit' ? 'highlights' : 'edit')}
                  className={`pop-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] cursor-pointer ${
                    inputTab === 'highlights' ? 'bg-sunny text-ink' : 'bg-cream-50 text-ink'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{inputTab === 'highlights' ? 'Edit Mode' : 'Flagged Sentences'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePaste}
                  title="Paste from clipboard"
                  className="pop-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] bg-white text-ink cursor-pointer"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload .txt or .md"
                  className="pop-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] bg-white text-ink cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>File</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear text"
                  className="pop-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] bg-coral-light text-ink cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {inputTab === 'edit' ? (
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Paste your AI-generated essay, article, email, or notes here..."
                rows={12}
                className="mt-4 w-full rounded-2xl border-2 border-ink bg-cream-50 p-4 text-sm font-semibold text-ink placeholder:text-ink-subtle leading-relaxed focus:outline-none focus:bg-white resize-y min-h-[270px]"
              />
            ) : (
              <div className="mt-4 w-full rounded-2xl border-2 border-ink bg-cream-50 p-4 min-h-[270px] max-h-[380px] overflow-y-auto space-y-2.5">
                {liveInputAudit.sentences.length === 0 ? (
                  <p className="text-sm font-semibold text-ink-subtle">
                    Nothing to highlight yet. Switch to Edit Mode and paste some text.
                  </p>
                ) : (
                  liveInputAudit.sentences.map((s) => (
                    <div
                      key={`${s.index}-${s.text.slice(0, 16)}`}
                      className={`rounded-xl px-3 py-2 border text-sm font-semibold leading-relaxed ${
                        s.flagged
                          ? 'bg-[#FFF36D] border-ink text-ink'
                          : 'bg-white border-ink/15 text-ink'
                      }`}
                    >
                      <span>{s.text}</span>
                      {s.reasons.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-white/80 border border-ink/30">
                            {s.aiScore}% risk
                          </span>
                          {s.reasons.map((reason) => (
                            <span
                              key={reason}
                              className="text-[10px] font-bold text-ink-muted bg-white/70 px-1.5 py-0.5 rounded"
                            >
                              {reason}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Input Telemetry */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="rounded-xl border-2 border-ink bg-cream-50 px-3 py-2">
                <div className="text-[10px] font-extrabold uppercase text-ink-muted">Burstiness</div>
                <div className="font-heading font-bold text-base text-ink">
                  {hasInput ? `${liveInputAudit.burstiness}%` : '--'}
                </div>
              </div>
              <div className="rounded-xl border-2 border-ink bg-cream-50 px-3 py-2">
                <div className="text-[10px] font-extrabold uppercase text-ink-muted">AI Tells</div>
                <div className="font-heading font-bold text-base text-ink">
                  {hasInput ? liveInputAudit.aiPhraseHits : '--'}
                </div>
              </div>
              <div className="rounded-xl border-2 border-ink bg-cream-50 px-3 py-2">
                <div className="text-[10px] font-extrabold uppercase text-ink-muted">Em-Dashes</div>
                <div className="font-heading font-bold text-base text-ink">
                  {hasInput ? liveInputAudit.emDashCount : '--'}
                </div>
              </div>
              <div className="rounded-xl border-2 border-ink bg-cream-50 px-3 py-2">
                <div className="text-[10px] font-extrabold uppercase text-ink-muted">Hidden Chars</div>
                <div className="font-heading font-bold text-base text-ink">
                  {hasInput ? liveInputAudit.invisibleCharCount : '--'}
                </div>
              </div>
            </div>

            {/* Primary CTA */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleHumanize}
                disabled={!hasInput}
                className="pop-btn flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-sunny px-5 py-3 text-base font-heading font-bold text-ink cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Wand2 className="w-4 h-4" />
                <span>Humanize Text</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleHumanize}
                disabled={!hasInput}
                title="Generate a fresh variation"
                className="pop-btn inline-flex items-center justify-center gap-1.5 rounded-2xl bg-lavender px-4 py-3 text-xs font-extrabold text-ink cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Re-roll</span>
              </button>
            </div>
          </div>

          {/* RIGHT: Humanized Output & Detector Gauge */}
          <div className="pop-card rounded-3xl bg-white p-5 flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-ink/10">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full border-2 border-ink bg-mint text-[11px] font-extrabold uppercase">
                  2. Humanized Output
                </span>
                <span className="text-xs font-extrabold text-ink-muted">
                  {liveOutputAudit.wordCount} words · {liveOutputAudit.sentenceCount} sentences
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {(['clean', 'highlights', 'changes'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setOutputTab(tab)}
                    className={`pop-btn px-2.5 py-1 rounded-xl text-[11px] capitalize cursor-pointer ${
                      outputTab === tab ? 'bg-sunny text-ink' : 'bg-cream-50 text-ink-muted'
                    }`}
                  >
                    {tab === 'clean' ? 'Clean Text' : tab === 'highlights' ? 'Audit View' : 'Changes'}
                  </button>
                ))}
              </div>
            </div>

            {/* Gauge + Heuristic Detector Badges */}
            <div className="mt-4 rounded-2xl border-2 border-ink bg-cream-50 p-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                <div className="sm:col-span-5 flex justify-center">
                  <DetectorGauge
                    aiScore={liveOutputAudit.aiScore}
                    label="Post-Humanize Audit"
                    hasText={hasOutput}
                  />
                </div>

                <div className="sm:col-span-7">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">
                      Non-AI Structural Signal Checks
                    </span>
                    <span className="text-[10px] font-bold text-ink-subtle">
                      Burstiness: {hasOutput ? `${liveOutputAudit.burstiness}%` : '--'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {liveOutputAudit.detectors.map((det) => (
                      <div
                        key={det.id}
                        title={det.detail}
                        className={`flex items-center gap-1.5 rounded-xl border-[1.5px] border-ink px-2.5 py-1.5 text-xs font-extrabold ${
                          !hasOutput
                            ? 'bg-white text-ink-muted'
                            : det.passed
                              ? 'bg-mint-light text-ink'
                              : 'bg-sunny-light text-ink'
                        }`}
                      >
                        {!hasOutput ? (
                          <FileText className="w-3.5 h-3.5 text-ink-subtle shrink-0" />
                        ) : det.passed ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                        )}
                        <span className="truncate">{det.name}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-[10px] font-semibold text-ink-subtle leading-snug">
                    100% rule-based non-AI rewriting (no LLM). Breaks GPT clause templates,
                    watermarks &amp; flat rhythm — try <strong>Deep</strong> +{' '}
                    <strong>2nd Pass</strong> for tougher neural detectors.
                  </p>
                </div>
              </div>
            </div>

            {/* Output Content Tabs */}
            {outputTab === 'clean' && (
              <textarea
                value={editableOutput}
                onChange={(e) => setEditableOutput(e.target.value)}
                placeholder="Your humanized text will appear here. You can also fine-tune any sentence directly..."
                rows={9}
                className="mt-4 w-full rounded-2xl border-2 border-ink bg-cream-50 p-4 text-sm font-semibold text-ink placeholder:text-ink-subtle leading-relaxed focus:outline-none focus:bg-white resize-y min-h-[210px]"
              />
            )}

            {outputTab === 'highlights' && (
              <div className="mt-4 w-full rounded-2xl border-2 border-ink bg-cream-50 p-4 min-h-[210px] max-h-[300px] overflow-y-auto space-y-2">
                {liveOutputAudit.sentences.length === 0 ? (
                  <p className="text-sm font-semibold text-ink-subtle">
                    Run Humanize Text to inspect sentence-by-sentence scores.
                  </p>
                ) : (
                  liveOutputAudit.sentences.map((s) => (
                    <div
                      key={`${s.index}-${s.text.slice(0, 16)}`}
                      className={`rounded-xl px-3 py-2 border text-sm font-semibold leading-relaxed ${
                        s.flagged
                          ? 'bg-[#FFF36D] border-ink text-ink'
                          : 'bg-mint-light/75 border-ink/25 text-ink'
                      }`}
                    >
                      <div>{s.text}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-white border border-ink/30">
                          {s.aiScore}% risk · {s.wordCount}w
                        </span>
                        {s.reasons.map((r) => (
                          <span
                            key={r}
                            className="text-[10px] font-bold text-ink-muted bg-white/80 px-1.5 py-0.5 rounded"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {outputTab === 'changes' && (
              <div className="mt-4 w-full rounded-2xl border-2 border-ink bg-cream-50 p-4 min-h-[210px] space-y-3">
                {!result ? (
                  <p className="text-sm font-semibold text-ink-subtle">
                    No rewrite run yet.
                  </p>
                ) : (
                  <>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                      Transformations Applied
                    </div>
                    <ul className="space-y-2">
                      {result.appliedNotes.map((note) => (
                        <li
                          key={note}
                          className="flex items-center gap-2 rounded-xl border-[1.5px] border-ink bg-white px-3 py-2 text-xs font-bold text-ink"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}

            {/* Output Actions */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleCopyOutput}
                disabled={!hasOutput}
                className="pop-btn flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-mint px-4 py-3 text-sm font-heading font-bold text-ink cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Clean Text'}</span>
              </button>

              <button
                type="button"
                onClick={handleUseOutputAsInput}
                disabled={!hasOutput}
                title="Send output back to input for a second pass"
                className="pop-btn inline-flex items-center justify-center gap-1.5 rounded-2xl bg-sky-light px-4 py-3 text-xs font-extrabold text-ink cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>2nd Pass</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTxt}
                disabled={!hasOutput}
                title="Download as .txt"
                className="pop-btn inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-3 text-xs font-extrabold text-ink cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Download className="w-3.5 h-3.5" />
                <span>.TXT</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 pb-6 pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <span>HumanInk — 100% Free Client-Side AI Text Humanizer</span>
        <a
          href="https://aatifhussainqazi.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-ink underline underline-offset-4"
        >
          Listed on aatifhussainqazi.vercel.app
        </a>
      </footer>
    </div>
  );
}
