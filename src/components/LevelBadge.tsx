import { CEFR_LEVELS, levelStep } from '../data/cefr'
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

/** CEFR pill with a six-step meter (A1 → C2). */
export function LevelBadge({ level, className }: LevelBadgeProps) {
  const step = levelStep(level)

  return (
    <span
      aria-label={`CEFR level ${level}`}
      className={classNames(
        'inline-flex items-center gap-1.5 rounded-full border border-line bg-sage-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-sage-strong',
        className,
      )}
    >
      {level}
      <span className="flex items-end gap-[2px]" aria-hidden="true">
        {CEFR_LEVELS.map((code, index) => (
          <span
            key={code}
            className={classNames(
              'w-[3px] rounded-full transition-colors duration-300',
              BAR_HEIGHTS[index],
              index < step ? 'bg-sage-strong' : 'bg-line-strong',
            )}
          />
        ))}
      </span>
    </span>
  )
}
