import { useRef, useState } from 'react'
import { AnimatePresence, motion, type PanInfo } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Flame,
  GripHorizontal,
  Leaf,
  LoaderCircle,
  Save,
  Sparkles,
  Target,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { SessionLog, SessionReflection, VibeStamp } from '../types'
import { REFLECTION_COPY, SHARE_LANG_LABELS, type ShareLang } from '../lib/i18n'
import { usePreferences } from '../lib/preferences'
import {
  normalizeReflection,
  REFLECTION_PROMPT_KEYS,
  VIBE_STAMP_IDS,
  type ReflectionPromptKey,
} from '../lib/reflection'
import { useData } from '../lib/store'
import { classNames, formatDate } from '../lib/utils'
import { SegmentedControl } from './SegmentedControl'

const VIBE_ICONS: Record<VibeStamp, LucideIcon> = {
  'in-the-zone': Target,
  breakthrough: Sparkles,
  'gentle-reset': Leaf,
  'high-energy': Flame,
  'deep-drill': Zap,
}

async function copyTextToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.position = 'fixed'
  area.style.opacity = '0'
  document.body.appendChild(area)
  area.select()
  const copied = document.execCommand('copy')
  area.remove()
  if (!copied) throw new Error('Clipboard unavailable')
}

function buildReflectionRecap(
  session: SessionLog,
  reflection: SessionReflection,
  lang: ShareLang,
): string {
  const copy = REFLECTION_COPY[lang]
  const lines = [`${copy.recapTitle} — ${formatDate(session.date)}`]
  if (session.lessonTopic) lines.push(`${copy.recapTopic}: ${session.lessonTopic}`)
  if (reflection.vibe) lines.push(`${copy.recapVibe}: ${copy.vibeLabels[reflection.vibe]}`)
  REFLECTION_PROMPT_KEYS.forEach((key) => {
    const value = reflection[key]?.trim()
    if (value) lines.push(`${copy.prompts[key].title}: ${value}`)
  })
  if (lines.length === 1) lines.push(copy.recapEmpty)
  return lines.join('\n')
}

/**
 * Optional post-class reflection deck persisted on the session record:
 * one-tap teacher vibe stamps, a three-card flip/swipe prompt deck and a
 * one-tap English or Burmese recap copy button.
 */
