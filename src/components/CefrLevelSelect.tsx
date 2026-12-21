import { CEFR_LEVELS, LEVEL_INFO, LEVEL_LABELS } from '../data/cefr'
import type { CEFRLevel } from '../types'

interface CefrLevelSelectProps {
  id: string
  value: CEFRLevel
  onChange: (level: CEFRLevel) => void
  className?: string
  disabled?: boolean
  'aria-label'?: string
}

/**
 * Single unified CEFR selector across the 12-step scale
 * (Pre-A1 → C2) — replaces the old separate level + sub-level dropdowns.
 */
export function CefrLevelSelect({
  id,
  value,
  onChange,
  className = 'field',
  disabled,
  'aria-label': ariaLabel,
}: CefrLevelSelectProps) {
  const selected = CEFR_LEVELS.includes(value) ? value : 'A1.1'
  return (
    <select
      id={id}
      value={selected}
      onChange={(event) => onChange(event.target.value as CEFRLevel)}
      className={className}
      disabled={disabled}
      aria-label={ariaLabel}
      title={LEVEL_INFO[selected]?.canDo}
    >
      {CEFR_LEVELS.map((code) => (
        <option key={code} value={code}>
          {LEVEL_LABELS[code]}
        </option>
      ))}
    </select>
  )
}
