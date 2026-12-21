import { CEFR_METER_BANDS, LEVEL_INFO, levelStep } from '../data/cefr'
import type { CEFRLevel } from '../types'
import { classNames } from '../lib/utils'

const BAR_HEIGHTS = [
  'h-[5px]',
  'h-[5px]',
  'h-[7px]',
  'h-[7px]',
  'h-[9px]',
  'h-[9px]',
]

interface LevelBadgeProps {
  level: CEFRLevel
  className?: string
}

/** CEFR pill with a six-band meter (A1 → C2) on the unified 12-step scale. */
export function LevelBadge({ level, className }: LevelBadgeProps) {
  const step = levelStep(level)
  const info = LEVEL_INFO[level]
  return (
    <span
      aria-label={`CEFR level ${level}${info ? ` · ${info.name}` : ''}`}
      title={info ? `${level} · ${info.name} — ${info.canDo}` : `CEFR level ${level}`}
      className={classNames(
        'inline-flex items-center gap-1.5 rounded-full border border-line bg-sage-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-sage-strong',
        className,
      )}
    >
      {level}
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {CEFR_METER_BANDS.map((code, index) => {
          const active = index < step
          return (
            <span
              key={code}
              className={classNames(
                'w-[3px] rounded-full transition-colors duration-300',
                BAR_HEIGHTS[index],
                active ? 'bg-sage-strong' : 'bg-line-strong/50',
              )}
            />
          )
        })}
      </span>
    </span>
  )
}
