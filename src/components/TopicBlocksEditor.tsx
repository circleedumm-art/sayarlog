import { useState } from 'react'
import { BookOpen, Check, Plus, Sparkles, Trash2 } from 'lucide-react'
import {
  CEFR_LEVELS,
  SKILLS,
  type CEFRLevel,
  type BankEntry,
  type SessionTopicBlock,
  type Skill,
} from '../types'
import { bankEntryInsertText } from '../data/knowledgeBanks'
import { suggestedActivities } from '../data/classActivities'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { classNames } from '../lib/utils'
import { KnowledgeBankPicker } from './KnowledgeBankManager'

const copy = FEATURE_COPY.en.topics

function nextBlockId(): string {
  return `topic-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function appendLine(current: string, addition: string): string {
  const trimmedAddition = addition.trim()
  if (!trimmedAddition) return current
  return current.trim() ? `${current.trimEnd()}\n${trimmedAddition}` : trimmedAddition
}

export function emptyTopicBlock(defaultSkill?: Skill, defaultCefr?: CEFRLevel): SessionTopicBlock {
  return {
    id: nextBlockId(),
    title: '',
    focus: '',
    notes: '',
    ...(defaultSkill ? { skill: defaultSkill } : {}),
    ...(defaultCefr ? { cefr: defaultCefr } : {}),
  }
}

/**
 * Unlimited teaching-topic blocks per session, each with a title, focus,
 * notes, optional skill/CEFR filter, CEFR/skill-filtered suggested activities
 * and a knowledge-bank picker for 1-tap insertion.
 */
export function TopicBlocksEditor({
  blocks,
  onChange,
  defaultSkill,
  defaultCefr,
}: {
  blocks: SessionTopicBlock[]
  onChange: (blocks: SessionTopicBlock[]) => void
  defaultSkill?: Skill
  defaultCefr: CEFRLevel
}) {
  const [inserted, setInserted] = useState<string | null>(null)

  const updateBlock = (id: string, patch: Partial<SessionTopicBlock>) => {
    onChange(blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)))
  }

  const addBlock = () => {
    onChange([...blocks, emptyTopicBlock(defaultSkill, defaultCefr)])
  }

  const removeBlock = (id: string) => {
    onChange(blocks.filter((block) => block.id !== id))
  }

  const flashInserted = (message: string) => {
    setInserted(message)
    window.setTimeout(() => {
      setInserted((current) => (current === message ? null : current))
    }, 1600)
  }

  const insertActivity = (block: SessionTopicBlock, activityTitle: string, activityFocus: string, activityNotes: string, skill: Skill, band: CEFRLevel) => {
    const hasTitle = block.title.trim().length > 0
    const nextTitle = hasTitle ? block.title : activityTitle
    const nextFocus = block.focus.trim() ? block.focus : activityFocus
    const nextNotes = hasTitle
      ? appendLine(block.notes, `${activityTitle} — ${activityFocus}`)
      : appendLine(block.notes, activityNotes)
    updateBlock(block.id, {
      title: nextTitle,
      focus: nextFocus,
      notes: nextNotes,
      skill,
      cefr: band,
    })
    flashInserted(`${copy.inserted}: ${activityTitle}`)
  }

  const insertBankEntry = (block: SessionTopicBlock, entry: BankEntry) => {
    const text = bankEntryInsertText(entry)
    updateBlock(block.id, {
      title: block.title.trim() ? block.title : text.title,
      focus: block.focus.trim() ? block.focus : text.focus,
      notes: block.title.trim() ? appendLine(block.notes, text.notes || text.focus) : appendLine(block.notes, text.notes),
      ...(entry.bank === 'lexical' && entry.skill ? { skill: entry.skill } : {}),
      cefr: entry.cefr,
    })
    flashInserted(`${copy.inserted}: ${text.title}`)
  }

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-line bg-input p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <BookOpen size={14} className="text-sage-strong" aria-hidden="true" />
            {copy.title}
          </p>
          <p className="mt-0.5 max-w-xl text-[11.5px] leading-relaxed text-ink-mute">
            {copy.hint}
          </p>
          <p lang="my" className="font-myanmar my-safe mt-0.5 text-[10.5px] leading-relaxed text-ink-mute">
            {MY_COPY.features.topics.hint}
          </p>
        </div>
        <button type="button" onClick={addBlock} className="btn btn-soft px-2.5 py-1.5 text-[11.5px]">
          <Plus size={12} aria-hidden="true" />
          {copy.addBlock}
        </button>
      </div>

      {inserted ? (
        <p role="status" className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-2.5 py-1 text-[11px] font-medium text-sage-strong">
          <Check size={11} aria-hidden="true" />
          {inserted}
        </p>
      ) : null}

      {blocks.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-4 text-center text-[12px] text-ink-mute">
          {copy.empty}
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {blocks.map((block, index) => {
            const activityLevel = block.cefr ?? defaultCefr
            const activities = suggestedActivities(activityLevel, block.skill ?? defaultSkill)
            const blockLabel = `topic-block-${index + 1}`
            return (
              <li key={block.id} className="rounded-2xl border border-line bg-[var(--chip-bg)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                    {index === 0 ? copy.primaryLabel : `${copy.title} ${index + 1}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeBlock(block.id)}
                    aria-label={`${copy.removeBlock} topic ${index + 1}`}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-input px-2 py-0.5 text-[10.5px] font-medium text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                  >
                    <Trash2 size={11} aria-hidden="true" />
                    {copy.removeBlock}
                  </button>
                </div>

                <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                  <label className="block text-[11.5px] font-medium text-ink-soft sm:col-span-2">
                    <span className="mb-1 block">{copy.blockTitle}</span>
                    <input
                      id={`${blockLabel}-title`}
                      value={block.title}
                      onChange={(event) => updateBlock(block.id, { title: event.target.value })}
                      placeholder={copy.blockTitlePlaceholder}
                      className="field py-2 text-[12.5px]"
                      autoComplete="off"
                    />
                  </label>
                  <label className="block text-[11.5px] font-medium text-ink-soft">
                    <span className="mb-1 block">{copy.focus}</span>
                    <input
                      value={block.focus}
                      onChange={(event) => updateBlock(block.id, { focus: event.target.value })}
                      placeholder={copy.focusPlaceholder}
                      className="field py-2 text-[12.5px]"
                      autoComplete="off"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-[11.5px] font-medium text-ink-soft">
                      <span className="mb-1 block">{copy.skill}</span>
                      <select
                        value={block.skill ?? ''}
                        onChange={(event) =>
                          updateBlock(block.id, {
                            skill: event.target.value
                              ? (event.target.value as Skill)
                              : undefined,
                          })
                        }
                        className="field py-2 text-[12px]"
                      >
                        <option value="">—</option>
                        {SKILLS.map((skill) => (
                          <option key={skill} value={skill}>{skill}</option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-[11.5px] font-medium text-ink-soft">
                      <span className="mb-1 block">{copy.cefr}</span>
                      <select
                        value={block.cefr ?? defaultCefr}
                        onChange={(event) =>
                          updateBlock(block.id, { cefr: event.target.value as CEFRLevel })
                        }
                        className="field py-2 text-[12px]"
                      >
                        {CEFR_LEVELS.map((level) => (
                          <option key={level} value={level}>{level}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="block text-[11.5px] font-medium text-ink-soft sm:col-span-2">
                    <span className="mb-1 block">{copy.notes}</span>
                    <textarea
                      value={block.notes}
                      onChange={(event) => updateBlock(block.id, { notes: event.target.value })}
                      rows={2}
                      placeholder={copy.notesPlaceholder}
                      className="field min-h-[60px] resize-y py-2 text-[12.5px]"
                    />
                  </label>
                </div>

                <div className="mt-3 rounded-xl border border-line bg-input px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-ink-soft">
                      <Sparkles size={12} className="text-sage-strong" aria-hidden="true" />
                      {copy.suggestedTitle}
                    </p>
                    <span className="text-[10.5px] text-ink-mute">
                      {activityLevel}
                      {block.skill ?? defaultSkill ? ` · ${block.skill ?? defaultSkill}` : ''} · {copy.suggestedHint}
                    </span>
                  </div>
                  {activities.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {activities.map((activity) => (
                        <button
                          key={activity.id}
                          type="button"
                          title={`${activity.focus} — ${activity.notes}`}
                          onClick={() =>
                            insertActivity(
                              block,
                              activity.title,
                              activity.focus,
                              activity.notes,
                              activity.skill,
                              activityCEFR(activity.band, defaultCefr),
                            )
                          }
                          className={classNames(
                            'rounded-full border border-line bg-glass px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong',
                          )}
                        >
                          + {activity.title}
                          <span className="ml-1 font-normal text-ink-mute">· {activity.skill}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1.5 text-[11px] text-ink-mute">{copy.noSuggestions}</p>
                  )}
                </div>

                <div className="mt-2.5">
                  <KnowledgeBankPicker
                    defaultSkill={block.skill ?? defaultSkill}
                    defaultCefr={block.cefr ?? defaultCefr}
                    onInsert={(entry) => insertBankEntry(block, entry)}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** Map an activity CEFR band onto a concrete level for the block filter. */
function activityCEFR(band: string, fallback: CEFRLevel): CEFRLevel {
  switch (band) {
    case 'A1':
      return 'A1.1'
    case 'A2':
      return 'A2.1'
    case 'B1':
      return 'B1.1'
    case 'B2':
      return 'B2.1'
    case 'C1':
      return 'C1.1'
    case 'C2':
      return 'C2'
    default:
      return fallback
  }
}
