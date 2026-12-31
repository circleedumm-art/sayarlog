import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MY_COPY } from '../lib/copy/my'
import { FEATURE_COPY } from '../lib/i18n'
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  HardDrive,
  Image as ImageIcon,
  ListChecks,
  LoaderCircle,
  Monitor,
  Moon,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  School as SchoolIcon,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import { SKILLS } from '../data/cefr'
import { makeSchoolTagId, resolveSchoolTag } from '../data/sources'
import { skillStyle } from '../data/skills'
import { normalizeExamInterval } from '../lib/examCadence'
import { formatTeacherAttribution } from '../lib/honorific'
import { DEFAULT_TEACHER_NAME, playChime, usePreferences } from '../lib/preferences'
import {
  FESTIVAL_DEFINITIONS,
  FESTIVAL_LIST,
  nextFestivalDate,
  resolveActiveFestival,
} from '../lib/festivals'
import { useData } from '../lib/store'
import { useTheme } from '../lib/theme'
import { THEME_META } from '../lib/themeMeta'
import { classNames, formatRelativeDate, todayInputValue } from '../lib/utils'
import {
  DEFAULT_SCHOOL_TAGS,
  type CEFRLevel,
  type ClassSource,
  type ColorMode,
  type Density,
  type FestivalPreference,
  type MotionPreference,
  type School,
  type SchoolTag,
  type Skill,
  type SubSkillPreset,
  type ThemeId,
} from '../types'
import { CefrLevelSelect } from '../components/CefrLevelSelect'
import { Field } from '../components/Field'
import { VocabularyBankManager } from '../components/VocabularyBankManager'
import { LevelBadge } from '../components/LevelBadge'
import { PageHeader } from '../components/PageHeader'
import { OverflowMenu } from '../components/OverflowMenu'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { ProfileForm } from '../components/ProfileForm'
import { SkillIcon } from '../components/SkillIcon'
import { SkillPill } from '../components/SkillPill'
import { SegmentedControl } from '../components/SegmentedControl'
import { SourceBadge } from '../components/SourceBadge'
import { SyncStatusBadge } from '../components/SyncStatusBadge'
import { SayarCheckSettingsCard } from '../components/SayarCheckSettingsCard'

const APP_VERSION = '1.0.0'

const TIMEZONE_SUGGESTIONS = [
  'Asia/Yangon',
  'Asia/Bangkok',
  'Asia/Singapore',
  'Asia/Kuala_Lumpur',
  'Asia/Tokyo',
  'Europe/London',
  'America/New_York',
  'Australia/Sydney',
]

const NAV_LINKS: Array<{ href: string; label: string }> = [
  { href: '#category-appearance', label: 'Appearance & Festivals' },
  { href: '#category-language', label: 'Language & Accessibility' },
  { href: '#category-connected', label: 'Connected Apps' },
  { href: '#category-data', label: 'Data & Account' },
]

/* ------------------------------- group form ------------------------------ */

interface SchoolFormProps {
  initial?: School
  onDone: (message: string) => void
  onCancel: () => void
}

