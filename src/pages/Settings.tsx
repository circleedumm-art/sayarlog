import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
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
  Moon,
  Palette,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  School as SchoolIcon,
  ShieldAlert,
  Sun,
  Trash2,
  Type,
  Upload,
  Volume2,
  X,
} from 'lucide-react'
import { CEFR_LEVELS, LEVEL_LABELS, SKILLS } from '../data/cefr'
import { CLASS_SOURCES, collectSources } from '../data/sources'
import { skillStyle } from '../data/skills'
import { playChime, usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { useTheme } from '../lib/theme'
import { classNames, formatRelativeDate, todayInputValue } from '../lib/utils'
import type {
  CEFRLevel,
  ClassSource,
  Density,
  MotionPreference,
  School,
  Skill,
  SubSkillPreset,
} from '../types'
import { Field } from '../components/Field'
import { LevelBadge } from '../components/LevelBadge'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SkillIcon } from '../components/SkillIcon'
import { SkillPill } from '../components/SkillPill'
import { SourceBadge } from '../components/SourceBadge'
import { SyncStatusBadge } from '../components/SyncStatusBadge'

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
  { href: '#appearance', label: 'Appearance' },
  { href: '#branding', label: 'Branding' },
  { href: '#sound', label: 'Sound' },
  { href: '#motion', label: 'Motion' },
  { href: '#schools', label: 'Schools' },
  { href: '#sync', label: 'Account & sync' },
  { href: '#data', label: 'Data & backup' },
  { href: '#about', label: 'About' },
]

/* ------------------------------ school form ------------------------------ */

interface SchoolFormProps {
  initial?: School
  sourceOptions: ClassSource[]
  onDone: (message: string) => void
  onCancel: () => void
}

