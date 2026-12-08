import React from 'react';

interface DetectorGaugeProps {
  aiScore: number;
  label: string;
  hasText: boolean;
}

export const DetectorGauge: React.FC<DetectorGaugeProps> = ({ aiScore, label, hasText }) => {
  const clamped = hasText ? Math.max(0, Math.min(100, aiScore)) : 0;
  // Semi-circle path length is ~251.3 (pi * 80)
  const radius = 80;
  const circumference = Math.PI * radius;
  const progressOffset = circumference - (clamped / 100) * circumference;

  const badgeTone = !hasText
    ? 'bg-cream text-ink-muted'
    : clamped <= 28
      ? 'bg-mint text-ink'
      : clamped <= 55
        ? 'bg-sunny text-ink'
        : 'bg-coral text-ink';

  const statusText = !hasText
    ? 'Paste text to scan'
    : clamped <= 28
      ? 'Looks Human-Written'
      : clamped <= 55
        ? 'Mixed / Borderline Signals'
        : 'High AI Pattern Risk';

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-1">
        {label}
      </div>

      <div className="relative w-48 h-28 flex items-end justify-center">
        <svg viewBox="0 0 200 112" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="humanink-gauge-grad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#86CD9F" />
              <stop offset="50%" stopColor="#FFE66D" />
              <stop offset="100%" stopColor="#FF8B76" />
            </linearGradient>
          </defs>

          {/* Background track */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#242424"
            strokeWidth="22"
            strokeLinecap="round"
            opacity="0.12"
          />

          {/* Active arc */}
          {hasText && (
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              stroke="url(#humanink-gauge-grad)"
              strokeWidth="22"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={progressOffset}
              style={{ transition: 'stroke-dashoffset 0.55s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
            />
          )}

          {/* Crisp Neo-Brutalist outer rim */}
          <path
            d="M 20 100 A 80 80 0 0 1 180 100"
            fill="none"
            stroke="#242424"
            strokeWidth="2.5"
            strokeLinecap="round"
            opacity="0.35"
          />
        </svg>

        <div className="absolute bottom-1 flex flex-col items-center">
          <span className="font-heading font-bold text-3xl text-ink leading-none">
            {hasText ? `${clamped}%` : '--'}
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mt-0.5">
            AI Risk Proxy
          </span>
        </div>
      </div>

      <span
        className={`mt-2 inline-flex items-center px-3 py-1 rounded-full border-2 border-ink text-xs font-extrabold shadow-pop-sm ${badgeTone}`}
      >
        {statusText}
      </span>
    </div>
  );
};