function SchoolForm({ initial, onDone, onCancel }: SchoolFormProps) {
  const { addSchool, updateSchool } = useData()
  const { chime, schoolTags } = usePreferences()
  const uid = useId()

  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [level, setLevel] = useState<CEFRLevel>(initial?.level ?? 'A1.1')
  const [schedule, setSchedule] = useState(initial?.schedule ?? '')
  const [timezone, setTimezone] = useState(initial?.timezone ?? '')
  const [source, setSource] = useState<ClassSource>(initial?.source ?? 'school')
  const [examInterval, setExamInterval] = useState(
    initial?.examInterval !== undefined ? String(initial.examInterval) : '',
  )
  const [focusSkills, setFocusSkills] = useState<Skill[]>(initial?.focusSkills ?? [])
  const [presets, setPresets] = useState<SubSkillPreset[]>(initial?.subskillPresets ?? [])
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const selectedTag = resolveSchoolTag(source, schoolTags)
  const knownTag = schoolTags.some((tag) => tag.id === source)

  const toggleFocusSkill = (skill: Skill) => {
    setFormError(null)
    setFocusSkills((current) =>
      current.includes(skill)
        ? current.filter((entry) => entry !== skill)
        : SKILLS.filter((entry) => entry === skill || current.includes(entry)),
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setNameError('Enter a group or class name.')
      return
    }
    setSaving(true)
    setNameError(null)
    setFormError(null)
    try {
      const payload = {
        name: trimmedName,
        description: description.trim(),
        level,
        schedule: schedule.trim(),
        timezone: timezone.trim(),
        source,
        examInterval: normalizeExamInterval(examInterval),
        focusSkills,
        subskillPresets: presets,
      }
      if (initial) {
        await updateSchool(initial.id, payload)
        chime('save')
        onDone(`${trimmedName} updated.`)
      } else {
        await addSchool(payload)
        chime('save')
        onDone(`${trimmedName} added to your groups.`)
      }
    } catch (error) {
      console.error('SayarLog: could not save group.', error)
      setFormError('Could not save this group. Please try again.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3.5">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field
          label="Group / class name"
          htmlFor={`${uid}-name`}
          error={nameError}
          className="sm:col-span-2"
        >
          <input
            id={`${uid}-name`}
            value={name}
            onChange={(event) => {
              setName(event.target.value)
              setNameError(null)
            }}
            placeholder="e.g. Evening Conversation Club"
            className="field"
            autoComplete="off"
          />
        </Field>

        <Field
          label="Group notes"
          htmlFor={`${uid}-description`}
          hint="Optional"
          className="sm:col-span-2"
        >
          <textarea
            id={`${uid}-description`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            placeholder="Who attends, what they are working on, or where you meet"
            className="field resize-y"
          />
        </Field>

        <Field label="Default English level" htmlFor={`${uid}-level`}>
          <CefrLevelSelect id={`${uid}-level`} value={level} onChange={setLevel} />
        </Field>

        <Field
          label="School tag"
          htmlFor={`${uid}-source`}
          hint={selectedTag.hint ?? 'Edit tags in Settings → Tags & reports'}
        >
          <select
            id={`${uid}-source`}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className="field"
          >
            {!knownTag ? (
              <option value={source}>
                {selectedTag.emoji} {selectedTag.label}
              </option>
            ) : null}
            {schoolTags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.emoji} {tag.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Schedule" htmlFor={`${uid}-schedule`} hint="Optional">
          <input
            id={`${uid}-schedule`}
            value={schedule}
            onChange={(event) => setSchedule(event.target.value)}
            placeholder="Mon & Wed · 9:00 AM"
            className="field"
            autoComplete="off"
          />
        </Field>

        <Field label="Timezone" htmlFor={`${uid}-timezone`} hint="IANA name or label">
          <input
            id={`${uid}-timezone`}
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
            placeholder="Asia/Yangon"
            list={`${uid}-timezones`}
            className="field"
            autoComplete="off"
          />
          <datalist id={`${uid}-timezones`}>
            {TIMEZONE_SUGGESTIONS.map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
        </Field>

        <Field
          label="Exam interval"
          htmlFor={`${uid}-exam-interval`}
          hint="Sessions between exams · blank uses default 8"
        >
          <input
            id={`${uid}-exam-interval`}
            type="number"
            min={1}
            max={50}
            inputMode="numeric"
            value={examInterval}
            onChange={(event) => setExamInterval(event.target.value)}
            placeholder="8"
            className="field"
          />
        </Field>
      </div>

      <div>
        <p className="text-[13px] font-medium text-ink-soft">Focus skills for this group</p>
        <p className="mt-0.5 text-[11px] text-ink-mute">
          Pre-selected when logging class sessions and used to suggest next-class cues.
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {SKILLS.map((skill) => (
            <button
              key={skill}
              type="button"
              data-skill={skill}
              style={skillStyle(skill)}
              aria-pressed={focusSkills.includes(skill)}
              onClick={() => toggleFocusSkill(skill)}
              className="skill-pick"
            >
              <SkillIcon skill={skill} size={14} />
              {skill}
            </button>
          ))}
        </div>
      </div>

      <PresetManager presets={presets} onChange={setPresets} />

      {formError ? (
        <p role="alert" className="flex items-start gap-2 text-[12.5px] leading-relaxed text-danger">
          <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          {formError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary px-3.5 py-2 text-[12.5px]"
        >
          {saving ? (
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <Check size={14} aria-hidden="true" />
          )}
          {initial ? 'Save group changes' : 'Add group'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="btn btn-ghost px-3.5 py-2 text-[12.5px]"
        >
          <X size={14} aria-hidden="true" />
          Cancel
        </button>
      </div>
    </form>
  )
}

/* ----------------------------- sub-skill presets ------------------------ */

function PresetManager({
  presets,
  onChange,
}: {
  presets: SubSkillPreset[]
  onChange: (next: SubSkillPreset[]) => void
}) {
  const uid = useId()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [skill, setSkill] = useState<Skill>('Speaking')
  const [itemsText, setItemsText] = useState('')
  const [error, setError] = useState<string | null>(null)

  const editorOpen = adding || editingId !== null

  const resetEditor = () => {
    setAdding(false)
    setEditingId(null)
    setName('')
    setSkill('Speaking')
    setItemsText('')
    setError(null)
  }

  const startAdd = () => {
    setEditingId(null)
    setAdding(true)
    setName('')
    setSkill('Speaking')
    setItemsText('')
    setError(null)
  }

  const startEdit = (preset: SubSkillPreset) => {
    setAdding(false)
    setEditingId(preset.id)
    setName(preset.name)
    setSkill(preset.skill)
    setItemsText(preset.items.join('\n'))
    setError(null)
  }

  const savePreset = () => {
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Give this preset a short name.')
      return
    }
    const items = [
      ...new Set(
        itemsText
          .split('\n')
          .map((line) => line.replace(/\s+/g, ' ').trim())
          .filter(Boolean),
      ),
    ]
    if (items.length === 0) {
      setError('Add at least one checklist item (one per line).')
      return
    }
    const duplicate = presets.some(
      (preset) =>
        preset.id !== editingId && preset.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    )
    if (duplicate) {
      setError('A preset with that name already exists on this group.')
      return
    }
    if (editingId) {
      onChange(
        presets.map((preset) =>
          preset.id === editingId ? { ...preset, name: trimmedName, skill, items } : preset,
        ),
      )
    } else {
      onChange([
        ...presets,
        {
          id: `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: trimmedName,
          skill,
          items,
          createdAt: new Date().toISOString(),
        },
      ])
    }
    resetEditor()
  }

  const removePreset = (preset: SubSkillPreset) => {
    onChange(presets.filter((entry) => entry.id !== preset.id))
    if (editingId === preset.id) resetEditor()
  }

  return (
    <div className="rounded-2xl border border-line bg-input p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <ListChecks size={14} className="text-sage-strong" aria-hidden="true" />
            Custom sub-skill presets
          </p>
          <p className="mt-0.5 max-w-xl text-[11.5px] leading-relaxed text-ink-mute">
            Reusable mini-checklists for this group — for example Pattern Drills, Pronunciation
            K/P/T/Th or Grammar in Use. They appear as one-tap buttons in Log session.
          </p>
        </div>
        {!editorOpen ? (
          <button type="button" onClick={startAdd} className="btn btn-soft px-3 py-1.5 text-[12px]">
            <Plus size={13} aria-hidden="true" />
            Add preset
          </button>
        ) : null}
      </div>

      {presets.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {presets.map((preset) => (
            <li
              key={preset.id}
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line bg-[var(--chip-bg)] px-3 py-2"
            >
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium text-ink">
                  <span
                    className="skill-chip"
                    data-skill={preset.skill}
                    style={skillStyle(preset.skill)}
                  >
                    <SkillIcon skill={preset.skill} size={11} />
                    {preset.skill}
                  </span>
                  <span>{preset.name}</span>
                  <span className="text-[11px] font-normal text-ink-mute">
                    · {preset.items.length} item{preset.items.length === 1 ? '' : 's'}
                  </span>
                </p>
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-snug text-ink-mute">
                  {preset.items.join(' · ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => startEdit(preset)}
                  aria-label={`Edit preset ${preset.name}`}
                  title="Edit preset"
                  className="btn btn-ghost h-7 w-7 rounded-full px-0 py-0"
                >
                  <Pencil size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => removePreset(preset)}
                  aria-label={`Remove preset ${preset.name}`}
                  title="Remove preset"
                  className="btn btn-ghost h-7 w-7 rounded-full px-0 py-0 text-danger"
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {editorOpen ? (
        <div className="mt-3 space-y-3 rounded-xl border border-sage-strong/30 bg-[var(--chip-bg)] p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Preset name" htmlFor={`${uid}-name`}>
              <input
                id={`${uid}-name`}
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setError(null)
                }}
                placeholder="e.g. Pronunciation K/P/T/Th"
                className="field text-[12.5px]"
                autoComplete="off"
              />
            </Field>
            <Field label="Skill checklist" htmlFor={`${uid}-skill`}>
              <select
                id={`${uid}-skill`}
                value={skill}
                onChange={(event) => setSkill(event.target.value as Skill)}
                className="field text-[12.5px]"
              >
                {SKILLS.map((entry) => (
                  <option key={entry} value={entry}>
                    {entry}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Mini-checklist items" htmlFor={`${uid}-items`} hint="One item per line">
            <textarea
              id={`${uid}-items`}
              value={itemsText}
              onChange={(event) => {
                setItemsText(event.target.value)
                setError(null)
              }}
              rows={4}
              placeholder={
                'e.g.\nPattern drill: present perfect vs. past simple\nRewrite 3 sentences with since / for\nExplain the rule in your own words'
              }
              className="field resize-y text-[12.5px]"
            />
          </Field>
          {error ? (
            <p role="alert" className="text-[12px] leading-snug text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={savePreset}
              className="btn btn-primary px-3 py-1.5 text-[12px]"
            >
              <Check size={13} aria-hidden="true" />
              {editingId ? 'Save preset' : 'Add preset'}
            </button>
            <button
              type="button"
              onClick={resetEditor}
              className="btn btn-ghost px-3 py-1.5 text-[12px]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* ---------------------------- school tag manager ------------------------- */

function SchoolTagRow({
  tag,
  canRemove,
  changed,
  onSave,
  onRemove,
}: {
  tag: SchoolTag
  canRemove: boolean
  changed: boolean
  onSave: (next: SchoolTag) => void
  onRemove: () => void
}) {
  const [emoji, setEmoji] = useState(tag.emoji)
  const [label, setLabel] = useState(tag.label)
  const [hint, setHint] = useState(tag.hint ?? '')

  useEffect(() => {
    setEmoji(tag.emoji)
    setLabel(tag.label)
    setHint(tag.hint ?? '')
  }, [tag.emoji, tag.label, tag.hint])

  const dirty =
    emoji.trim() !== tag.emoji || label.trim() !== tag.label || hint.trim() !== (tag.hint ?? '')
  const validLabel = label.trim().length > 0

  return (
    <li
      className={classNames(
        'flex flex-col gap-2.5 rounded-2xl border p-3.5 sm:flex-row sm:items-center',
        changed ? 'border-sage-strong/40 bg-input' : 'border-line bg-input/60',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <label htmlFor={`tag-emoji-${tag.id}`} className="sr-only">
          Emoji for {tag.label}
        </label>
        <input
          id={`tag-emoji-${tag.id}`}
          value={emoji}
          onChange={(event) => setEmoji(event.target.value)}
          className="field w-14 shrink-0 px-0 text-center text-[17px]"
          maxLength={4}
          aria-label={`Emoji for ${tag.label}`}
        />
        <div className="min-w-0 flex-1 space-y-1.5">
          <label htmlFor={`tag-label-${tag.id}`} className="sr-only">
            Label for {tag.label}
          </label>
          <input
            id={`tag-label-${tag.id}`}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            className="field py-1.5 text-[13px]"
            placeholder="Tag label"
            maxLength={32}
            autoComplete="off"
          />
          <label htmlFor={`tag-hint-${tag.id}`} className="sr-only">
            Hint for {tag.label}
          </label>
          <input
            id={`tag-hint-${tag.id}`}
            value={hint}
            onChange={(event) => setHint(event.target.value)}
            className="field py-1.5 text-[11.5px]"
            placeholder="Short hint (optional)"
            maxLength={80}
            autoComplete="off"
          />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          disabled={!dirty || !validLabel}
          onClick={() => {
            if (!validLabel) return
            onSave({
              id: tag.id,
              label: label.trim().slice(0, 32),
              emoji: Array.from(emoji.trim() || '🏷️').slice(0, 2).join(''),
              ...(hint.trim() ? { hint: hint.trim().slice(0, 80) } : {}),
            })
          }}
          className="btn btn-soft px-3 py-1.5 text-[12px]"
        >
          <Check size={13} aria-hidden="true" />
          Save
        </button>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${tag.label} tag`}
            title="Remove custom tag"
            className="btn btn-ghost h-8 w-8 rounded-full px-0 py-0 text-danger"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </li>
  )
}

function SchoolTagManager({
  tags,
  onChange,
}: {
  tags: SchoolTag[]
  onChange: (next: SchoolTag[]) => void
}) {
  const [emoji, setEmoji] = useState('✨')
  const [label, setLabel] = useState('')
  const [hint, setHint] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  const defaultIds = useMemo(() => new Set(DEFAULT_SCHOOL_TAGS.map((tag) => tag.id)), [])

  const addTag = () => {
    const trimmed = label.trim()
    if (!trimmed) {
      setError('Give the new school tag a short label.')
      return
    }
    if (tags.some((tag) => tag.label.toLowerCase() === trimmed.toLowerCase())) {
      setError('A school tag with that label already exists.')
      return
    }
    const id = makeSchoolTagId(trimmed, tags)
    onChange([
      ...tags,
      {
        id,
        label: trimmed.slice(0, 32),
        emoji: Array.from(emoji.trim() || '🏷️').slice(0, 2).join(''),
        ...(hint.trim() ? { hint: hint.trim().slice(0, 80) } : {}),
      },
    ])
    setLabel('')
    setHint('')
    setEmoji('✨')
    setError(null)
    setNote(`“${trimmed}” tag added. Pick it on students, groups and sessions.`)
  }

  const replaceTag = (next: SchoolTag) => {
    onChange(tags.map((tag) => (tag.id === next.id ? next : tag)))
    setNote(`“${next.label}” saved — existing records update automatically.`)
  }

  const removeTag = (tag: SchoolTag) => {
    onChange(tags.filter((entry) => entry.id !== tag.id))
    setNote(`“${tag.label}” tag removed.`)
  }

  const resetDefaults = () => {
    const defaults = new Map(DEFAULT_SCHOOL_TAGS.map((tag) => [tag.id, tag]))
    onChange(tags.map((tag) => defaults.get(tag.id) ?? tag))
    setNote('Default tag labels and emoji restored. Custom tags were kept.')
  }

  return (
    <div className="rounded-2xl border border-line bg-input p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-medium text-ink">School tags</p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
            Customizable labels and emoji that replace the old class source. Students, groups and
            sessions store the stable tag id, so renaming a tag updates every badge and filter.
          </p>
        </div>
        <OverflowMenu label="School tag options" buttonLabel="Options" align="right">
          {(close) => (
            <button
              type="button"
              onClick={() => {
                resetDefaults()
                close()
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft hover:bg-[var(--chip-bg)] hover:text-ink"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Reset default labels &amp; emoji
            </button>
          )}
        </OverflowMenu>
      </div>

      <ul className="mt-3.5 space-y-2">
        {tags.map((tag) => (
          <SchoolTagRow
            key={tag.id}
            tag={tag}
            changed={!defaultIds.has(tag.id)}
            canRemove={!defaultIds.has(tag.id)}
            onSave={replaceTag}
            onRemove={() => removeTag(tag)}
          />
        ))}
      </ul>

      <div className="mt-3.5 rounded-2xl border border-dashed border-line bg-[var(--chip-bg)] p-3">
        <p className="text-[11.5px] font-semibold text-ink-soft">Add a custom school tag</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <input
            value={emoji}
            onChange={(event) => setEmoji(event.target.value)}
            className="field px-0 text-center text-[17px]"
            maxLength={4}
            aria-label="New tag emoji"
          />
          <input
            value={label}
            onChange={(event) => {
              setLabel(event.target.value)
              if (error) setError(null)
            }}
            className="field py-2 text-[13px]"
            placeholder="e.g. Corporate"
            maxLength={32}
            aria-label="New tag label"
            autoComplete="off"
          />
          <input
            value={hint}
            onChange={(event) => setHint(event.target.value)}
            className="field py-2 text-[12.5px]"
            placeholder="Optional hint"
            maxLength={80}
            aria-label="New tag hint"
            autoComplete="off"
          />
          <button type="button" onClick={addTag} className="btn btn-primary px-3.5 py-2 text-[12.5px]">
            <Plus size={14} aria-hidden="true" />
            Add tag
          </button>
        </div>
        {error ? (
          <p role="alert" className="mt-2 text-[12px] text-danger">
            {error}
          </p>
        ) : null}
      </div>

      {note ? (
        <p role="status" className="mt-3 flex items-start gap-1.5 text-[12px] text-sage-strong">
          <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
          {note}
        </p>
      ) : null}
    </div>
  )
}

/* ------------------------------- main page ------------------------------- */

export function TeachingPage() {
  return <SettingsPage section="teaching" />
}

export function SettingsPage({ section = 'settings' }: { section?: 'settings' | 'teaching' }) {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    schools,
    students,
    sessions,
    status,
    backend,
    syncStatus,
    syncIssue,
    lastSyncedAt,
    online,
    syncNow,
    exportBackup,
    notice,
    runMigration,
    resetSampleData,
    resetAllData,
    deleteSchool,
    authReady,
    needsProfile,
    authUser,
    cloudProfile,
    updateCloudProfile,
  } = useData()
  const { theme, colorMode, setTheme, setMode } = useTheme()
  const {
    density,
    setDensity,
    sound,
    setSound,
    motion,
    setMotion,
    motionEnabled,
    systemReducedMotion,
    festivalMode,
    setFestivalMode,
    logoUrl,
    setLogoUrl,
    myanmarFont,
    setMyanmarFont,
    teacherName,
    setTeacherName,
    schoolTags,
    setSchoolTags,
    myanmarNumerals,
    setMyanmarNumerals,
    chime,
  } = usePreferences()

  const [logoDraft, setLogoDraft] = useState(logoUrl)
  const [teacherDraft, setTeacherDraft] = useState(teacherName)
  const [teacherNote, setTeacherNote] = useState<string | null>(null)
  const [logoNote, setLogoNote] = useState<string | null>(null)
  const [logoError, setLogoError] = useState<string | null>(null)
  const logoFileRef = useRef<HTMLInputElement | null>(null)
  const [fontDraft, setFontDraft] = useState(myanmarFont)
  const [fontNote, setFontNote] = useState<string | null>(null)

  const applyLogoUrl = (value: string, note: string) => {
    const trimmed = value.trim()
    if (trimmed && !/^(data:image\/|https?:\/\/|\/)/i.test(trimmed)) {
      setLogoError('Use an https:// image URL, a data URL upload or a path like /logo.png.')
      return
    }
    setLogoError(null)
    setLogoUrl(trimmed)
    setLogoNote(note)
    chime('save')
  }

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setLogoError('Choose an image file (PNG, JPG, SVG or WebP).')
      return
    }
    if (file.size > 512 * 1024) {
      setLogoError('Keep the logo under 512 KB so it stays light in local storage.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      setLogoError(null)
      setLogoDraft(reader.result)
      setLogoUrl(reader.result)
      setLogoNote(`${file.name} saved as your brand logo on this device.`)
      chime('save')
    }
    reader.onerror = () => setLogoError('Could not read that image. Try another file.')
    reader.readAsDataURL(file)
  }

  const clearLogo = () => {
    setLogoDraft('')
    setLogoUrl('')
    setLogoError(null)
    setLogoNote('Custom logo removed — the SayarLog brand mark is back.')
    if (logoFileRef.current) logoFileRef.current.value = ''
    chime('toggle')
  }

  const saveMyanmarFont = () => {
    const cleaned = fontDraft.trim()
    setMyanmarFont(cleaned)
    setFontNote(
      cleaned
        ? `Burmese text now prefers “${cleaned}” when installed on this device.`
        : 'Using the built-in Myanmar font fallback stack.',
    )
    chime('save')
  }

  const saveTeacherName = () => {
    const cleaned = teacherDraft.trim()
    setTeacherName(cleaned)
    setTeacherDraft(cleaned || DEFAULT_TEACHER_NAME)
    setTeacherNote(
      cleaned
        ? `Reports will credit “${cleaned}”.`
        : `Blank names fall back to ${DEFAULT_TEACHER_NAME}.`,
    )
    chime('save')
  }

  const [addingSchool, setAddingSchool] = useState(false)
  const [editingSchoolId, setEditingSchoolId] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [schoolNote, setSchoolNote] = useState<string | null>(null)
  const [schoolError, setSchoolError] = useState<string | null>(null)

  const [migrationNote, setMigrationNote] = useState<string | null>(null)
  const [dataNote, setDataNote] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetAllOpen, setResetAllOpen] = useState(false)
  const [resetAllText, setResetAllText] = useState('')
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncNote, setSyncNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [resetAllBusy, setResetAllBusy] = useState(false)
  const [resetAllError, setResetAllError] = useState<string | null>(null)

  useEffect(() => {
    if (!resetAllOpen) return
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !resetAllBusy) {
        setResetAllOpen(false)
        setResetAllText('')
        setResetAllError(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [resetAllOpen, resetAllBusy])

  useEffect(() => {
    if (!location.hash) return
    const timer = window.setTimeout(() => {
      const target = document.getElementById(location.hash.slice(1))
      target?.scrollIntoView({ behavior: motionEnabled ? 'smooth' : 'auto', block: 'start' })
    }, 90)
    return () => window.clearTimeout(timer)
  }, [location.hash, location.key, motionEnabled])

  const studentCounts = useMemo(() => {
    const counts = new Map<string, number>()
    students.forEach((student) => {
      counts.set(student.schoolId, (counts.get(student.schoolId) ?? 0) + 1)
    })
    return counts
  }, [students])

  const scoredCount = useMemo(() => sessions.filter((session) => !session.attendanceOnly).length, [sessions])

  const handleSoundToggle = () => {
    const next = !sound
    setSound(next)
    if (next) playChime('toggle')
  }

  const handleDensityChange = (next: Density) => {
    if (next === density) return
    setDensity(next)
    chime('toggle')
  }

  const handleThemeChange = (next: ThemeId) => {
    if (next === theme) return
    setTheme(next)
    chime('toggle')
  }

  const handleModeChange = (next: ColorMode) => {
    if (next === colorMode) return
    setMode(next)
    chime('toggle')
  }

  const handleMotionChange = (next: MotionPreference) => {
    if (next === motion) return
    setMotion(next)
    chime('toggle')
  }

  const handleFestivalChange = (next: FestivalPreference) => {
    if (next === festivalMode) return
    setFestivalMode(next)
    chime('toggle')
  }

  const handleMyanmarNumeralsToggle = () => {
    setMyanmarNumerals(!myanmarNumerals)
    chime('toggle')
  }

  const activeFestival = resolveActiveFestival(festivalMode, new Date())
  const canEditProfile = Boolean(authReady && authUser && !needsProfile)
  const festivalOptions: Array<{
    id: FestivalPreference
    label: string
    hint: string
  }> = [
    { id: 'auto', label: 'Auto', hint: 'Match today’s date' },
    { id: 'off', label: 'Off', hint: 'No festival effects' },
    ...FESTIVAL_LIST.map((festival) => ({
      id: festival.id as FestivalPreference,
      label: festival.label,
      hint: festival.dateRule,
    })),
  ]

  const handleDeleteSchool = async (school: School) => {
    setSchoolError(null)
    try {
      await deleteSchool(school.id)
      setPendingDeleteId(null)
      setEditingSchoolId(null)
      setSchoolNote(`${school.name} removed. Its learners are now unassigned; their sessions remain.`)
      chime('toggle')
    } catch (error) {
      console.error('SayarLog: could not delete group.', error)
      setSchoolError(`Could not remove ${school.name}. Please try again.`)
    }
  }

  const handleMigrate = () => {
    const result = runMigration()
    setMigrationNote(
      `Checked ${result.schools} group${result.schools === 1 ? '' : 's'}, ${result.students} student${
        result.students === 1 ? '' : 's'
      } and ${result.sessions} entr${result.sessions === 1 ? 'y' : 'ies'}${
        result.legacyDetected
          ? ' — legacy fields were normalised in memory without deleting anything.'
          : ' — everything is already in the current format.'
      } (${formatRelativeDate(result.at.slice(0, 10))})`,
    )
    chime('check')
  }

  const handleSyncNow = async () => {
    if (syncBusy) return
    setSyncBusy(true)
    setSyncNote(null)
    try {
      const result = await syncNow()
      setSyncNote({
        kind: result.ok ? 'ok' : 'error',
        text: result.hint ? `${result.message} ${result.hint}` : result.message,
      })
      chime(result.ok ? 'check' : 'error')
    } catch (error) {
      console.error('SayarLog: manual sync failed.', error)
      setSyncNote({
        kind: 'error',
        text: 'Could not run a sync check right now. Your changes stay saved on this device.',
      })
      chime('error')
    } finally {
      setSyncBusy(false)
    }
  }

  const handleSyncExport = () => {
    const result = exportBackup()
    setSyncNote({ kind: result.ok ? 'ok' : 'error', text: result.message })
    chime(result.ok ? 'save' : 'error')
  }

  const handleExport = () => {
    const payload = {
      app: 'SayarLog',
      version: APP_VERSION,
      exportedAt: new Date().toISOString(),
      schools,
      students,
      sessions,
    }
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `sayarlog-export-${todayInputValue()}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setDataNote(
        'Export downloaded. It contains only groups (with sub-skill presets), students and sessions — no device preferences.',
      )
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not export data.', error)
      setDataNote('Could not create the export file in this browser.')
      chime('error')
    }
  }

  const handleReset = async () => {
    setResetting(true)
    setDataNote(null)
    try {
      await resetSampleData()
      setConfirmReset(false)
      setDataNote('Built-in sample data restored. Other records were left untouched.')
      chime('success')
    } catch (error) {
      console.error('SayarLog: could not restore sample data.', error)
      setDataNote('Could not restore sample data right now. Please try again.')
      chime('error')
    } finally {
      setResetting(false)
    }
  }

  const closeResetAll = () => {
    if (resetAllBusy) return
    setResetAllOpen(false)
    setResetAllText('')
    setResetAllError(null)
  }

  const handleResetAll = async () => {
    if (resetAllText.trim().toUpperCase() !== 'RESET' || resetAllBusy) return
    setResetAllBusy(true)
    setResetAllError(null)
    setDataNote(null)
    try {
      const result = await resetAllData()
      const localNote =
        backend === 'cloud'
          ? 'Local cache cleared and the signed-in Firestore collections were emptied.'
          : 'All groups, students and sessions were removed from this device.'
      setResetAllOpen(false)
      setResetAllText('')
      if (result.cloudSynced) {
        setDataNote(`All data reset. ${localNote}`)
        chime('success')
      } else {
        setDataNote(
          `Local data was reset, but cloud records in ${result.failedCollections.join(', ')} could not be deleted. Check your connection and try again.`,
        )
        setResetAllError('Cloud cleanup did not finish. Some Firestore records may remain.')
        chime('error')
      }
    } catch (error) {
      console.error('SayarLog: could not reset all data.', error)
      setResetAllError('Could not reset all data right now. Please try again.')
      chime('error')
    } finally {
      setResetAllBusy(false)
    }
  }

  if (status === 'loading') {
    return <PageLoader label="Loading settings…" />
  }

  const isTeachingOnly = section === 'teaching'

  return (
    <PageTransition className="density-stack">
      {isTeachingOnly ? (
        <PageHeader
          eyebrow={
            <>
              <Palette size={13} aria-hidden="true" />
              Teaching &amp; Checklist
            </>
          }
          title="Teaching & Checklist"
          subtitle="Set report attribution, customize school tags, manage your groups and classes, and shape your mini-checklists and vocabulary bank."
        />
      ) : (
        <>
          <PageHeader
            eyebrow={
              <>
                <Palette size={13} aria-hidden="true" />
                Preferences &amp; data
              </>
            }
            title="Settings"
            subtitle="Tune appearances and festival effects, choose language and accessibility options, and manage your data and account."
          />

          <nav aria-label="Settings categories" className="settings-nav flex flex-wrap gap-2">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        </>
      )}

      {/* Category 1 · Appearance & Festivals */}
      {!isTeachingOnly ? (
      <section
        id="category-appearance"
        aria-labelledby="category-appearance-heading"
        className="settings-category space-y-4"
      >
        <div>
          <p className="eyebrow">Category 01</p>
          <h2
            id="category-appearance-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Appearance &amp; Festivals
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Five Myanmar-inspired palettes, each with a Light and Dark variant. Palette and
            appearance are saved separately — mix and match freely. Layout density, brand mark
            and festival overlays stay on this device; palette, mode and numeral preference sync
            with your account.
          </p>
        </div>

        <div className="settings-appearance-grid density-grid grid min-w-0 gap-4 lg:grid-cols-2">
          {/* #appearance */}
          <div
            id="appearance"
            data-tint="amber"
            className="glass card-pad min-w-0 max-w-full overflow-hidden scroll-mt-24 rounded-[26px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Reading">
                <Palette size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Theme &amp; density
                </h3>
                <p className="text-[11.5px] text-ink-mute">Five palettes · each with Light &amp; Dark</p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="detail-label">Mood theme</p>
                  <span className="text-[10.5px] text-ink-mute">5 palettes</span>
                </div>
                <div
                  role="group"
                  aria-label="Mood theme"
                  className="mt-2 grid gap-2 sm:grid-cols-2"
                >
                  {THEME_META.map((choice) => {
                    const active = choice.id === theme
                    const light = choice.swatches.light
                    const dark = choice.swatches.dark
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        aria-pressed={active}
                        title={choice.tagline}
                        onClick={() => handleThemeChange(choice.id)}
                        className="theme-choice theme-choice-dual"
                      >
                        <span className="flex w-full min-w-0 items-start justify-between gap-2">
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[12px] font-medium leading-tight text-ink">
                              {choice.name}
                            </span>
                            <span className="block truncate text-[10px] leading-tight text-ink-mute">
                              {choice.tagline}
                            </span>
                          </span>
                          {active ? (
                            <Check
                              size={13}
                              className="shrink-0 text-sage-strong"
                              aria-hidden="true"
                            />
                          ) : null}
                        </span>
                        <span className="theme-dual-preview" aria-hidden="true">
                          <span
                            className="theme-preview"
                            style={{ backgroundColor: light.canvas }}
                          >
                            <span className="theme-preview-label" style={{ color: light.ink }}>
                              <Sun size={10} aria-hidden="true" /> Light
                            </span>
                            <span className="theme-preview-swatches">
                              {[
                                light.canvas,
                                light.surface,
                                light.primary,
                                light.accent,
                                light.complement,
                                light.ink,
                              ].map((color, index) => (
                                <span
                                  key={`light-${choice.id}-${index}`}
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </span>
                          </span>
                          <span
                            className="theme-preview"
                            style={{ backgroundColor: dark.canvas }}
                          >
                            <span className="theme-preview-label" style={{ color: dark.ink }}>
                              <Moon size={10} aria-hidden="true" /> Dark
                            </span>
                            <span className="theme-preview-swatches">
                              {[
                                dark.canvas,
                                dark.surface,
                                dark.primary,
                                dark.accent,
                                dark.complement,
                                dark.ink,
                              ].map((color, index) => (
                                <span
                                  key={`dark-${choice.id}-${index}`}
                                  style={{ backgroundColor: color }}
                                />
                              ))}
                            </span>
                          </span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <p className="detail-label">Appearance mode</p>
                <SegmentedControl<ColorMode>
                  layoutId="settings-mode"
                  label="Light, dark or system appearance mode"
                  className="mt-2 w-full sm:w-auto"
                  value={colorMode}
                  onChange={handleModeChange}
                  options={[
                    {
                      id: 'light',
                      label: (
                        <>
                          <Sun size={13} aria-hidden="true" />
                          Light
                        </>
                      ),
                      className: 'flex-1 sm:flex-none',
                    },
                    {
                      id: 'dark',
                      label: (
                        <>
                          <Moon size={13} aria-hidden="true" />
                          Dark
                        </>
                      ),
                      className: 'flex-1 sm:flex-none',
                    },
                    {
                      id: 'system',
                      label: (
                        <>
                          <Monitor size={13} aria-hidden="true" />
                          System
                        </>
                      ),
                      className: 'flex-1 sm:flex-none',
                    },
                  ]}
                />
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-mute">
                  Pick a palette, then choose Light, Dark or System without losing it. System
                  follows your device and updates live. The top-bar toggle flips between light
                  and dark instantly and stays in sync.
                </p>
              </div>

              <div>
                <p className="detail-label">Layout density</p>
                <SegmentedControl<Density>
                  layoutId="settings-density"
                  label="Layout density"
                  className="mt-2 w-full sm:w-auto"
                  value={density}
                  onChange={handleDensityChange}
                  options={[
                    {
                      id: 'comfortable',
                      label: 'Comfortable',
                      className: 'flex-1 sm:flex-none',
                    },
                    { id: 'compact', label: 'Compact', className: 'flex-1 sm:flex-none' },
                  ]}
                />
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-mute">
                  Compact tightens card padding and vertical rhythm so more fits on screen.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-input px-3.5 py-3">
                <div>
                  <p className="text-[13px] font-medium text-ink">
                    Myanmar numerals{' '}
                    <span lang="my" className="font-myanmar my-safe text-[11.5px] text-ink-mute">
                      · ၀–၉
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
                    Display dashboard counts, session totals, scores and percentages in Myanmar
                    numerals. Form inputs and learner codes stay unchanged.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={myanmarNumerals}
                  aria-label="Myanmar numerals"
                  onClick={handleMyanmarNumeralsToggle}
                  className="toggle"
                >
                  <span className="toggle-knob" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* #festivals */}
          <div
            id="festivals"
            data-tint="plum"
            className="glass card-pad min-w-0 max-w-full overflow-hidden scroll-mt-24 rounded-[26px]"
          >
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Writing">
                <Sparkles size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Festival overlays
                </h3>
                <p className="text-[11.5px] text-ink-mute">Auto by date · manual preview</p>
              </div>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
              Seasonal ambience switches on automatically for each festival window (three or
              more local days), including Christmas, New Year, Valentine&apos;s Day, Thadingyut,
              Thingyan and Teachers&apos; Day. Pick a festival below to preview it now, or turn
              overlays off.
            </p>
            <div
              role="group"
              aria-label="Festival mode"
              className="festival-chip-grid mt-3 grid min-w-0 max-w-full grid-cols-2 gap-1.5 overflow-hidden sm:grid-cols-4"
            >
              {festivalOptions.map((option) => {
                const active = option.id === festivalMode
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleFestivalChange(option.id)}
                    className="theme-choice"
                  >
                    <span className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-[12px] font-medium leading-tight text-ink">
                        {option.label}
                      </span>
                      <span className="block truncate text-[10px] leading-tight text-ink-mute">
                        {option.hint}
                      </span>
                    </span>
                    {active ? (
                      <Check size={13} className="shrink-0 text-sage-strong" aria-hidden="true" />
                    ) : null}
                  </button>
                )
              })}
            </div>
            <p className="mt-3 flex min-w-0 max-w-full items-start gap-2 overflow-hidden rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[11.5px] leading-relaxed text-ink-soft">
              <span
                className={classNames(
                  'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                  motionEnabled && activeFestival ? 'bg-sage-strong' : 'bg-ink-mute',
                )}
                aria-hidden="true"
              />
              <span className="min-w-0 break-words">
                {motionEnabled ? (
                  activeFestival ? (
                    <>
                      Showing{' '}
                      <span className="font-medium text-ink">
                        {FESTIVAL_DEFINITIONS[activeFestival].label}
                      </span>{' '}
                      now · {FESTIVAL_DEFINITIONS[activeFestival].tagline}.
                    </>
                  ) : (
                    <>
                      No festival is active today. Auto spans at least 3 days: Christmas Dec 24–26,
                      New Year Dec 31–Jan 2, Valentine&apos;s Feb 13–15, Thingyan Apr 13–17,
                      Teachers&apos; Day Oct 4–6, and Thadingyut around the full moon (next:{' '}
                      {nextFestivalDate('thadingyut')}).
                    </>
                  )
                ) : (
                  <>
                    Festival effects stay completely off while motion is reduced. Turn motion on in
                    Language &amp; Accessibility to preview them.
                  </>
                )}
              </span>
            </p>
          </div>
        </div>

      {/* Branding */}
      <section
        id="branding"
        aria-labelledby="branding-heading"
        data-tint="plum"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Branding</p>
            <h2
              id="branding-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              Brand mark &amp; logo
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Add your own mark for the top bar and footer. Without one, SayarLog shows its
              cream-and-sage brand mark from{' '}
              <code className="rounded bg-input px-1 py-0.5 text-[11px]">public/icon.svg</code>. PWA
              home-screen icons in{' '}
              <code className="rounded bg-input px-1 py-0.5 text-[11px]">public/icons</code> always
              stay untouched.
            </p>
          </div>
          <span className="chip border-dashed px-2.5 py-1 text-[11.5px] text-ink-soft">
            <ImageIcon size={13} aria-hidden="true" />
            {logoUrl ? 'Custom logo active' : 'Default brand mark'}
          </span>
        </div>

        <div className="mt-4">
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Custom logo slot</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[28%] border border-sage/40 bg-[#f2eee2] shadow-soft">
                {logoDraft.trim() ? (
                  <img
                    src={logoDraft.trim()}
                    alt="Logo preview"
                    className="h-full w-full object-cover"
                    onError={() => setLogoError('That image URL could not be loaded. Check the link or upload a file.')}
                  />
                ) : (
                  <img
                    src="/icon.svg"
                    alt="SayarLog brand mark"
                    className="h-full w-full object-contain"
                    draggable={false}
                  />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <input
                  ref={logoFileRef}
                  id="brand-logo-file"
                  type="file"
                  accept="image/png,image/jpeg,image/svg+xml,image/webp"
                  className="sr-only"
                  onChange={(event) => {
                    handleLogoFile(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => logoFileRef.current?.click()}
                  className="btn btn-soft px-3.5 py-2 text-[12.5px]"
                >
                  <Upload size={14} aria-hidden="true" />
                  Upload logo image
                </button>
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
                  PNG, JPG, SVG or WebP up to 512 KB. Stored locally on this device.
                </p>
              </div>
            </div>

            <label htmlFor="brand-logo-url" className="detail-label mt-4 block">
              Or paste an image URL / public path
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="brand-logo-url"
                value={logoDraft.startsWith('data:') ? '' : logoDraft}
                onChange={(event) => {
                  setLogoDraft(event.target.value)
                  setLogoError(null)
                  setLogoNote(null)
                }}
                placeholder="/logo.png or https://…"
                className="field flex-1"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => applyLogoUrl(logoDraft, 'Logo updated from the image address.')}
                className="btn btn-primary px-3.5 py-2 text-[12.5px]"
              >
                <Check size={14} aria-hidden="true" />
                Use logo
              </button>
            </div>
            {logoUrl.startsWith('data:') ? (
              <p className="mt-1.5 text-[11px] text-ink-mute">
                An uploaded image is active. Paste a URL above to replace it.
              </p>
            ) : null}
            {logoError ? (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-[12px] text-danger">
                <AlertCircle size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {logoError}
              </p>
            ) : null}
            {logoNote ? (
              <p role="status" className="mt-2 flex items-start gap-1.5 text-[12px] text-sage-strong">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {logoNote}
              </p>
            ) : null}
            {logoUrl ? (
              <button
                type="button"
                onClick={clearLogo}
                className="btn btn-ghost mt-3 px-3 py-1.5 text-[12px] text-danger"
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reset to default mark
              </button>
            ) : null}
          </div>
        </div>
      </section>
      </section>
      ) : null}

      {/* Category 2 · Teaching & Checklist */}
      {isTeachingOnly ? (
      <section
        id="category-teaching"
        aria-labelledby="category-teaching-heading"
        className="settings-category space-y-4"
      >
        <div>
          <p className="eyebrow">Category 02</p>
          <h2
            id="category-teaching-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Teaching &amp; Checklist
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Set report attribution, customize school tags and manage your groups and classes.
          </p>
        </div>

      {/* School tags & report attribution */}
      <section
        id="tags"
        aria-labelledby="tags-heading"
        data-tint="amber"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div>
          <p className="eyebrow">Reports &amp; school tags</p>
          <h2
            id="tags-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Teacher attribution &amp; customizable tags
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Teacher name is printed on exported PNG report cards and captions. School tags replace
            the old class source with your own labels and emoji.
          </p>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Teacher attribution</p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
              Defaults to <span className="font-medium text-ink">{DEFAULT_TEACHER_NAME}</span>.
              Shown as “Prepared by …” on the Overall Progress and Daily Session report cards.
            </p>
            <label htmlFor="settings-teacher-name" className="sr-only">
              Teacher name
            </label>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                id="settings-teacher-name"
                value={teacherDraft}
                onChange={(event) => {
                  setTeacherDraft(event.target.value)
                  setTeacherNote(null)
                }}
                placeholder={DEFAULT_TEACHER_NAME}
                maxLength={48}
                className="field flex-1"
                autoComplete="off"
              />
              <button
                type="button"
                onClick={saveTeacherName}
                className="btn btn-primary px-3.5 py-2 text-[12.5px]"
              >
                <Check size={14} aria-hidden="true" />
                Save name
              </button>
            </div>
            {teacherNote ? (
              <p role="status" className="mt-2 flex items-start gap-1.5 text-[12px] text-sage-strong">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {teacherNote}
              </p>
            ) : null}
            <p className="mt-3 rounded-xl border border-dashed border-line px-3 py-2 text-[11.5px] text-ink-mute">
              Preview badge:{' '}
              <span className="font-medium text-ink">
                Prepared by{' '}
                {formatTeacherAttribution(
                  teacherName || DEFAULT_TEACHER_NAME,
                  cloudProfile?.honorific,
                )}
              </span>
            </p>
          </div>

          <SchoolTagManager tags={schoolTags} onChange={setSchoolTags} />
        </div>
      </section>

      {/* Hidden legacy anchor so older #schools links land on Groups */}
      <span id="schools" aria-hidden="true" />

      {/* Groups */}
      <section
        id="groups"
        aria-labelledby="groups-heading"
        data-tint="sage"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Groups &amp; classes</p>
            <h2
              id="groups-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              Manage groups manually
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Add the groups, classes or cohorts you teach, with their own level, schedule,
              timezone, school tag and focus skills. Removing a group unassigns its learners
              but keeps all of their session history.
            </p>
          </div>
          {!addingSchool ? (
            <button
              type="button"
              onClick={() => {
                setAddingSchool(true)
                setEditingSchoolId(null)
                setSchoolNote(null)
              }}
              className="btn btn-primary px-3.5 py-2 text-[12.5px]"
            >
              <Plus size={14} aria-hidden="true" />
              Add group
            </button>
          ) : null}
        </div>

        {schoolNote ? (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-sage-strong/30 bg-sage-soft/50 px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
            {schoolNote}
          </p>
        ) : null}
        {schoolError ? (
          <p role="alert" className="mt-4 flex items-start gap-2 text-[12.5px] leading-relaxed text-danger">
            <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            {schoolError}
          </p>
        ) : null}

        {addingSchool ? (
          <div className="mt-4 rounded-2xl border border-sage-strong/30 bg-input p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-display text-[18px] font-medium text-ink">New group</h3>
              <button
                type="button"
                onClick={() => setAddingSchool(false)}
                aria-label="Close new group form"
                className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <SchoolForm
              onDone={(message) => {
                setAddingSchool(false)
                setSchoolNote(message)
              }}
              onCancel={() => setAddingSchool(false)}
            />
          </div>
        ) : null}

        {schools.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line px-5 py-8 text-center">
            <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-sage-soft text-sage-strong">
              <SchoolIcon size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 font-display text-[18px] font-medium text-ink">No groups yet</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Add your first group or class so learners can be assigned to it.
            </p>
          </div>
        ) : (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {schools.map((school) => {
              const count = studentCounts.get(school.id) ?? 0
              const editing = editingSchoolId === school.id
              const pendingDelete = pendingDeleteId === school.id
              return (
                <li
                  key={school.id}
                  className={classNames(
                    'rounded-2xl border p-4',
                    editing
                      ? 'border-sage-strong/40 bg-input md:col-span-2'
                      : 'border-line bg-input/60',
                  )}
                >
                  {editing ? (
                    <>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <h3 className="font-display text-[18px] font-medium text-ink">
                          Edit {school.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setEditingSchoolId(null)}
                          aria-label="Close edit form"
                          className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <SchoolForm
                        key={school.id}
                        initial={school}
                        onDone={(message) => {
                          setEditingSchoolId(null)
                          setSchoolNote(message)
                        }}
                        onCancel={() => setEditingSchoolId(null)}
                      />
                    </>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate font-display text-[19px] font-medium leading-tight text-ink">
                            {school.name}
                          </h3>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <LevelBadge level={school.level} />
                            <SourceBadge source={school.source} />
                            <span className="chip">
                              {count} student{count === 1 ? '' : 's'}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSchoolId(school.id)
                              setAddingSchool(false)
                              setPendingDeleteId(null)
                              setSchoolNote(null)
                            }}
                            aria-label={`Edit ${school.name}`}
                            title="Edit group"
                            className="btn btn-ghost h-8 w-8 rounded-full px-0 py-0"
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(pendingDelete ? null : school.id)}
                            aria-label={`Remove ${school.name}`}
                            title="Remove group"
                            className="btn btn-ghost h-8 w-8 rounded-full px-0 py-0 text-danger"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {school.description ? (
                        <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-soft">
                          {school.description}
                        </p>
                      ) : null}

                      {school.schedule || school.timezone ? (
                        <p className="mt-2 text-[11.5px] text-ink-mute">
                          {[school.schedule, school.timezone].filter(Boolean).join(' · ')}
                        </p>
                      ) : (
                        <p className="mt-2 text-[11.5px] italic text-ink-mute">
                          No schedule or timezone set
                        </p>
                      )}

                      {school.focusSkills && school.focusSkills.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                            Focus
                          </span>
                          {school.focusSkills.map((skill) => (
                            <SkillPill key={skill} skill={skill} />
                          ))}
                        </div>
                      ) : null}

                      {school.subskillPresets && school.subskillPresets.length > 0 ? (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                            Presets
                          </span>
                          {school.subskillPresets.map((preset) => (
                            <span
                              key={preset.id}
                              className="skill-chip"
                              data-skill={preset.skill}
                              style={skillStyle(preset.skill)}
                            >
                              <SkillIcon skill={preset.skill} size={11} />
                              {preset.name}
                              <span className="opacity-70">· {preset.items.length}</span>
                            </span>
                          ))}
                        </div>
                      ) : null}

                      {school.examInterval !== undefined ? (
                        <p className="mt-2 text-[11.5px] text-ink-mute">
                          Exam interval: every {school.examInterval} session
                          {school.examInterval === 1 ? '' : 's'}
                        </p>
                      ) : null}

                      {pendingDelete ? (
                        <div
                          role="alertdialog"
                          aria-label={`Confirm removing ${school.name}`}
                          className="mt-3 rounded-xl border border-danger/30 bg-[var(--chip-bg)] px-3.5 py-3"
                        >
                          <p className="text-[12.5px] leading-relaxed text-ink-soft">
                            Remove <span className="font-medium text-ink">{school.name}</span>?
                            {count > 0
                              ? ` ${count} learner${count === 1 ? '' : 's'} will become unassigned.`
                              : ' No learners are assigned to it.'}{' '}
                            Session history is kept.
                          </p>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDeleteSchool(school)}
                              className="btn btn-danger px-3 py-1.5 text-[12px]"
                            >
                              <Trash2 size={13} aria-hidden="true" />
                              Yes, remove group
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(null)}
                              className="btn btn-ghost px-3 py-1.5 text-[12px]"
                            >
                              Keep it
                            </button>
                          </div>
                        </div>
                      ) : null}
                    </>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Vocabulary bank */}
      <section
        id="vocabulary-bank"
        aria-labelledby="vocabulary-bank-heading"
        data-tint="plum"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div>
          <p className="eyebrow">{MY_COPY.features.vocabulary.title}</p>
          <h2
            id="vocabulary-bank-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            {FEATURE_COPY.en.vocabulary.title}
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            {FEATURE_COPY.en.vocabulary.subtitle}
          </p>
        </div>
        <div className="mt-4">
          <VocabularyBankManager />
        </div>
      </section>

      </section>
      ) : null}

      {/* Category 3 · Language & Accessibility */}
      {!isTeachingOnly ? (
      <>
      <section
        id="category-language"
        aria-labelledby="category-language-heading"
        className="settings-category space-y-4"
      >
        <div>
          <p className="eyebrow">Category 03</p>
          <h2
            id="category-language-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Language &amp; Accessibility
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Choose Burmese typography, tune motion for comfort and control confirmation sounds.
          </p>
        </div>

        <div className="density-grid grid gap-4 lg:grid-cols-3">
          {/* #typography */}
          <div id="typography" data-tint="amber" className="glass card-pad scroll-mt-24 rounded-[26px]">
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Vocabulary">
                <Type size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Myanmar typography
                </h3>
                <p className="text-[11.5px] text-ink-mute">Burmese font preference</p>
              </div>
            </div>
            <p className="mt-4 text-[12px] leading-relaxed text-ink-soft">
              Self-hosted <span className="font-medium text-ink">MyanmarSanpya</span> is built in.
              Optionally name any Myanmar font installed on this device (for example{' '}
              <span className="font-medium text-ink">Noto Sans Myanmar</span>,{' '}
              <span className="font-medium text-ink">Padauk</span> or{' '}
              <span className="font-medium text-ink">Pyidaungsu</span>) to apply it to Burmese
              share recaps and cards.
            </p>
            <label htmlFor="brand-myanmar-font" className="detail-label mt-4 block">
              Font family name
            </label>
            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="brand-myanmar-font"
                value={fontDraft}
                onChange={(event) => {
                  setFontDraft(event.target.value)
                  setFontNote(null)
                }}
                placeholder="e.g. Noto Sans Myanmar"
                className="field flex-1"
                autoComplete="off"
                spellCheck={false}
                maxLength={48}
              />
              <button
                type="button"
                onClick={saveMyanmarFont}
                className="btn btn-primary px-3.5 py-2 text-[12.5px]"
              >
                <Check size={14} aria-hidden="true" />
                Save font
              </button>
            </div>
            {fontNote ? (
              <p role="status" className="mt-2 flex items-start gap-1.5 text-[12px] text-sage-strong">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {fontNote}
              </p>
            ) : null}
          </div>

          {/* #motion */}
          <div id="motion" data-tint="coral" className="glass card-pad scroll-mt-24 rounded-[26px]">
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Speaking">
                <Activity size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Motion
                </h3>
                <p className="text-[11.5px] text-ink-mute">Transitions &amp; hover lifts</p>
              </div>
            </div>

            <SegmentedControl<MotionPreference>
              layoutId="settings-motion"
              label="Motion preference"
              className="mt-4 w-full sm:w-auto"
              value={motion}
              onChange={handleMotionChange}
              options={[
                { id: 'system', label: 'System', className: 'flex-1 sm:flex-none' },
                { id: 'on', label: 'Full', className: 'flex-1 sm:flex-none' },
                { id: 'off', label: 'Reduced', className: 'flex-1 sm:flex-none' },
              ]}
            />

            <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink-mute">
              <span className="font-medium text-ink-soft">System</span> follows your device&apos;s{' '}
              <code className="rounded bg-input px-1 py-0.5 text-[10.5px]">
                prefers-reduced-motion
              </code>{' '}
              setting, which is currently{' '}
              <span className="font-medium text-ink-soft">
                {systemReducedMotion ? 'reduce motion' : 'full motion'}
              </span>
              . <span className="font-medium text-ink-soft">Full</span> keeps animations on;{' '}
              <span className="font-medium text-ink-soft">Reduced</span> switches them off.
            </p>

            <p className="mt-2.5 flex items-center gap-1.5 text-[11.5px] text-ink-soft">
              <span
                className={classNames(
                  'h-2 w-2 rounded-full',
                  motionEnabled ? 'bg-sage-strong' : 'bg-ink-mute',
                )}
                aria-hidden="true"
              />
              Motion is currently {motionEnabled ? 'on' : 'reduced'}.
            </p>
          </div>

          {/* #sound */}
          <div id="sound" data-tint="sage" className="glass card-pad scroll-mt-24 rounded-[26px]">
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Listening">
                <Volume2 size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Sound effects
                </h3>
                <p className="text-[11.5px] text-ink-mute">Subtle Web Audio chimes</p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line bg-input px-3.5 py-3">
              <div>
                <p className="text-[13px] font-medium text-ink">Confirmation chimes</p>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
                  Soft tones when saving a session, checking a rating or applying a suggestion.
                  No audio files are downloaded.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sound}
                aria-label="Sound effects"
                onClick={handleSoundToggle}
                className="toggle"
              >
                <span className="toggle-knob" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => chime('success')}
              disabled={!sound}
              className="btn btn-soft mt-3 px-3.5 py-2 text-[12.5px]"
              title={sound ? 'Play the sample chime' : 'Turn sound effects on to preview'}
            >
              <Play size={13} aria-hidden="true" />
              Play sample chime
            </button>
          </div>
        </div>
      </section>

      {/* Connected Apps */}
      <section
        id="category-connected"
        aria-labelledby="category-connected-heading"
        className="settings-category space-y-4"
      >
        <div>
          <p className="eyebrow">Category 04 · Connected Apps</p>
          <h2
            id="category-connected-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Connected Apps
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Connect optional teaching tools without changing how SayarLog works. Everything here
            stays off until you enable it.
          </p>
        </div>

        <SayarCheckSettingsCard />
      </section>

      {/* Category 5 · Data & Account */}
      <section
        id="category-data"
        aria-labelledby="category-data-heading"
        className="settings-category space-y-4"
      >
        <div>
          <p className="eyebrow">Category 05</p>
          <h2
            id="category-data-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Data &amp; Account
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Manage your cloud profile, sync state, backups, local data and app information.
          </p>
        </div>

      {/* Account & cloud sync */}
      <section
        id="sync"
        aria-labelledby="sync-heading"
        data-tint="indigo"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Account &amp; sync</p>
            <h2
              id="sync-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              Cloud sync profile
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Guest mode saves on this device. Log in or sign up from Account &amp; sync to keep
              your groups, students and sessions in Firestore and stream them across devices.
            </p>
          </div>
          <SyncStatusBadge status={syncStatus} className="px-3 py-1.5 text-[12px]" />
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-input px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-ink">
              {backend === 'cloud' ? 'Signed in — cloud sync active' : 'Guest mode — saved on this device'}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
              {backend === 'cloud'
                ? 'Firestore is the source of truth for this account. Changes stream live across every signed-in device, with offline caching.'
                : 'No account is needed to keep teaching. Sign in or create a profile from Account & sync whenever you want to move guest data into the cloud.'}
            </p>
          </div>
          <Link
            to="/account"
            className="btn btn-soft shrink-0 px-3.5 py-2 text-[12.5px] no-underline"
          >
            Open account &amp; sign-in
          </Link>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSyncNow()}
            disabled={syncBusy}
            className="btn btn-primary px-3.5 py-2 text-[12.5px]"
          >
            {syncBusy ? (
              <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw size={14} aria-hidden="true" />
            )}
            <span className="flex flex-col items-start leading-tight">
              <span>{syncBusy ? 'Checking…' : 'Sync now'}</span>
              <span lang="my" className="font-myanmar my-safe text-[10px] font-normal opacity-85">
                {syncBusy ? MY_COPY.sync.syncingNow : MY_COPY.sync.syncNow}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleSyncExport}
            className="btn btn-soft px-3.5 py-2 text-[12.5px]"
          >
            <Download size={14} aria-hidden="true" />
            <span className="flex flex-col items-start leading-tight">
              <span>Export JSON backup</span>
              <span lang="my" className="font-myanmar my-safe text-[10px] font-normal opacity-85">
                {MY_COPY.sync.exportBackup}
              </span>
            </span>
          </button>
          <span className="text-[11.5px] text-ink-mute">
            <span className="font-myanmar my-safe" lang="my">
              {MY_COPY.sync.lastSynced}
            </span>{' '}
            · {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : `${MY_COPY.sync.neverSynced} · Not yet`} ·{' '}
            {online ? 'Online' : 'Offline'}
          </span>
        </div>

        {syncNote ? (
          <p
            role={syncNote.kind === 'error' ? 'alert' : 'status'}
            className={classNames(
              'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
              syncNote.kind === 'error'
                ? 'border-danger/35 text-danger'
                : 'border-line bg-input text-ink-soft',
            )}
          >
            {syncNote.kind === 'error' ? (
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
            )}
            {syncNote.text}
          </p>
        ) : null}

        {syncIssue ? (
          <div className="mt-3 rounded-2xl border border-amber/35 bg-amber-soft/30 px-3.5 py-3">
            <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-semibold text-ink">
              <AlertCircle size={14} className="shrink-0 text-amber" aria-hidden="true" />
              {syncIssue.message}
              <span className="chip px-2 py-0.5 text-[10px] text-ink-mute">{syncIssue.code}</span>
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">{syncIssue.hint}</p>
            <p lang="my" className="font-myanmar my-safe mt-1.5 text-[11px] text-ink-mute">
              {MY_COPY.sync.issueTitle} · {MY_COPY.sync.errorCode}: {syncIssue.code}
            </p>
          </div>
        ) : null}
      </section>

      {/* Cloud profile editor (moved out of the Account screen) */}
      {canEditProfile && authUser ? (
        <section
          id="profile"
          aria-labelledby="settings-profile-heading"
          data-tint="sage"
          className="glass card-pad scroll-mt-24 rounded-[28px]"
        >
          <p className="eyebrow">{MY_COPY.account.cloudAccount.en}</p>
          <h2
            id="settings-profile-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            {MY_COPY.account.profileEditTitle.en}
          </h2>
          <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
            {MY_COPY.account.profileEditTitle.my}
          </p>
          <p className="mt-2 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
            Changes save to your cloud profile in Firestore and update your Firebase account name.
          </p>
          <ProfileForm
            key={authUser.uid}
            initial={{
              displayName:
                cloudProfile?.displayName ||
                authUser.displayName ||
                authUser.email.split('@')[0] ||
                '',
              initials: cloudProfile?.initials ?? '',
              photoURL: cloudProfile?.photoURL ?? authUser.photoURL ?? '',
              defaultLanguage: cloudProfile?.defaultLanguage ?? 'en',
              honorific: cloudProfile?.honorific,
            }}
            submitLabel={MY_COPY.account.saveChanges}
            onSubmit={updateCloudProfile}
          />
        </section>
      ) : null}

      {/* Data & backup */}
      <section
        id="data"
        aria-labelledby="data-heading"
        data-tint="amber"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Data &amp; sync</p>
            <h2
              id="data-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              Where your notebook lives
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Back up, export or restore your notebook. Guest mode keeps everything in this
              browser; when you are logged in, Firestore is the live source of truth with offline
              caching and the same safe, non-destructive migration rules.
            </p>
          </div>
          <span
            className={classNames(
              'chip px-2.5 py-1 text-[11.5px]',
              backend === 'cloud' ? 'border-sage-strong/40' : 'border-dashed',
            )}
          >
            {backend === 'cloud' ? (
              <Cloud size={13} className="text-sage-strong" aria-hidden="true" />
            ) : (
              <HardDrive size={13} aria-hidden="true" />
            )}
            {backend === 'cloud' ? 'Cloud Firestore sync' : 'Guest device storage'}
          </span>
        </div>

        {notice ? (
          <p className="mt-4 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            {notice}
          </p>
        ) : null}

        <div className="density-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Groups', value: schools.length },
            { label: 'Students', value: students.length },
            { label: 'Session entries', value: sessions.length },
            { label: 'Scored entries', value: scoredCount },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-line bg-input px-3.5 py-3">
              <p className="font-display text-[24px] font-medium leading-none text-ink tabular-nums">
                {item.value}
              </p>
              <p className="mt-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-ink-mute">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        <p className="mt-3 text-[11.5px] leading-relaxed text-ink-mute">
          {backend === 'cloud'
            ? 'Reads and writes sync in realtime through Firestore with IndexedDB offline persistence. Groups keep the legacy "groups" collection name so older cloud notebooks load unchanged.'
            : 'Everything is saved in this browser under "sayarlog:data:v1" (groups, students and sessions). Clear your browser storage to start from fresh sample data, or use the actions below.'}
        </p>

        {migrationNote ? (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
            {migrationNote}
          </p>
        ) : null}
        {dataNote ? (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <Database size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
            {dataNote}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleMigrate}
            className="btn btn-soft px-3.5 py-2 text-[12.5px]"
            title="Re-run the safe in-memory migration over stored records"
          >
            <RefreshCw size={14} aria-hidden="true" />
            Run safe migration
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="btn btn-soft px-3.5 py-2 text-[12.5px]"
          >
            <Download size={14} aria-hidden="true" />
            Export JSON
          </button>
          <OverflowMenu label="Reset and restore options" buttonLabel="Reset options" align="left">
            {(close) => (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(true)
                    close()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-ink-soft hover:bg-[var(--chip-bg)] hover:text-ink"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Restore sample data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetAllOpen(true)
                    setResetAllText('')
                    setResetAllError(null)
                    close()
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[12px] text-danger hover:bg-[var(--chip-bg)]"
                >
                  <ShieldAlert size={13} aria-hidden="true" />
                  Reset all data
                </button>
              </>
            )}
          </OverflowMenu>
          {confirmReset ? (
            <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-danger/30 bg-[var(--chip-bg)] px-3 py-1.5">
              <span className="text-[12px] text-ink-soft">
                Restore built-in sample groups, students and sessions?
              </span>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={resetting}
                className="btn btn-primary px-3 py-1.5 text-[12px]"
              >
                {resetting ? (
                  <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <RotateCcw size={13} aria-hidden="true" />
                )}
                {resetting ? 'Restoring…' : 'Yes, restore sample data'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                disabled={resetting}
                className="btn btn-ghost px-3 py-1.5 text-[12px]"
              >
                Cancel
              </button>
            </span>
          ) : null}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-ink-mute">
          Exports include only groups (with their saved sub-skill presets), students and
          sessions. Device preferences are never exported.
          {backend === 'cloud'
            ? ' Restoring sample data writes the fixed sample records into Firestore but does not delete any other records.'
            : ''}
        </p>
      </section>

      {/* About */}
      <section
        id="about"
        aria-labelledby="about-heading"
        data-tint="plum"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">About</p>
            <h2
              id="about-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              SayarLog
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Calm records for thoughtful teaching — a colorful matte-glass notebook for tracking
              CEFR progress through quick, evidence-based micro-assessments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip px-2.5 py-1 text-[11.5px]">Version {APP_VERSION}</span>
            <button
              type="button"
              onClick={() => {
                try {
                  window.localStorage.removeItem('sayarlog:onboarding-dismissed:v1')
                } catch {
                  // Ignore storage errors; navigating home re-checks empty state anyway.
                }
                navigate('/')
              }}
              className="btn btn-soft px-3 py-1.5 text-[12px]"
            >
              <RotateCcw size={13} aria-hidden="true" />
              Replay setup guide
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-line bg-input p-4 sm:col-span-2 lg:col-span-2">
            <p className="detail-label">Privacy-first by design</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Guest mode saves your notebook on this device; signing in moves it into your cloud
              account. Student-facing
              recaps hide private teacher notes and internal error tags by default, and the
              Burmese share mode keeps labels in natural Myanmar language.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-sage-strong/30 bg-sage-soft/50 p-4">
            <div>
              <p className="detail-label">Brand mark</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {logoUrl ? 'Custom logo active' : 'Default brand mark'}
              </p>
            </div>
            <span className="chip border-sage-strong/30 gap-1.5 px-2.5 py-1 text-[11px]">
              <img
                src="/icon.svg"
                alt=""
                aria-hidden="true"
                className="h-3.5 w-3.5 rounded-[28%] object-contain"
                draggable={false}
              />
              SayarLog
            </span>
          </div>
        </div>

        <div className="density-grid mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">CEFR pathway</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Learners move through one unified 12-step CEFR scale — Pre-A1, A1.1, A1.2, A2.1,
              A2.2, B1.1, B1.2, B2.1, B2.2, C1.1, C1.2 and C2 — with a target level. Each
              session inherits the learner&apos;s current level and checklists adapt their guidance
              to three CEFR bands: Pre-A1/A1, A2/B1 and B2/C2.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Traffic-light methodology</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Every sub-skill is rated with a three-point scale:{' '}
              <span className="font-medium text-ink">red = 0%</span> (needs re-teaching),{' '}
              <span className="font-medium text-ink">yellow = 50%</span> (developing) and{' '}
              <span className="font-medium text-ink">green = 100%</span> (solid). Skill
              readiness bands summarise rated sub-skills; the overall band is based on the mean across
              every rated sub-skill in the session.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Honest readiness</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Unassessed skills are shown as{' '}
              <span className="font-medium italic text-ink-soft">Unassessed</span> and never
              folded in as 0%. Attendance-only entries (absent or excused registers) are kept in
              history and attendance rates but excluded from readiness trends.
            </p>
          </div>
        </div>
      </section>

      </section>

      {resetAllOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close reset all data dialog"
            onClick={closeResetAll}
            className="absolute inset-0 cursor-default bg-[var(--overlay)] backdrop-blur-[3px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-all-heading"
            className="glass-strong relative z-10 w-full max-w-md rounded-[26px] p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-danger/30 bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] text-danger">
                  <ShieldAlert size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="eyebrow text-danger">Danger zone</p>
                  <h2
                    id="reset-all-heading"
                    className="section-heading mt-0.5 font-display text-[22px] font-medium leading-tight text-ink"
                  >
                    Reset all data?
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={closeResetAll}
                disabled={resetAllBusy}
                aria-label="Close reset all data dialog"
                className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-[13px] leading-relaxed text-ink-soft">
              This permanently removes every group (including its sub-skill presets), every
              student and every session from this device&apos;s cache
              {backend === 'cloud' ? ' and from the signed-in Firestore collections' : ''}. It
              cannot be undone. Theme and sound preferences stay as they are.
            </p>

            <div className="mt-4 rounded-2xl border border-danger/25 bg-[color-mix(in_srgb,var(--danger)_7%,transparent)] px-3.5 py-3">
              <label
                htmlFor="reset-all-confirm"
                className="text-[12.5px] leading-relaxed text-ink-soft"
              >
                Type <span className="font-semibold tracking-wide text-danger">RESET</span> to
                confirm.
              </label>
              <input
                id="reset-all-confirm"
                value={resetAllText}
                onChange={(event) => {
                  setResetAllText(event.target.value)
                  setResetAllError(null)
                }}
                placeholder="RESET"
                autoComplete="off"
                spellCheck={false}
                disabled={resetAllBusy}
                className="field mt-2 text-[13px] font-semibold tracking-[0.08em]"
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void handleResetAll()
                }}
              />
            </div>

            {resetAllError ? (
              <p role="alert" className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-danger">
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {resetAllError}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeResetAll}
                disabled={resetAllBusy}
                className="btn btn-ghost px-3.5 py-2 text-[12.5px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleResetAll()}
                disabled={resetAllText.trim().toUpperCase() !== 'RESET' || resetAllBusy}
                className="btn btn-danger px-3.5 py-2 text-[12.5px] disabled:opacity-45"
              >
                {resetAllBusy ? (
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 size={14} aria-hidden="true" />
                )}
                {resetAllBusy ? 'Resetting…' : 'Reset everything'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      </>
      ) : null}
    </PageTransition>
  )
}
