import { motion } from 'framer-motion'
import { getScoreBand, type ScoreBandKey } from '../data/cefr'
import { clamp, classNames } from '../lib/utils'

const BAND_STROKE: Record<ScoreBandKey, string> = {
  low: 'var(--danger)',
  developing: 'var(--warm)',
  secure: 'var(--sage-strong)',
  strong: 'var(--sage-strong)',
}

interface ScoreRingProps {
  /** 0–100 score, or null when there is no data yet */
  score: number | null
  size?: number
  strokeWidth?: number
  className?: string
}

/** Animated circular score gauge drawn with the active theme's band colour. */
export function ScoreRing({ score, size = 64, strokeWidth = 6, className }: ScoreRingProps) {
  const radius = (size - strokeWidth) / 2
  const center = size / 2
  const circumference = 2 * Math.PI * radius
  const progress = score === null ? 0 : clamp(score, 0, 100) / 100
  const stroke = score === null ? 'var(--line-strong)' : BAND_STROKE[getScoreBand(score).key]
  const rounded = score === null ? null : Math.round(score)

  return (
    <span
      role="img"
      aria-label={rounded === null ? 'No score yet' : `Average score ${rounded} percent`}
      className={classNames('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth={strokeWidth}
        />
        {rounded !== null ? (
          <motion.circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference * (1 - progress) }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          />
        ) : null}
      </svg>
      <span
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center font-display font-medium leading-none tracking-[-0.02em] text-ink"
        style={{ fontSize: Math.max(11, Math.round(size * 0.28)) }}
      >
        {rounded === null ? (
          <span className="text-ink-mute">—</span>
        ) : (
          <>
            {rounded}
            <span
              className="ml-px font-sans font-normal text-ink-mute"
              style={{ fontSize: Math.max(9, Math.round(size * 0.16)) }}
            >
              %
            </span>
          </>
        )}
      </span>
    </span>
  )
}
