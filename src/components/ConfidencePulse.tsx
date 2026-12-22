import { Activity, Gauge } from 'lucide-react'
import type { HesitationLevel, TrafficLight } from '../types'
import { classNames } from '../lib/utils'
import { TrafficLightControl, TrafficLightPill } from './TrafficLight'

export interface ConfidencePulseDraft {
  accuracy: TrafficLight | null
  hesitation: HesitationLevel | null
}

const HESITATION_OPTIONS: ReadonlyArray<{ value: HesitationLevel; label: string; hint: string }> = [
  { value: 'low', label: 'Low', hint: 'Answered smoothly with little hesitation' },
  { value: 'medium', label: 'Medium', hint: 'Some pauses or self-correction' },
  { value: 'high', label: 'High', hint: 'Frequent pauses, needed lots of support' },
]

interface ConfidencePulseProps {
  value: ConfidencePulseDraft
  onChange: (next: ConfidencePulseDraft) => void
  compact?: boolean
  className?: string
}

/**
 * Compact 30-second accuracy vs. hesitation pulse.
 * Two taps capture how accurate the learner was and how much they hesitated.
 */
export function ConfidencePulse({
  value,
  onChange,
  compact = false,
  className,
}: ConfidencePulseProps) {
  const accuracyCopy =
    value.accuracy === 'green'
      ? 'Accurate and independent'
      : value.accuracy === 'yellow'
        ? 'Mostly accurate with slips'
        : value.accuracy === 'red'
          ? 'Needs modelling and support'
          : 'Rate accuracy'

  return (
    <section
      aria-label="Confidence Pulse — 30-second rubric"
      className={classNames(
        'rounded-2xl border border-line bg-input',
        compact ? 'px-3 py-2.5' : 'px-3.5 py-3',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-ink">
          <Gauge size={14} className="text-sage-strong" aria-hidden="true" />
          Confidence Pulse
          <span className="chip px-2 py-0.5 text-[10px] font-normal">30-sec rubric</span>
        </p>
        <span className="inline-flex items-center gap-1 text-[10.5px] text-ink-mute">
          <Activity size={11} aria-hidden="true" />
          accuracy vs. hesitation
        </span>
      </div>

      <div className={classNames('mt-2.5 grid gap-2.5', !compact && 'sm:grid-cols-[1fr_auto] sm:items-end')}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">
              Accuracy
            </span>
            {value.accuracy ? (
              <TrafficLightPill light={value.accuracy}>
                {value.accuracy} · {accuracyCopy}
              </TrafficLightPill>
            ) : (
              <span className="text-[11px] text-ink-mute">{accuracyCopy}</span>
            )}
          </div>
          <div className="mt-1.5">
            <TrafficLightControl
              value={value.accuracy}
              onChange={(rating) =>
                onChange({
                  ...value,
                  accuracy: value.accuracy === rating ? null : rating,
                })
              }
              label="Accuracy pulse"
            />
          </div>
        </div>

        <div>
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-mute">
            Hesitation
          </span>
          <div
            role="group"
            aria-label="Hesitation level"
            className="mt-1.5 flex flex-wrap items-center gap-1.5"
          >
            {HESITATION_OPTIONS.map((option) => {
              const active = value.hesitation === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  title={option.hint}
                  onClick={() =>
                    onChange({
                      ...value,
                      hesitation: active ? null : option.value,
                    })
                  }
                  className={classNames(
                    'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                      : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>
      <p className="mt-2 text-[10.5px] leading-snug text-ink-mute">
        Optional: both taps are saved with the session for a quick confidence snapshot — never
        changes the score.
      </p>
    </section>
  )
}