function SchoolForm({ initial, sourceOptions, onDone, onCancel }: SchoolFormProps) {
  const { addSchool, updateSchool } = useData()
  const { chime } = usePreferences()
  const uid = useId()

  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [level, setLevel] = useState<CEFRLevel>(initial?.level ?? 'A2')
  const [schedule, setSchedule] = useState(initial?.schedule ?? '')
  const [timezone, setTimezone] = useState(initial?.timezone ?? '')
  const [source, setSource] = useState<ClassSource>(initial?.source ?? 'SLM')
  const [focusSkills, setFocusSkills] = useState<Skill[]>(initial?.focusSkills ?? [])
  const [presets, setPresets] = useState<SubSkillPreset[]>(initial?.subskillPresets ?? [])
  const [nameError, setNameError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const options = useMemo(() => {
    const set = new Set<ClassSource>([...CLASS_SOURCES, ...sourceOptions, 'SLM'])
    set.add(source)
    return [...set]
  }, [sourceOptions, source])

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
      setNameError('Enter a school or class name.')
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
        onDone(`${trimmedName} added to your schools.`)
      }
    } catch (error) {
      console.error('SayarLog: could not save school.', error)
      setFormError('Could not save this school. Please try again.')
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-3.5">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field
          label="School / class name"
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
          label="Notes or source tag"
          htmlFor={`${uid}-description`}
          hint="Optional"
          className="sm:col-span-2"
        >
          <textarea
            id={`${uid}-description`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            placeholder="Who attends, where it meets, or a short source note"
            className="field resize-y"
          />
        </Field>

        <Field label="Default CEFR level" htmlFor={`${uid}-level`}>
          <select
            id={`${uid}-level`}
            value={level}
            onChange={(event) => setLevel(event.target.value as CEFRLevel)}
            className="field"
          >
            {CEFR_LEVELS.map((entry) => (
              <option key={entry} value={entry}>
                {entry} — {LEVEL_LABELS[entry]}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Class source" htmlFor={`${uid}-source`} hint="Kept when custom">
          <select
            id={`${uid}-source`}
            value={source}
            onChange={(event) => setSource(event.target.value)}
            className="field"
          >
            {options.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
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
      </div>

      <div>
        <p className="text-[13px] font-medium text-ink-soft">Focus skills for this school</p>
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
          {initial ? 'Save school changes' : 'Add school'}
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
      setError('A preset with that name already exists on this school.')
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
            Reusable mini-checklists for this school — for example Pattern Drills, Pronunciation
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

/* ------------------------------- main page ------------------------------- */

export function SettingsPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    schools,
    students,
    sessions,
    status,
    backend,
    cloudConfigured,
    cloudOptIn,
    setCloudOptIn,
    syncStatus,
    notice,
    runMigration,
    resetSampleData,
    resetAllData,
    deleteSchool,
  } = useData()
  const { theme, setTheme } = useTheme()
  const {
    density,
    setDensity,
    sound,
    setSound,
    motion,
    setMotion,
    motionEnabled,
    systemReducedMotion,
    logoUrl,
    setLogoUrl,
    myanmarFont,
    setMyanmarFont,
    chime,
  } = usePreferences()

  const [logoDraft, setLogoDraft] = useState(logoUrl)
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
    setLogoNote('Custom logo removed — the SL monogram is back.')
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

  const sourceOptions = useMemo(
    () => collectSources(...schools, ...students, ...sessions),
    [schools, students, sessions],
  )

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

  const handleThemeChange = (next: 'light' | 'dark') => {
    if (next === theme) return
    setTheme(next)
    chime('toggle')
  }

  const handleMotionChange = (next: MotionPreference) => {
    if (next === motion) return
    setMotion(next)
    chime('toggle')
  }

  const handleDeleteSchool = async (school: School) => {
    setSchoolError(null)
    try {
      await deleteSchool(school.id)
      setPendingDeleteId(null)
      setEditingSchoolId(null)
      setSchoolNote(`${school.name} removed. Its learners are now unassigned; their sessions remain.`)
      chime('toggle')
    } catch (error) {
      console.error('SayarLog: could not delete school.', error)
      setSchoolError(`Could not remove ${school.name}. Please try again.`)
    }
  }

  const handleMigrate = () => {
    const result = runMigration()
    setMigrationNote(
      `Checked ${result.schools} school${result.schools === 1 ? '' : 's'}, ${result.students} student${
        result.students === 1 ? '' : 's'
      } and ${result.sessions} entr${result.sessions === 1 ? 'y' : 'ies'}${
        result.legacyDetected
          ? ' — legacy fields were normalised in memory without deleting anything.'
          : ' — everything is already in the current format.'
      } (${formatRelativeDate(result.at.slice(0, 10))})`,
    )
    chime('check')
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
        'Export downloaded. It contains only schools (with sub-skill presets), students and sessions — no device preferences.',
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
          : 'All schools, students and sessions were removed from this device.'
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

  return (
    <PageTransition className="density-stack">
      <PageHeader
        eyebrow={
          <>
            <Palette size={13} aria-hidden="true" />
            Preferences &amp; data
          </>
        }
        title="Settings"
        subtitle="Tune how SayarLog looks and feels, manage your schools and sub-skill presets, and keep an eye on your data."
      />

      <nav aria-label="Settings sections" className="settings-nav flex flex-wrap gap-2">
        {NAV_LINKS.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
      </nav>

      {/* Appearance, sound, motion */}
      <section aria-labelledby="experience-heading" className="space-y-4">
        <div>
          <p className="eyebrow">Look &amp; feel</p>
          <h2
            id="experience-heading"
            className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
          >
            Appearance, sound &amp; motion
          </h2>
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Preferences are remembered on this device only and are never synced to Firestore.
          </p>
        </div>

        <div className="density-grid grid gap-4 lg:grid-cols-3">
          {/* #appearance */}
          <div id="appearance" data-tint="amber" className="glass card-pad scroll-mt-24 rounded-[26px]">
            <div className="flex items-center gap-2.5">
              <span className="skill-tile h-9 w-9" data-skill="Reading">
                <Palette size={16} aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-display text-[19px] font-medium leading-tight text-ink">
                  Theme &amp; density
                </h3>
                <p className="text-[11.5px] text-ink-mute">Matte light or matte dark</p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="detail-label">Theme</p>
                <div
                  role="group"
                  aria-label="Colour theme"
                  className="segmented mt-2 w-full sm:w-auto"
                >
                  <button
                    type="button"
                    aria-pressed={theme === 'light'}
                    onClick={() => handleThemeChange('light')}
                    className="flex-1 sm:flex-none"
                  >
                    <Sun size={13} aria-hidden="true" />
                    Light
                  </button>
                  <button
                    type="button"
                    aria-pressed={theme === 'dark'}
                    onClick={() => handleThemeChange('dark')}
                    className="flex-1 sm:flex-none"
                  >
                    <Moon size={13} aria-hidden="true" />
                    Dark
                  </button>
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-mute">
                  Warm alabaster glass with matte sage, coral, amber, indigo &amp; plum for
                  daylight; deep slate charcoal with vivid matte pastels for evening. The top-bar
                  toggle stays in sync.
                </p>
              </div>

              <div>
                <p className="detail-label">Layout density</p>
                <div
                  role="group"
                  aria-label="Layout density"
                  className="segmented mt-2 w-full sm:w-auto"
                >
                  <button
                    type="button"
                    aria-pressed={density === 'comfortable'}
                    onClick={() => handleDensityChange('comfortable')}
                    className="flex-1 sm:flex-none"
                  >
                    Comfortable
                  </button>
                  <button
                    type="button"
                    aria-pressed={density === 'compact'}
                    onClick={() => handleDensityChange('compact')}
                    className="flex-1 sm:flex-none"
                  >
                    Compact
                  </button>
                </div>
                <p className="mt-2 text-[11.5px] leading-relaxed text-ink-mute">
                  Compact tightens card padding and vertical rhythm so more fits on screen.
                </p>
              </div>
            </div>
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

            <div
              role="group"
              aria-label="Motion preference"
              className="segmented mt-4 w-full sm:w-auto"
            >
              {(
                [
                  { value: 'system', label: 'System' },
                  { value: 'on', label: 'Full' },
                  { value: 'off', label: 'Reduced' },
                ] as Array<{ value: MotionPreference; label: string }>
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={motion === option.value}
                  onClick={() => handleMotionChange(option.value)}
                  className="flex-1 sm:flex-none"
                >
                  {option.label}
                </button>
              ))}
            </div>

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
        </div>
      </section>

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
              Logo &amp; Myanmar typography
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Add your own mark for the top bar and footer. Without one, SayarLog shows the matte
              sage <span className="font-semibold text-ink">SL</span> monogram. PWA home-screen
              icons in <code className="rounded bg-input px-1 py-0.5 text-[11px]">public/icons</code>{' '}
              always stay untouched.
            </p>
          </div>
          <span className="chip border-dashed px-2.5 py-1 text-[11.5px] text-ink-soft">
            <ImageIcon size={13} aria-hidden="true" />
            {logoUrl ? 'Custom logo active' : 'SL fallback'}
          </span>
        </div>

        <div className="density-grid mt-4 grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Custom logo slot</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-[28%] border border-line bg-sage-soft shadow-soft">
                {logoDraft.trim() ? (
                  <img
                    src={logoDraft.trim()}
                    alt="Logo preview"
                    className="h-full w-full object-cover"
                    onError={() => setLogoError('That image URL could not be loaded. Check the link or upload a file.')}
                  />
                ) : (
                  <span className="font-display text-[17px] font-extrabold tracking-tight text-sage-strong">
                    SL
                  </span>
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
                Reset to SL monogram
              </button>
            ) : null}
          </div>

          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label flex items-center gap-1.5">
              <Type size={13} aria-hidden="true" />
              Burmese (မြန်မာ) font family
            </p>
            <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
              Optional. Name any Myanmar font installed on this device (for example{' '}
              <span className="font-medium text-ink">Noto Sans Myanmar</span>,{' '}
              <span className="font-medium text-ink">Padauk</span> or{' '}
              <span className="font-medium text-ink">Pyidaungsu</span>). It is applied to Burmese
              share recaps and cards; Unicode text still renders with the built-in fallback.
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
            <p className="mt-3 font-myanmar text-[13.5px] leading-relaxed text-ink-soft">
              နမူနာ — ယနေ့ သင်ခန်းစာ ကောင်းမွန်စွာ ပြီးမြောက်ပါသည်။
            </p>
            {fontNote ? (
              <p role="status" className="mt-2 flex items-start gap-1.5 text-[12px] text-sage-strong">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {fontNote}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      {/* Schools */}
      <section
        id="schools"
        aria-labelledby="schools-heading"
        data-tint="sage"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Schools &amp; classes</p>
            <h2
              id="schools-heading"
              className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
            >
              Manage schools manually
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              Add the schools, classes or cohorts you teach, with their own level, schedule,
              timezone, class source and focus skills. Removing a school unassigns its learners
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
              Add school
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
              <h3 className="font-display text-[18px] font-medium text-ink">New school</h3>
              <button
                type="button"
                onClick={() => setAddingSchool(false)}
                aria-label="Close new school form"
                className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <SchoolForm
              sourceOptions={sourceOptions}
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
            <p className="mt-3 font-display text-[18px] font-medium text-ink">No schools yet</p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
              Add your first school or class so learners can be assigned to it.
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
                        sourceOptions={sourceOptions}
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
                            title="Edit school"
                            className="btn btn-ghost h-8 w-8 rounded-full px-0 py-0"
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(pendingDelete ? null : school.id)}
                            aria-label={`Remove ${school.name}`}
                            title="Remove school"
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
                              Yes, remove school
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
              Local-first by default. Connect Firestore later when you want realtime sync — the
              toggle stays off even when Firebase credentials exist in this build.
            </p>
          </div>
          <SyncStatusBadge status={syncStatus} className="px-3 py-1.5 text-[12px]" />
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-input px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-ink">Connect Firestore later</p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
              {cloudOptIn
                ? cloudConfigured
                  ? backend === 'cloud'
                    ? 'On — syncing with Firestore when online and caching offline.'
                    : 'On — connecting to Firestore…'
                  : 'On, waiting for VITE_FIREBASE_* credentials. Local storage stays active meanwhile.'
                : cloudConfigured
                  ? 'Off — Firebase config is present, but the notebook stays on this device until you switch this on.'
                  : 'Off — no Firebase credentials are configured, so SayarLog runs fully offline in this browser.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={cloudOptIn}
              aria-label="Connect Firestore later"
              onClick={() => {
                setCloudOptIn(!cloudOptIn)
                chime('toggle')
              }}
              className="toggle"
            >
              <span className="toggle-knob" aria-hidden="true" />
            </button>
            <Link
              to="/account"
              className="btn btn-soft px-3.5 py-2 text-[12.5px] no-underline"
            >
              Open account &amp; sign-in
            </Link>
          </div>
        </div>
      </section>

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
              Back up, export or restore your notebook. Local storage is always the default; when
              Firestore is connected and opted in, both modes keep the same safe, non-destructive
              migration rules.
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
            {backend === 'cloud' ? 'Firebase Firestore sync' : 'Local device storage'}
          </span>
        </div>

        {notice ? (
          <p className="mt-4 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft">
            {notice}
          </p>
        ) : null}

        <div className="density-grid mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Schools', value: schools.length },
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
            ? 'Reads and writes sync in realtime through Firestore with IndexedDB offline persistence. The schools collection keeps the legacy "groups" name so older cloud notebooks load unchanged.'
            : 'Everything is saved in this browser under "sayarlog:data:v1" (schools, students and sessions). Clear your browser storage to start from fresh sample data, or use the actions below.'}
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
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="btn btn-ghost px-3.5 py-2 text-[12.5px]"
            >
              <RotateCcw size={14} aria-hidden="true" />
              Restore sample data
            </button>
          ) : (
            <span className="inline-flex flex-wrap items-center gap-2 rounded-full border border-danger/30 bg-[var(--chip-bg)] px-3 py-1.5">
              <span className="text-[12px] text-ink-soft">
                Restore built-in sample schools, students and sessions?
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
          )}
          <button
            type="button"
            onClick={() => {
              setResetAllOpen(true)
              setResetAllText('')
              setResetAllError(null)
            }}
            className="btn btn-danger px-3.5 py-2 text-[12.5px]"
          >
            <ShieldAlert size={14} aria-hidden="true" />
            Reset all data
          </button>
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-ink-mute">
          Exports include only schools (with their saved sub-skill presets), students and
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
              Your notebook starts on this device and only syncs when you opt in. Student-facing
              recaps hide private teacher notes and internal error tags by default, and the
              Burmese share mode keeps labels in natural Myanmar language.
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-sage-strong/30 bg-sage-soft/50 p-4">
            <div>
              <p className="detail-label">Brand mark</p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
                {logoUrl ? 'Custom logo active' : 'SL monogram fallback'}
              </p>
            </div>
            <span className="chip border-sage-strong/30 px-2.5 py-1 text-[11px]">SayarLog · SL</span>
          </div>
        </div>

        <div className="density-grid mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">CEFR pathway</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Learners move through A1 to C2 with optional sub-levels (Pre-A1 through C2) and a
              target level. Each session is assessed against the learner&apos;s current level, and
              checklists adapt their guidance to three CEFR bands: Pre-A1/A1, A2/B1 and B2/C2.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Traffic-light methodology</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Every sub-skill is rated with a three-point scale:{' '}
              <span className="font-medium text-ink">red = 0%</span> (needs re-teaching),{' '}
              <span className="font-medium text-ink">yellow = 50%</span> (developing) and{' '}
              <span className="font-medium text-ink">green = 100%</span> (solid). Skill
              percentages are the mean of rated sub-skills; overall percentage is the mean across
              every rated sub-skill in the session.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-input p-4">
            <p className="detail-label">Honest averages</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
              Unassessed skills are shown as{' '}
              <span className="font-medium italic text-ink-soft">Unassessed</span> and never
              folded in as 0%. Attendance-only entries (absent or excused registers) are kept in
              history and attendance rates but excluded from score averages.
            </p>
          </div>
        </div>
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
              This permanently removes every school (including its sub-skill presets), every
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
    </PageTransition>
  )
}
