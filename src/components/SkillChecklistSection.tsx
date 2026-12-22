import { useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Flag, Plus, RotateCcw, X } from 'lucide-react'
import type { Skill } from '../types'
import { BAND_CLASS, getScoreBand } from '../data/cefr'
import {
  CEFR_SUGGESTIONS,
  createCustomDraftItem,
  createSuggestionDraft,
  draftSkillSummary,
  type SubskillBand,
  type SubskillDraftItem,
} from '../data/subskillChecklists'
import { getAssessmentSubskill, type CambridgeFocus } from '../lib/assessmentChecklist'
import { skillStyle } from '../data/skills'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'
import { OverflowMenu } from './OverflowMenu'
import { SkillIcon } from './SkillIcon'
import { TrafficLightControl } from './TrafficLight'

const FOCUS_LABELS: Record<CambridgeFocus, string> = {
  communicative: 'Communicative',
  discourse: 'Discourse',
  pronunciation: 'Pronunciation',
  'language-control': 'Language control',
}

interface SkillChecklistSectionProps {
  skill: Skill
  band: SubskillBand
  items: SubskillDraftItem[]
  /** Per-skill percentage from checked & rated items, or null when none rated */
  percentage: number | null
  /** Functional update so rapid taps on several items never overwrite each other */
  onChange: (update: (items: SubskillDraftItem[]) => SubskillDraftItem[]) => void
  onReset: () => void
  /** Tier 3 diagnostic ids quick-checked during this session draft */
  checkedDiagnosticIds?: string[]
  /** Tier 3 diagnostic ids flagged to revisit / show in reports */
  flaggedDiagnosticIds?: string[]
  onToggleDiagnosticCheck?: (id: string) => void
  onToggleDiagnosticFlag?: (id: string) => void
  /** Append a diagnostic line to the session reflection notes */
  onAddReflection?: (text: string) => void
}

