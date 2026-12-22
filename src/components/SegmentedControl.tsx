import { useId, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

export interface SegmentedOption<T extends string> {
  id: T
  label: ReactNode
  title?: string
  disabled?: boolean
  ariaLabel?: string
  className?: string
}

interface SegmentedControlProps<T extends string> {
  value: T
  options: ReadonlyArray<SegmentedOption<T>>
  onChange: (next: T) => void
  label: string
  className?: string
  buttonClassName?: string
  /** Optional override for the shared-element morph group. */
  layoutId?: string
}

/**
 * Click-driven segmented control. The active pill is a single shared element
 * (Framer `layoutId`) that morphs between options over ~200ms; when motion is
 * disabled or reduced, it snaps instantly.
 */
export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  label,
  className,
  buttonClassName,
  layoutId,
}: SegmentedControlProps<T>) {
  const { motionEnabled } = usePreferences()
  const autoId = useId()
  const morphId = layoutId ?? `segmented-${autoId}`
  const transition = motionEnabled
    ? { duration: 0.2, ease: 'easeOut' as const }
    : { duration: 0 }

  return (
    <div role="group" aria-label={label} className={classNames('segmented', className)}>
      {options.map((option) => {
        const active = option.id === value
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            aria-label={option.ariaLabel}
            disabled={option.disabled}
            title={option.title}
            onClick={() => onChange(option.id)}
            className={classNames(
              'relative disabled:cursor-not-allowed disabled:opacity-45',
              buttonClassName,
              option.className,
            )}
          >
            {active ? (
              motionEnabled ? (
                <motion.span
                  layoutId={morphId}
                  className="segmented-indicator"
                  transition={transition}
                  aria-hidden="true"
                />
              ) : (
                <span className="segmented-indicator" aria-hidden="true" />
              )
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">{option.label}</span>
          </button>
        )
      })}
    </div>
  )
}
