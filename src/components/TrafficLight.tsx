import { useId, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { TRAFFIC_LIGHTS, type TrafficLight } from '../types'
import { TRAFFIC_LIGHT_META, type LightCounts } from '../data/subskillChecklists'
import { formatNumber } from '../lib/myanmarDigits'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

interface TrafficLightControlProps {
  value: TrafficLight | null
  onChange: (next: TrafficLight) => void
  /** Accessible name prefix — usually the sub-skill label */
  label: string
  disabled?: boolean
  className?: string
}

/**
 * 3-state matte traffic-light control. The active ring is one shared element
 * that morphs between the three lights on click (~200ms, ease-out); it snaps
 * instantly when motion is disabled or reduced.
 */
export function TrafficLightControl({
  value,
  onChange,
  label,
  disabled = false,
  className,
}: TrafficLightControlProps) {
  const { motionEnabled } = usePreferences()
  const autoId = useId()
  const indicatorId = `tl-active-${autoId}`
  const transition = motionEnabled
    ? { duration: 0.2, ease: 'easeOut' as const }
    : { duration: 0 }

  return (
    <div
      role="group"
      aria-label={`${label} traffic light`}
      className={classNames('tl-control', className)}
    >
      {TRAFFIC_LIGHTS.map((light) => {
        const meta = TRAFFIC_LIGHT_META[light]
        const active = value === light
        return (
          <button
            key={light}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            aria-label={`${label}: ${meta.label}`}
            title={`${meta.label} — ${meta.description}`}
            onClick={() => onChange(light)}
            className={classNames('tl-dot', `tl-dot-${light}`, active && 'is-active')}
          >
            {active ? (
              motionEnabled ? (
                <motion.span
                  layoutId={indicatorId}
                  className="tl-indicator"
                  transition={transition}
                  aria-hidden="true"
                />
              ) : (
                <span className="tl-indicator" aria-hidden="true" />
              )
            ) : null}
            {active ? (
              <span className="relative z-10 inline-flex">
                <Check size={11} strokeWidth={3} aria-hidden="true" />
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}

interface TrafficLightPillProps {
  light: TrafficLight
  children: ReactNode
  className?: string
}

export function TrafficLightPill({ light, children, className }: TrafficLightPillProps) {
  return (
    <span
      className={classNames('tl-pill', `tl-pill-${light}`, className)}
      title={TRAFFIC_LIGHT_META[light].description}
    >
      <span className="tl-pill-dot" aria-hidden="true" />
      {children}
    </span>
  )
}

/** Compact Green / Yellow / Red count chips used in summaries and history. */
export function TrafficLightCounts({
  counts,
  className,
  showLabels = false,
}: {
  counts: LightCounts
  className?: string
  showLabels?: boolean
}) {
  const { myanmarNumerals } = usePreferences()
  const num = (value: number | string) => formatNumber(value, myanmarNumerals)
  const items: Array<{ light: TrafficLight; count: number }> = [
    { light: 'green', count: counts.green },
    { light: 'yellow', count: counts.yellow },
    { light: 'red', count: counts.red },
  ]
  return (
    <span className={classNames('inline-flex flex-wrap items-center gap-1.5', className)}>
      {items.map(({ light, count }) => {
        const meta = TRAFFIC_LIGHT_META[light]
        return (
          <span
            key={light}
            className={classNames('tl-count', `tl-count-${light}`)}
            title={`${count} ${meta.label.toLowerCase()}`}
          >
            <span className="tl-count-dot" aria-hidden="true" />
            <span className="tabular-nums">{num(count)}</span>
            {showLabels ? <span className="font-medium">{meta.short}</span> : null}
          </span>
        )
      })}
    </span>
  )
}

/** Small visual key for the red / yellow / green scale. */
export function TrafficLightLegend({ className }: { className?: string }) {
  return (
    <div className={classNames('flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-mute', className)}>
      {TRAFFIC_LIGHTS.map((light) => {
        const meta = TRAFFIC_LIGHT_META[light]
        return (
          <span key={light} className="inline-flex items-center gap-1.5">
            <span className={classNames('tl-legend-dot', `tl-legend-dot-${light}`)} aria-hidden="true" />
            <span>
              <span className="font-medium text-ink-soft">{meta.short}</span>
              <span className="hidden sm:inline"> · {meta.label.toLowerCase()}</span>
            </span>
          </span>
        )
      })}
    </div>
  )
}