export function PostClassReflectionDeck({
  session,
  className,
}: {
  session: SessionLog
  className?: string
}) {
  const { updateSession } = useData()
  const { motionEnabled, chime } = usePreferences()
  const [lang, setLang] = useState<ShareLang>('en')
  const copy = REFLECTION_COPY[lang]

  const [reflection, setReflection] = useState<SessionReflection>(() => session.reflection ?? {})
  const [dirty, setDirty] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [copiedLang, setCopiedLang] = useState<ShareLang | null>(null)
  const [copyError, setCopyError] = useState<string | null>(null)
  const [cardIndex, setCardIndex] = useState(0)
  const [direction, setDirection] = useState(1)
  const requestRef = useRef(0)

  const persist = async (next: SessionReflection) => {
    const requestId = ++requestRef.current
    const normalized = normalizeReflection(next)
    setSaveState('saving')
    try {
      await updateSession(session.id, { reflection: normalized })
      if (requestId !== requestRef.current) return
      setReflection(normalized ?? {})
      setDirty(false)
      setSaveState('saved')
      chime('check')
    } catch {
      if (requestId !== requestRef.current) return
      setSaveState('error')
    }
  }

  const handleVibe = (vibe: VibeStamp) => {
    const next: SessionReflection = {
      ...reflection,
      vibe: reflection.vibe === vibe ? undefined : vibe,
    }
    setReflection(next)
    setDirty(false)
    void persist(next)
  }

  const handleFieldChange = (key: ReflectionPromptKey, value: string) => {
    requestRef.current += 1
    setReflection((previous) => ({ ...previous, [key]: value }))
    setDirty(true)
    setSaveState('idle')
  }

  const goToCard = (nextIndex: number) => {
    const maxIndex = REFLECTION_PROMPT_KEYS.length - 1
    const clamped = Math.max(0, Math.min(maxIndex, nextIndex))
    if (clamped === cardIndex) return
    setDirection(clamped > cardIndex ? 1 : -1)
    setCardIndex(clamped)
  }

  const handleCardDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    if (info.offset.x <= -54) goToCard(cardIndex + 1)
    else if (info.offset.x >= 54) goToCard(cardIndex - 1)
  }

  const handleCopy = async (targetLang: ShareLang) => {
    setCopyError(null)
    try {
      await copyTextToClipboard(buildReflectionRecap(session, reflection, targetLang))
      setCopiedLang(targetLang)
      chime('check')
      window.setTimeout(() => {
        setCopiedLang((current) => (current === targetLang ? null : current))
      }, 2400)
    } catch {
      setCopyError(REFLECTION_COPY[targetLang].copyFailed)
    }
  }

  const cardKey = REFLECTION_PROMPT_KEYS[cardIndex] ?? REFLECTION_PROMPT_KEYS[0]
  const prompt = copy.prompts[cardKey]
  const isBurmese = lang === 'my'
  const cardCount = REFLECTION_PROMPT_KEYS.length

  return (
    <section
      className={classNames(
        'rounded-[22px] border border-line bg-[var(--glass)] p-4',
        className,
      )}
      aria-label={copy.title}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-[var(--chip-bg)] text-[var(--accent-secondary)]">
            <Sparkles size={16} aria-hidden="true" />
          </span>
          <div>
            <p className={classNames('eyebrow', isBurmese && 'font-myanmar my-safe')}>
              {copy.eyebrow}
            </p>
            <h3
              className={classNames(
                'font-display text-[18px] font-medium leading-tight text-ink',
                isBurmese && 'font-myanmar my-safe',
              )}
            >
              {copy.title}
            </h3>
            <p
              className={classNames(
                'mt-1 max-w-xl text-[12px] leading-relaxed text-ink-soft',
                isBurmese && 'font-myanmar my-safe',
              )}
            >
              {copy.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="text-[10px] uppercase tracking-[0.14em] text-ink-mute">
            {copy.langLabel}
          </span>
          <SegmentedControl<ShareLang>
            layoutId={`reflection-lang-${session.id}`}
            label={copy.langLabel}
            className="w-auto"
            value={lang}
            onChange={(nextLang) => {
              setLang(nextLang)
              setCopyError(null)
            }}
            options={(['en', 'my'] as ShareLang[]).map((option) => ({
              id: option,
              label: SHARE_LANG_LABELS[option],
              className: classNames(
                'px-2.5 py-1 text-[11px]',
                option === 'my' && 'font-myanmar',
              ),
            }))}
          />
        </div>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={classNames('detail-label', isBurmese && 'font-myanmar my-safe')}>
            {copy.vibeLabel}
          </p>
          <span className={classNames('text-[10.5px] text-ink-mute', isBurmese && 'font-myanmar')}>
            {copy.vibeHint}
          </span>
        </div>
        <div
          role="group"
          aria-label={copy.vibeLabel}
          className="mt-2 flex flex-wrap gap-1.5"
        >
          {VIBE_STAMP_IDS.map((vibe) => {
            const Icon = VIBE_ICONS[vibe]
            const active = reflection.vibe === vibe
            return (
              <button
                key={vibe}
                type="button"
                aria-pressed={active}
                data-vibe={vibe}
                onClick={() => handleVibe(vibe)}
                className={classNames(
                  'vibe-chip',
                  isBurmese && 'font-myanmar my-safe',
                )}
              >
                <Icon size={12} aria-hidden="true" />
                {copy.vibeLabels[vibe]}
              </button>
            )
          })}
        </div>
        {reflection.vibe ? (
          <button
            type="button"
            onClick={() => handleVibe(reflection.vibe as VibeStamp)}
            className={classNames(
              'mt-1.5 text-[10.5px] text-ink-mute underline-offset-2 hover:text-ink hover:underline',
              isBurmese && 'font-myanmar',
            )}
          >
            {copy.clearVibe}
          </button>
        ) : null}
        <div
          className="mt-2 flex min-h-[1.15rem] flex-wrap items-center gap-1.5 text-[11px]"
          aria-live="polite"
        >
          {saveState === 'saving' ? (
            <>
              <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
              <span className={classNames('text-ink-mute', isBurmese && 'font-myanmar')}>
                {copy.saving}
              </span>
            </>
          ) : saveState === 'saved' && !dirty ? (
            <>
              <Check size={12} className="text-sage-strong" aria-hidden="true" />
              <span className={classNames('text-sage-strong', isBurmese && 'font-myanmar')}>
                {copy.saved}
              </span>
            </>
          ) : saveState === 'error' ? (
            <span
              role="alert"
              className={classNames('text-danger', isBurmese && 'font-myanmar')}
            >
              {copy.saveError}
            </span>
          ) : (
            <span className={classNames('text-ink-mute', isBurmese && 'font-myanmar')}>
              {copy.optionalNote}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className={classNames('detail-label', isBurmese && 'font-myanmar my-safe')}>
            {copy.cardsLabel}
          </p>
          <span
            className={classNames(
              'text-[10.5px] font-medium text-ink-mute tabular-nums',
              isBurmese && 'font-myanmar',
            )}
          >
            {copy.cardCounter(cardIndex + 1, cardCount)}
          </span>
        </div>

        <div className="relative mt-2 [perspective:1100px]">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={cardKey}
              initial={
                motionEnabled
                  ? { opacity: 0, x: direction * 34, rotateY: direction * -9 }
                  : false
              }
              animate={{ opacity: 1, x: 0, rotateY: 0 }}
              exit={
                motionEnabled
                  ? { opacity: 0, x: direction * -34, rotateY: direction * 9 }
                  : { opacity: 0 }
              }
              transition={{ duration: motionEnabled ? 0.24 : 0, ease: 'easeOut' }}
              className="reflection-card p-4"
            >
              <motion.div
                drag={motionEnabled ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.16}
                dragSnapToOrigin
                onDragEnd={handleCardDragEnd}
                className={classNames(
                  'flex touch-pan-y items-start gap-2.5',
                  motionEnabled && 'cursor-grab active:cursor-grabbing',
                )}
                title={copy.flipHint}
              >
                <span
                  className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--accent-secondary-border)] bg-[var(--accent-secondary-soft)] text-[11px] font-semibold tabular-nums text-ink-soft"
                  aria-hidden="true"
                >
                  {String(cardIndex + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={classNames(
                      'text-[13.5px] font-semibold leading-snug text-ink',
                      isBurmese && 'font-myanmar my-safe',
                    )}
                  >
                    {prompt.title}
                  </p>
                  <p
                    className={classNames(
                      'mt-0.5 text-[11.5px] leading-snug text-ink-mute',
                      isBurmese && 'font-myanmar my-safe',
                    )}
                  >
                    {prompt.hint}
                  </p>
                </div>
                {motionEnabled ? (
                  <GripHorizontal
                    size={15}
                    className="mt-1 shrink-0 text-ink-mute"
                    aria-hidden="true"
                  />
                ) : null}
              </motion.div>

              <textarea
                value={reflection[cardKey] ?? ''}
                onChange={(event) => handleFieldChange(cardKey, event.target.value)}
                placeholder={prompt.placeholder}
                rows={3}
                maxLength={800}
                aria-label={prompt.title}
                className={classNames(
                  'field mt-3 w-full resize-y text-[12.5px] leading-relaxed',
                  isBurmese && 'font-myanmar my-safe',
                )}
              />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {REFLECTION_PROMPT_KEYS.map((key, index) => (
              <button
                key={key}
                type="button"
                onClick={() => goToCard(index)}
                aria-label={copy.cardCounter(index + 1, cardCount)}
                aria-current={index === cardIndex ? 'true' : undefined}
                className="reflection-dot"
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => goToCard(cardIndex - 1)}
              disabled={cardIndex === 0}
              className={classNames(
                'btn btn-ghost px-2.5 py-1.5 text-[11.5px]',
                isBurmese && 'font-myanmar',
              )}
            >
              <ArrowLeft size={13} aria-hidden="true" />
              {copy.prevCard}
            </button>
            <button
              type="button"
              onClick={() => goToCard(cardIndex + 1)}
              disabled={cardIndex === cardCount - 1}
              className={classNames(
                'btn btn-ghost px-2.5 py-1.5 text-[11.5px]',
                isBurmese && 'font-myanmar',
              )}
            >
              {copy.nextCard}
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>
        </div>
        {motionEnabled ? (
          <p
            className={classNames(
              'mt-1.5 text-center text-[10.5px] text-ink-mute',
              isBurmese && 'font-myanmar',
            )}
          >
            {copy.flipHint}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
        <button
          type="button"
          onClick={() => void persist(reflection)}
          disabled={saveState === 'saving'}
          className={classNames('btn btn-primary px-3 py-1.5 text-[12px]')}
        >
          {saveState === 'saving' ? (
            <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
          ) : (
            <Save size={13} aria-hidden="true" />
          )}
          <span className={classNames(isBurmese && 'font-myanmar')}>
            {saveState === 'saving' ? copy.saving : copy.save}
          </span>
        </button>
        <button
          type="button"
          onClick={() => void handleCopy('en')}
          className="btn btn-soft px-3 py-1.5 text-[12px]"
        >
          {copiedLang === 'en' ? (
            <Check size={13} aria-hidden="true" />
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
          {copiedLang === 'en'
            ? REFLECTION_COPY.en.copied
            : `${REFLECTION_COPY.en.copyRecap} · EN`}
        </button>
        <button
          type="button"
          onClick={() => void handleCopy('my')}
          className="btn btn-soft px-3 py-1.5 text-[12px] font-myanmar my-safe"
        >
          {copiedLang === 'my' ? (
            <Check size={13} aria-hidden="true" />
          ) : (
            <Copy size={13} aria-hidden="true" />
          )}
          {copiedLang === 'my'
            ? REFLECTION_COPY.my.copied
            : `${REFLECTION_COPY.my.copyRecap} · ${SHARE_LANG_LABELS.my}`}
        </button>
      </div>
      {copyError ? (
        <p role="alert" className="mt-2 text-[11.5px] leading-relaxed text-danger">
          {copyError}
        </p>
      ) : null}
    </section>
  )
}