export function SkillChecklistSection({
  skill,
  band,
  items,
  percentage,
  onChange,
  onReset,
  checkedDiagnosticIds = [],
  flaggedDiagnosticIds = [],
  onToggleDiagnosticCheck,
  onToggleDiagnosticFlag,
  onAddReflection,
}: SkillChecklistSectionProps) {
  const { motionEnabled } = usePreferences()
  const [customPrompt, setCustomPrompt] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const summary = draftSkillSummary(items)
  const suggestions = CEFR_SUGGESTIONS[skill][band]
  const scoreBand = percentage === null ? null : getScoreBand(percentage)
  const morphTransition = { duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' as const }
  const checkedItems = items.filter((item) => item.checked)

  const toggleItem = (id: string) => {
    onChange((current) =>
      current.map((item) => (item.id === id ? { ...item, checked: !item.checked } : item)),
    )
  }

  const rateItem = (id: string, light: NonNullable<SubskillDraftItem['rating']>) => {
    onChange((current) =>
      current.map((item) => (item.id === id ? { ...item, checked: true, rating: light } : item)),
    )
  }

  const removeItem = (id: string) => {
    onChange((current) => current.filter((item) => item.id !== id))
  }

  const toggleExpanded = (id: string) => {
    setExpandedIds((current) => ({ ...current, [id]: !current[id] }))
  }

  const addSuggestion = (index: number) => {
    const suggestion = suggestions[index]
    if (!suggestion) return
    onChange((current) =>
      current.some((item) => item.id === suggestion.id)
        ? current
        : [...current, createSuggestionDraft(suggestion)],
    )
  }

  const addCustom = () => {
    const item = createCustomDraftItem(skill, customPrompt)
    if (!item) return
    onChange((current) => [...current, item])
    setCustomPrompt('')
  }

  const handleCustomKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      addCustom()
    }
  }

  const renderDiagnostics = (item: SubskillDraftItem) => {
    const assessment = getAssessmentSubskill(item.id)
    const diagnostics = assessment?.tier3Checks ?? []
    if (diagnostics.length === 0) return null
    const expanded = expandedIds[item.id] === true
    const flagged = diagnostics.filter((check) => flaggedDiagnosticIds.includes(check.id))
    return (
      <>
        <button
          type="button"
          onClick={() => toggleExpanded(item.id)}
          aria-expanded={expanded}
          className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-line bg-glass px-2 py-0.5 text-[10.5px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
        >
          <ChevronDown
            size={11}
            aria-hidden="true"
            className={classNames('transition-transform duration-200', expanded && 'rotate-180')}
          />
          {expanded ? 'Hide diagnostic checks' : `Tier 3 diagnostics · ${diagnostics.length}`}
          {flagged.length > 0 ? (
            <span className="ml-0.5 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9.5px] text-[var(--warm)]">
              {flagged.length} flagged
            </span>
          ) : null}
        </button>
        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.div
              key="diagnostics"
              initial={motionEnabled ? { opacity: 0, height: 0 } : false}
              animate={{ opacity: 1, height: 'auto' }}
              exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
              transition={morphTransition}
              className="overflow-hidden"
            >
              <div className="mt-2 rounded-xl border border-dashed border-line bg-glass px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                    Tier 3 · Cambridge diagnostic checks
                  </p>
                  {flagged.length > 0 && onAddReflection ? (
                    <button
                      type="button"
                      onClick={() =>
                        onAddReflection(
                          flagged
                            .map((check) => `• ${check.labelEn} (${FOCUS_LABELS[check.cambridgeFocus]})`)
                            .join('\n'),
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-line bg-input px-2 py-0.5 text-[10.5px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
                    >
                      <Plus size={10} aria-hidden="true" />
                      Add flagged ({flagged.length}) to reflection
                    </button>
                  ) : null}
                </div>
                <ul className="mt-1.5 space-y-1.5">
                  {diagnostics.map((check) => {
                    const isChecked = checkedDiagnosticIds.includes(check.id)
                    const isFlagged = flaggedDiagnosticIds.includes(check.id)
                    return (
                      <li
                        key={check.id}
                        className={classNames(
                          'rounded-lg border px-2 py-1.5 transition-colors duration-200',
                          isFlagged
                            ? 'border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] bg-amber-soft/30'
                            : 'border-line bg-input',
                        )}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-1.5">
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] leading-snug text-ink">{check.labelEn}</p>
                            <span className="chip mt-1 px-1.5 py-0.5 text-[9.5px]">
                              {FOCUS_LABELS[check.cambridgeFocus]}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            {onToggleDiagnosticCheck ? (
                              <button
                                type="button"
                                aria-pressed={isChecked}
                                aria-label={
                                  isChecked
                                    ? `Uncheck ${check.labelEn}`
                                    : `Quick-check ${check.labelEn}`
                                }
                                title={isChecked ? 'Checked — tap to undo' : 'Quick-check this diagnostic'}
                                onClick={() => onToggleDiagnosticCheck(check.id)}
                                className={classNames(
                                  'inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors duration-150',
                                  isChecked
                                    ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                                    : 'border-line bg-glass text-ink-mute hover:border-sage hover:text-sage-strong',
                                )}
                              >
                                <Check size={11} aria-hidden="true" />
                              </button>
                            ) : null}
                            {onToggleDiagnosticFlag ? (
                              <button
                                type="button"
                                aria-pressed={isFlagged}
                                aria-label={
                                  isFlagged
                                    ? `Unflag ${check.labelEn}`
                                    : `Flag ${check.labelEn} for follow-up`
                                }
                                title={isFlagged ? 'Flagged — tap to undo' : 'Flag for follow-up / reports'}
                                onClick={() => onToggleDiagnosticFlag(check.id)}
                                className={classNames(
                                  'inline-flex h-6 w-6 items-center justify-center rounded-full border transition-colors duration-150',
                                  isFlagged
                                    ? 'border-[color-mix(in_srgb,var(--amber)_55%,var(--line))] bg-amber-soft text-[var(--warm)]'
                                    : 'border-line bg-glass text-ink-mute hover:border-[color-mix(in_srgb,var(--amber)_55%,var(--line))] hover:text-[var(--warm)]',
                                )}
                              >
                                <Flag size={11} aria-hidden="true" />
                              </button>
                            ) : null}
                            {onAddReflection ? (
                              <button
                                type="button"
                                aria-label={`Add ${check.labelEn} to reflection`}
                                title="Add to reflection notes"
                                onClick={() => onAddReflection(`• ${check.labelEn}`)}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors duration-150 hover:border-sage hover:text-sage-strong"
                              >
                                <Plus size={11} aria-hidden="true" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </>
    )
  }

  const renderItem = (item: SubskillDraftItem) => {
    const unrated = item.checked && item.rating === null
    return (
      <motion.li
        key={item.id}
        layout={motionEnabled}
        transition={morphTransition}
        className={classNames(
          'rounded-2xl border px-3 py-2.5 transition-colors duration-200',
          item.checked
            ? 'border-line bg-input'
            : 'border-dashed border-line bg-transparent opacity-70',
        )}
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.checked}
            aria-label={
              item.checked
                ? `Exclude ${item.label} from this session`
                : `Include ${item.label} in this session`
            }
            onClick={() => toggleItem(item.id)}
            style={
              item.checked ? { background: 'var(--skill-color)', color: 'var(--on-sage)' } : undefined
            }
            className={classNames(
              'mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-colors duration-200',
              item.checked
                ? 'border-transparent'
                : 'border-line-strong bg-input text-transparent hover:border-sage',
            )}
          >
            <Check size={12} strokeWidth={3} aria-hidden="true" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-[13px] font-medium leading-snug text-ink">{item.label}</span>
              {item.origin !== 'core' ? (
                <span className="chip px-1.5 py-0.5 text-[10px]">
                  {item.origin === 'cefr' ? 'CEFR swap' : 'Custom'}
                </span>
              ) : null}
              {unrated ? (
                <span className="text-[10.5px] text-ink-mute">
                  Unrated — tap a light to count it
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-[12px] leading-snug text-ink-soft">{item.prompt}</p>
            <p className="mt-1 text-[11px] leading-snug text-ink-mute">{item.guidance}</p>
            {renderDiagnostics(item)}
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <TrafficLightControl
              value={item.checked ? item.rating : null}
              onChange={(light) => rateItem(item.id, light)}
              label={item.label}
            />
            {item.origin !== 'core' ? (
              <button
                type="button"
                onClick={() => removeItem(item.id)}
                aria-label={`Remove ${item.label} from this session`}
                title="Remove this custom item"
                className="rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={12} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </motion.li>
    )
  }

  return (
    <section
      aria-labelledby={`checklist-heading-${skill}`}
      data-skill={skill}
      style={skillStyle(skill)}
      className="rounded-[24px] border border-line bg-[var(--chip-bg)] p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="skill-tile mt-0.5 h-9 w-9" data-skill={skill}>
            <SkillIcon skill={skill} size={16} />
          </span>
          <div className="min-w-0">
            <h3
              id={`checklist-heading-${skill}`}
              className="font-display text-[19px] font-medium leading-tight text-ink"
            >
              {skill}
            </h3>
            <p className="mt-0.5 text-[11px] leading-snug text-ink-mute">
              Tier 2 · CEFR {band} guidance · {summary.ratedCount} of {summary.checkedCount}{' '}
              checked {summary.checkedCount === 1 ? 'sub-skill' : 'sub-skills'} rated
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {scoreBand ? (
            <span className={`band ${BAND_CLASS[scoreBand.key]}`} title={scoreBand.note}>
              {scoreBand.label}
            </span>
          ) : (
            <span className="band border-dashed border-line-strong bg-transparent text-ink-mute">
              Not rated yet
            </span>
          )}
          <OverflowMenu label={`${skill} checklist options`} buttonLabel="Options">
            {(close) => (
              <button
                type="button"
                onClick={() => {
                  onReset()
                  close()
                }}
                title={`Reset ${skill} to the default ${band} checklist`}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft hover:bg-[var(--chip-bg)] hover:text-ink"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reset checklist
              </button>
            )}
          </OverflowMenu>
        </div>
      </div>

      <motion.ul layout={motionEnabled} transition={morphTransition} className="mt-3.5 space-y-2">
        {items.length > 0 ? (
          items.map(renderItem)
        ) : (
          <li className="rounded-2xl border border-dashed border-line px-3 py-3 text-[12px] text-ink-mute">
            No sub-skills yet — use “CEFR suggestions” below to add one.
          </li>
        )}
      </motion.ul>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[10.5px] text-ink-mute">
          {checkedItems.length === 0
            ? 'Rate a sub-skill to select it for this session.'
            : `${checkedItems.length} of ${items.length} sub-skills selected.`}
        </span>
        <button
          type="button"
          onClick={() => setShowSuggestions((value) => !value)}
          aria-expanded={showSuggestions}
          className="btn btn-ghost px-2.5 py-1.5 text-[11.5px]"
        >
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={classNames(
              'transition-transform duration-200',
              showSuggestions && 'rotate-180',
            )}
          />
          {showSuggestions ? 'Hide CEFR suggestions' : `CEFR suggestions · ${band}`}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {showSuggestions ? (
          <motion.div
            key="suggestions"
            initial={motionEnabled ? { opacity: 0, height: 0 } : false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={motionEnabled ? { opacity: 0, height: 0 } : { opacity: 0 }}
            transition={morphTransition}
            className="overflow-hidden"
          >
            <div className="mt-3 rounded-2xl border border-dashed border-line px-3 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                  Swap in CEFR suggestions · {band}
                </span>
                {suggestions.map((suggestion, index) => {
                  const added = items.some((item) => item.id === suggestion.id)
                  return (
                    <button
                      key={suggestion.id}
                      type="button"
                      disabled={added}
                      aria-label={
                        added
                          ? `${suggestion.label} already added`
                          : `Swap in ${suggestion.label}: ${suggestion.prompt}`
                      }
                      title={suggestion.prompt}
                      onClick={() => addSuggestion(index)}
                      className={classNames(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition-colors duration-200',
                        added
                          ? 'border-line text-ink-mute opacity-60'
                          : 'border-line bg-input text-ink-soft hover:border-sage hover:text-sage-strong',
                      )}
                    >
                      {added ? (
                        <Check size={11} aria-hidden="true" />
                      ) : (
                        <Plus size={11} aria-hidden="true" />
                      )}
                      {suggestion.label}
                    </button>
                  )
                })}
              </div>

              <div className="mt-2.5 flex items-center gap-2">
                <label htmlFor={`custom-prompt-${skill}`} className="sr-only">
                  Custom sub-skill prompt for {skill}
                </label>
                <input
                  id={`custom-prompt-${skill}`}
                  value={customPrompt}
                  onChange={(event) => setCustomPrompt(event.target.value)}
                  onKeyDown={handleCustomKeyDown}
                  placeholder={`Add a custom sub-skill prompt for ${skill}…`}
                  className="field min-w-0 flex-1 py-2 text-[12.5px]"
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={addCustom}
                  disabled={!customPrompt.trim()}
                  className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
                >
                  <Plus size={13} aria-hidden="true" />
                  Add
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  )
}
