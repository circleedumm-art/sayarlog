import { useState, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Flag,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react'
import type { CustomDiagnosticCheck, Skill } from '../types'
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
import { FEATURE_COPY, skillLabel } from '../lib/i18n'
import { MY_COPY, formatFlaggedDiagnosticRecapMy } from '../lib/copy/my'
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

export interface CustomDiagnosticDraft {
  subskillId: string
  skill: Skill
  labelEn: string
  labelMy?: string
}

export interface ReflectionInsertionMeta {
  /** Kind of checklist item being inserted (e.g. "diagnostic"). */
  kind: string
  /** Stable id of the checklist item, used to dedupe re-insertions. */
  id: string
}

function flaggedRecapPhrase(labelEn: string): string {
  const trimmed = labelEn.replace(/\s+/g, ' ').trim()
  const remainder = trimmed.replace(/^(?:can['’]?t|can|able to)\s+/i, '').trim()
  if (!remainder) return trimmed
  // Lowercase only the ordinary first word; keep acronyms and proper nouns.
  const firstWord = remainder.split(/\s+/)[0] ?? ''
  if (/^[A-Z][a-z]/.test(firstWord)) {
    return remainder.charAt(0).toLowerCase() + remainder.slice(1)
  }
  return remainder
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
  /** Tier 3 Can-Do check ids demonstrated during this session draft */
  checkedDiagnosticIds?: string[]
  /** Tier 3 Can-Do check ids marked as needing focus / flagged for recap */
  flaggedDiagnosticIds?: string[]
  onToggleDiagnosticCheck?: (id: string) => void
  onToggleDiagnosticFlag?: (id: string) => void
  /** Append a Can-Do line to the session reflection notes */
  onAddReflection?: (text: string, meta?: ReflectionInsertionMeta) => void
  /** Teacher-authored Tier 3 Can-Do checks, including paused/deleted tombstones */
  customDiagnostics?: CustomDiagnosticCheck[]
  onAddCustomDiagnostic?: (input: CustomDiagnosticDraft) => Promise<unknown> | unknown
  onUpdateCustomDiagnostic?: (
    id: string,
    patch: { labelEn?: string; labelMy?: string; enabled?: boolean },
  ) => Promise<unknown> | unknown
  onDeleteCustomDiagnostic?: (id: string) => Promise<unknown> | unknown
}

interface DiagnosticsPanelProps {
  item: SubskillDraftItem
  skill: Skill
  checkedDiagnosticIds: string[]
  flaggedDiagnosticIds: string[]
  onToggleDiagnosticCheck?: (id: string) => void
  onToggleDiagnosticFlag?: (id: string) => void
  onAddReflection?: (text: string, meta?: ReflectionInsertionMeta) => void
  customDiagnostics: CustomDiagnosticCheck[]
  onAddCustomDiagnostic?: (input: CustomDiagnosticDraft) => Promise<unknown> | unknown
  onUpdateCustomDiagnostic?: (
    id: string,
    patch: { labelEn?: string; labelMy?: string; enabled?: boolean },
  ) => Promise<unknown> | unknown
  onDeleteCustomDiagnostic?: (id: string) => Promise<unknown> | unknown
  motionEnabled: boolean
  morphTransition: { duration: number; ease: 'easeOut' }
}

interface DiagnosticRow {
  id: string
  labelEn: string
  focus: CambridgeFocus
  custom?: CustomDiagnosticCheck
  enabled: boolean
}

function SubskillDiagnosticsPanel({
  item,
  skill,
  checkedDiagnosticIds,
  flaggedDiagnosticIds,
  onToggleDiagnosticCheck,
  onToggleDiagnosticFlag,
  onAddReflection,
  customDiagnostics,
  onAddCustomDiagnostic,
  onUpdateCustomDiagnostic,
  onDeleteCustomDiagnostic,
  motionEnabled,
  morphTransition,
}: DiagnosticsPanelProps) {
  const [expanded, setExpanded] = useState(false)
  const [customLabel, setCustomLabel] = useState('')
  const [customLabelMy, setCustomLabelMy] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editLabelMy, setEditLabelMy] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const assessment = getAssessmentSubskill(item.id)
  const canonicalId = assessment?.id ?? item.id
  const builtins: DiagnosticRow[] = (assessment?.tier3Checks ?? []).map((check) => ({
    id: check.id,
    labelEn: check.labelEn,
    focus: check.cambridgeFocus,
    enabled: true,
  }))
  const customRows: DiagnosticRow[] = customDiagnostics
    .filter((check) => check.subskillId === canonicalId || check.subskillId === item.id)
    .map((check) => ({
      id: check.id,
      labelEn: check.labelEn,
      focus: check.cambridgeFocus ?? 'communicative',
      custom: check,
      enabled: check.enabled !== false && !check.deleted,
    }))
  const diagnostics = [...builtins, ...customRows]
  const active = diagnostics.filter((row) => row.enabled)
  if (diagnostics.length === 0 && !onAddCustomDiagnostic) return null

  const flagged = active.filter((row) => flaggedDiagnosticIds.includes(row.id))
  const canManageCustom = Boolean(onAddCustomDiagnostic)
  const needToImproveLabel = FEATURE_COPY.en.needToImprove
  const needToImproveMy = MY_COPY.features.needToImprove
  const recapLine = (row: DiagnosticRow) => {
    if (!flaggedDiagnosticIds.includes(row.id)) return `• ${row.labelEn}`
    const phrase = flaggedRecapPhrase(row.labelEn)
    return `• ${FEATURE_COPY.en.flaggedRecap(
      phrase,
      skillLabel(skill, 'en'),
    )} · ${formatFlaggedDiagnosticRecapMy(phrase, skillLabel(skill, 'my'))}`
  }

  const run = async (task: () => Promise<unknown> | unknown, onSuccess?: () => void) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await task()
      onSuccess?.()
    } catch (caught) {
      console.error('SayarLog: custom Can-Do check update failed.', caught)
      setError(
        caught instanceof Error && caught.message
          ? caught.message
          : 'Could not save that custom Can-Do check.',
      )
    } finally {
      setBusy(false)
    }
  }

  const handleAddCustom = () => {
    if (!onAddCustomDiagnostic) return
    const labelEn = customLabel.replace(/\s+/g, ' ').trim()
    if (!labelEn) {
      setError('Write a short Can-Do statement first.')
      return
    }
    void run(
      () =>
        onAddCustomDiagnostic({
          subskillId: canonicalId,
          skill,
          labelEn,
          labelMy: customLabelMy.trim() || undefined,
        }),
      () => {
        setCustomLabel('')
        setCustomLabelMy('')
      },
    )
  }

  const startEditing = (check: CustomDiagnosticCheck) => {
    setEditingId(check.id)
    setDeletingId(null)
    setEditLabel(check.labelEn)
    setEditLabelMy(check.labelMy ?? '')
    setError(null)
  }

  const saveEditing = (id: string) => {
    if (!onUpdateCustomDiagnostic) return
    const labelEn = editLabel.replace(/\s+/g, ' ').trim()
    if (!labelEn) {
      setError('Write a short Can-Do statement first.')
      return
    }
    void run(
      () =>
        onUpdateCustomDiagnostic(id, {
          labelEn,
          labelMy: editLabelMy.trim(),
        }),
      () => setEditingId(null),
    )
  }

  const toggleEnabled = (check: CustomDiagnosticCheck) => {
    if (!onUpdateCustomDiagnostic) return
    void run(() => onUpdateCustomDiagnostic(check.id, { enabled: check.enabled === false }))
  }

  const confirmDelete = (id: string) => {
    if (!onDeleteCustomDiagnostic) return
    void run(
      () => onDeleteCustomDiagnostic(id),
      () => setDeletingId(null),
    )
  }

  const renderRow = (row: DiagnosticRow) => {
    const isChecked = checkedDiagnosticIds.includes(row.id)
    const isFlagged = flaggedDiagnosticIds.includes(row.id)
    const custom = row.custom
    const editing = Boolean(custom && editingId === custom.id)
    const deleting = Boolean(custom && deletingId === custom.id)
    return (
      <li
        key={row.id}
        className={classNames(
          'rounded-lg border px-2 py-1.5 transition-colors duration-200',
          !row.enabled && 'opacity-60',
          isFlagged
            ? 'border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] bg-amber-soft/30'
            : 'border-line bg-input',
        )}
      >
        {editing && custom ? (
          <div className="space-y-1.5">
            <label className="sr-only" htmlFor={`edit-diagnostic-en-${custom.id}`}>
              Edit Can-Do statement
            </label>
            <textarea
              id={`edit-diagnostic-en-${custom.id}`}
              value={editLabel}
              onChange={(event) => setEditLabel(event.target.value)}
              rows={2}
              maxLength={240}
              className="field w-full py-1.5 text-[12px]"
              placeholder="I can …"
            />
            <label className="sr-only" htmlFor={`edit-diagnostic-my-${custom.id}`}>
              Optional Burmese translation
            </label>
            <input
              id={`edit-diagnostic-my-${custom.id}`}
              value={editLabelMy}
              onChange={(event) => setEditLabelMy(event.target.value)}
              maxLength={240}
              lang="my"
              className="field font-myanmar w-full py-1.5 text-[12px]"
              placeholder="မြန်မာဘာသာပြန် (optional)"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => saveEditing(custom.id)}
                className="btn btn-primary px-2.5 py-1 text-[11px]"
              >
                <Check size={11} aria-hidden="true" />
                Save
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setEditingId(null)}
                className="btn btn-ghost px-2.5 py-1 text-[11px]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-1.5">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] leading-snug text-ink">{row.labelEn}</p>
              {custom?.labelMy ? (
                <p lang="my" className="font-myanmar my-safe mt-0.5 text-[11px] text-ink-mute">
                  {custom.labelMy}
                </p>
              ) : null}
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <span className="chip px-1.5 py-0.5 text-[9.5px]">
                  {FOCUS_LABELS[row.focus]}
                </span>
                {custom ? (
                  <span className="chip border-dashed px-1.5 py-0.5 text-[9.5px]">
                    Custom{custom.enabled === false ? ' · paused' : ''}
                  </span>
                ) : null}
                {isFlagged ? (
                  <span className="inline-flex flex-wrap items-center gap-1 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--warm)]">
                    {needToImproveLabel}
                    <span lang="my" className="font-myanmar my-safe font-normal">
                      {needToImproveMy}
                    </span>
                  </span>
                ) : isChecked ? (
                  <span className="rounded-full bg-sage-soft px-1.5 py-0.5 text-[9.5px] font-medium text-sage-strong">
                    Can do ✓
                  </span>
                ) : null}
              </div>
              {deleting && custom ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 rounded-lg border border-danger/30 px-2 py-1.5">
                  <span className="text-[11px] text-ink-soft">Delete this custom check?</span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => confirmDelete(custom.id)}
                    className="btn btn-danger px-2 py-0.5 text-[10.5px]"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeletingId(null)}
                    className="btn btn-ghost px-2 py-0.5 text-[10.5px]"
                  >
                    Keep
                  </button>
                </div>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
              {row.enabled && onToggleDiagnosticCheck ? (
                <button
                  type="button"
                  aria-pressed={isChecked}
                  aria-label={
                    isChecked
                      ? `Can-do demonstrated — tap to undo: ${row.labelEn}`
                      : `Mark Can-Do demonstrated: ${row.labelEn}`
                  }
                  title={isChecked ? 'Can do ✓ — tap to undo' : 'Mark Can-Do demonstrated ✓'}
                  onClick={() => onToggleDiagnosticCheck(row.id)}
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
              {row.enabled && onToggleDiagnosticFlag ? (
                <button
                  type="button"
                  aria-pressed={isFlagged}
                  aria-label={
                    isFlagged
                      ? `${needToImproveLabel} — tap to undo: ${row.labelEn}`
                      : `Mark ${needToImproveLabel.toLowerCase()}: ${row.labelEn}`
                  }
                  title={
                    isFlagged
                      ? `${needToImproveLabel} — tap to undo`
                      : `${needToImproveLabel} — flag for follow-up`
                  }
                  onClick={() => onToggleDiagnosticFlag(row.id)}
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
              {row.enabled && onAddReflection ? (
                <button
                  type="button"
                  aria-label={
                    isFlagged
                      ? `Add ${needToImproveLabel} to recap: ${row.labelEn}`
                      : `Add Can-Do to recap: ${row.labelEn}`
                  }
                  title={
                    isFlagged
                      ? `Add this ${needToImproveLabel} observation to the session recap`
                      : 'Add this Can-Do statement to the session recap'
                  }
                  onClick={() =>
                    onAddReflection(recapLine(row), { kind: 'diagnostic', id: row.id })
                  }
                  className={classNames(
                    'inline-flex h-6 w-6 items-center justify-center rounded-full border bg-glass transition-colors duration-150',
                    isFlagged
                      ? 'border-[color-mix(in_srgb,var(--amber)_45%,var(--line))] text-[var(--warm)] hover:bg-amber-soft'
                      : 'border-line text-ink-mute hover:border-sage hover:text-sage-strong',
                  )}
                >
                  <Plus size={11} aria-hidden="true" />
                </button>
              ) : null}
              {custom && canManageCustom && !custom.deleted ? (
                <>
                  {onUpdateCustomDiagnostic ? (
                    <button
                      type="button"
                      aria-label={`${custom.enabled === false ? 'Enable' : 'Pause'} custom check: ${custom.labelEn}`}
                      title={custom.enabled === false ? 'Pause — hide from active checks' : 'Pause this custom check'}
                      disabled={busy}
                      onClick={() => toggleEnabled(custom)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors duration-150 hover:border-sage hover:text-sage-strong"
                    >
                      {custom.enabled === false ? (
                        <Eye size={11} aria-hidden="true" />
                      ) : (
                        <EyeOff size={11} aria-hidden="true" />
                      )}
                    </button>
                  ) : null}
                  {onUpdateCustomDiagnostic ? (
                    <button
                      type="button"
                      aria-label={`Edit custom check: ${custom.labelEn}`}
                      title="Edit this custom check"
                      disabled={busy}
                      onClick={() => startEditing(custom)}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors duration-150 hover:border-sage hover:text-sage-strong"
                    >
                      <Pencil size={11} aria-hidden="true" />
                    </button>
                  ) : null}
                  {onDeleteCustomDiagnostic ? (
                    <button
                      type="button"
                      aria-label={`Delete custom check: ${custom.labelEn}`}
                      title="Delete this custom check"
                      disabled={busy}
                      onClick={() => {
                        setDeletingId(custom.id)
                        setEditingId(null)
                      }}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-line bg-glass text-ink-mute transition-colors duration-150 hover:border-danger hover:text-danger"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>
        )}
      </li>
    )
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
        className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-line bg-glass px-2 py-0.5 text-[10.5px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
      >
        <ChevronDown
          size={11}
          aria-hidden="true"
          className={classNames('transition-transform duration-200', expanded && 'rotate-180')}
        />
        {expanded ? 'Hide Can-Do checks' : `Tier 3 Can-Do checks · ${active.length}`}
        {flagged.length > 0 ? (
          <span className="ml-0.5 inline-flex flex-wrap items-center gap-1 rounded-full bg-amber-soft px-1.5 py-0.5 text-[9.5px] text-[var(--warm)]">
            {flagged.length} {needToImproveLabel}
            <span lang="my" className="font-myanmar my-safe">
              {needToImproveMy}
            </span>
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
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                    Tier 3 · Cambridge Can-Do checks
                  </p>
                  <p className="mt-0.5 text-[10px] text-ink-mute">
                    ✓ Can do · ⚑ {needToImproveLabel}
                    <span lang="my" className="font-myanmar my-safe">
                      {' '}
                      ({needToImproveMy})
                    </span>{' '}
                    · + Add to recap
                  </p>
                </div>
                {flagged.length > 0 && onAddReflection ? (
                  <button
                    type="button"
                    onClick={() =>
                      flagged.forEach((row) =>
                        onAddReflection(recapLine(row), { kind: 'diagnostic', id: row.id }),
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-input px-2 py-0.5 text-[10.5px] font-medium text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
                  >
                    <Plus size={10} aria-hidden="true" />
                    Add {needToImproveLabel} ({flagged.length}) to recap
                  </button>
                ) : null}
              </div>
              {diagnostics.length > 0 ? (
                <ul className="mt-1.5 space-y-1.5">{diagnostics.map(renderRow)}</ul>
              ) : (
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-mute">
                  No Can-Do checks yet — add your own below.
                </p>
              )}

              {canManageCustom ? (
                <div className="mt-2 rounded-lg border border-line bg-input px-2 py-2">
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-mute">
                    Add custom Can-Do check
                  </p>
                  <div className="mt-1.5 space-y-1.5">
                    <label className="sr-only" htmlFor={`custom-diagnostic-en-${item.id}`}>
                      Custom Can-Do statement
                    </label>
                    <input
                      id={`custom-diagnostic-en-${item.id}`}
                      value={customLabel}
                      onChange={(event) => {
                        setCustomLabel(event.target.value)
                        setError(null)
                      }}
                      maxLength={240}
                      placeholder="I can …"
                      className="field w-full py-1.5 text-[12px]"
                      autoComplete="off"
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          handleAddCustom()
                        }
                      }}
                    />
                    <div className="flex flex-col gap-1.5 sm:flex-row">
                      <label className="sr-only" htmlFor={`custom-diagnostic-my-${item.id}`}>
                        Optional Burmese translation
                      </label>
                      <input
                        id={`custom-diagnostic-my-${item.id}`}
                        value={customLabelMy}
                        onChange={(event) => setCustomLabelMy(event.target.value)}
                        maxLength={240}
                        lang="my"
                        placeholder="မြန်မာဘာသာပြန် (optional)"
                        className="field font-myanmar min-w-0 flex-1 py-1.5 text-[12px]"
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        disabled={busy || !customLabel.trim()}
                        onClick={handleAddCustom}
                        className="btn btn-soft shrink-0 px-3 py-1.5 text-[11.5px]"
                      >
                        <Plus size={12} aria-hidden="true" />
                        Add check
                      </button>
                    </div>
                  </div>
                </div>
              ) : null}
              {error ? (
                <p role="alert" className="mt-1.5 text-[11px] leading-snug text-danger">
                  {error}
                </p>
              ) : null}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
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
  customDiagnostics = [],
  onAddCustomDiagnostic,
  onUpdateCustomDiagnostic,
  onDeleteCustomDiagnostic,
}: SkillChecklistSectionProps) {
  const { motionEnabled } = usePreferences()
  const [customPrompt, setCustomPrompt] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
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
            <SubskillDiagnosticsPanel
              item={item}
              skill={skill}
              checkedDiagnosticIds={checkedDiagnosticIds}
              flaggedDiagnosticIds={flaggedDiagnosticIds}
              onToggleDiagnosticCheck={onToggleDiagnosticCheck}
              onToggleDiagnosticFlag={onToggleDiagnosticFlag}
              onAddReflection={onAddReflection}
              customDiagnostics={customDiagnostics}
              onAddCustomDiagnostic={onAddCustomDiagnostic}
              onUpdateCustomDiagnostic={onUpdateCustomDiagnostic}
              onDeleteCustomDiagnostic={onDeleteCustomDiagnostic}
              motionEnabled={motionEnabled}
              morphTransition={morphTransition}
            />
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
