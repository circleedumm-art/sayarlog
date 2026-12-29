import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  BatteryLow,
  Check,
  LoaderCircle,
  RotateCcw,
  Target,
  TrendingUp,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import {
  SESSION_EMOTIONS,
  type SessionEmotion,
  type SessionLog,
} from '../types'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { classNames } from '../lib/utils'

const EMOTION_ICONS: Record<SessionEmotion, LucideIcon> = {
  energized: Zap,
  steady: Activity,
  focused: Target,
  stretched: TrendingUp,
  tired: BatteryLow,
  reset: RotateCcw,
}

const copy = FEATURE_COPY.en

/**
 * Lightweight post-class emotion stamp persisted on the session record.
 * Legacy multi-card reflection data remains readable in history records.
 */
export function PostClassReflectionDeck({
  session,
  className,
}: {
  session: SessionLog
  className?: string
}) {
  const { updateSession } = useData()
  const { chime } = usePreferences()
  const [emotion, setEmotion] = useState<SessionEmotion | undefined>(session.emotion)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const requestRef = useRef(0)

  useEffect(() => {
    setEmotion(session.emotion)
  }, [session.emotion])

  const persist = async (next: SessionEmotion | undefined) => {
    const requestId = ++requestRef.current
    setSaveState('saving')
    try {
      await updateSession(session.id, { emotion: next })
      if (requestId !== requestRef.current) return
      setSaveState('saved')
      chime('check')
    } catch {
      if (requestId !== requestRef.current) return
      setSaveState('error')
    }
  }

  const handleSelect = (value: SessionEmotion) => {
    const next = emotion === value ? undefined : value
    setEmotion(next)
    void persist(next)
  }

  return (
    <section
      className={classNames(
        'rounded-[22px] border border-line bg-[var(--glass)] p-4',
        className,
      )}
      aria-label={copy.emotion.title}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">{copy.emotion.title}</p>
          <p className="mt-0.5 text-[11px] text-ink-mute">{copy.emotion.hint}</p>
        </div>
        <span
          className="text-[10.5px] text-ink-mute font-myanmar my-safe"
          title={MY_COPY.features.emotion.title}
        >
          {MY_COPY.features.emotion.hint}
        </span>
      </div>

      <div role="group" aria-label={copy.emotion.title} className="mt-2.5 flex flex-wrap gap-1.5">
        {SESSION_EMOTIONS.map((value) => {
          const Icon = EMOTION_ICONS[value]
          const active = emotion === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={active}
              data-emotion={value}
              onClick={() => handleSelect(value)}
              className={classNames(
                'vibe-chip',
                active && 'is-active',
              )}
            >
              <Icon size={12} aria-hidden="true" />
              {copy.emotion.labels[value]}
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex min-h-[1.15rem] flex-wrap items-center gap-1.5 text-[11px]" aria-live="polite">
        {saveState === 'saving' ? (
          <>
            <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
            <span className="text-ink-mute">{copy.emotion.saving}</span>
          </>
        ) : saveState === 'saved' ? (
          <>
            <Check size={12} className="text-sage-strong" aria-hidden="true" />
            <span className="text-sage-strong">{copy.emotion.saved}</span>
          </>
        ) : saveState === 'error' ? (
          <span role="alert" className="text-danger">
            {copy.emotion.saveError}
          </span>
        ) : (
          <span className="text-ink-mute">{copy.emotion.optional}</span>
        )}
      </div>
    </section>
  )
}
