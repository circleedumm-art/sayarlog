import { useMemo, useState, type KeyboardEvent } from 'react'
import { BookOpen, Plus, Sparkles, Trash2 } from 'lucide-react'
import type { SessionVocabItem, VocabEntry } from '../types'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { useData } from '../lib/store'
import {
  dedupeVocabEntries,
  hasMyanmarScript,
  normalizeVocabKey,
  parseVocabLine,
} from '../lib/vocab'
import { classNames } from '../lib/utils'

const copy = FEATURE_COPY.en.vocabulary
const myCopy = MY_COPY.features.vocabulary

function cleanItem(item: SessionVocabItem): SessionVocabItem | null {
  const term = item.term.replace(/\s+/g, ' ').trim().slice(0, 240)
  if (!term) return null
  const meaning = item.meaning.replace(/\s+/g, ' ').trim().slice(0, 600)
  const example = item.example?.replace(/\s+/g, ' ').trim().slice(0, 600)
  return {
    term,
    meaning,
    ...(example ? { example } : {}),
  }
}

function mergeItem(list: SessionVocabItem[], item: SessionVocabItem): SessionVocabItem[] {
  const cleaned = cleanItem(item)
  if (!cleaned) return list
  const key = normalizeVocabKey(cleaned.term)
  const index = list.findIndex((entry) => normalizeVocabKey(entry.term) === key)
  if (index < 0) return [...list, cleaned]
  const existing = list[index]
  const merged: SessionVocabItem = {
    term: cleaned.term || existing.term,
    meaning: cleaned.meaning || existing.meaning,
    ...(cleaned.example || existing.example
      ? { example: cleaned.example || existing.example }
      : {}),
  }
  if (
    merged.term === existing.term &&
    merged.meaning === existing.meaning &&
    merged.example === existing.example
  ) {
    return list
  }
  return list.map((entry, entryIndex) => (entryIndex === index ? merged : entry))
}

function entryToItem(entry: VocabEntry): SessionVocabItem {
  return {
    term: entry.term,
    meaning: entry.meaning,
    ...(entry.example ? { example: entry.example } : {}),
  }
}

export interface VocabularyComposerProps {
  items: SessionVocabItem[]
  onChange: (items: SessionVocabItem[]) => void
  /** Student ids currently being logged (one learner or the class register). */
  studentIds?: string[]
}

/**
 * Vocabulary taught in a session. Autocompletes from the combined teacher bank
 * (`users/{uid}/vocabBank`) and surfaces words already taught to other learners.
 */
export function VocabularyComposer({
  items,
  onChange,
  studentIds = [],
}: VocabularyComposerProps) {
  const { vocabBank, students } = useData()
  const [input, setInput] = useState('')
  const [focused, setFocused] = useState(false)

  const studentNames = useMemo(
    () => new Map(students.map((student) => [student.id, student.name])),
    [students],
  )
  const activeEntries = useMemo(
    () =>
      dedupeVocabEntries(vocabBank)
        .slice()
        .sort((a, b) => a.term.localeCompare(b.term)),
    [vocabBank],
  )
  const currentItemKeys = useMemo(
    () => new Set(items.map((item) => normalizeVocabKey(item.term))),
    [items],
  )
  const currentStudentIds = useMemo(() => new Set(studentIds), [studentIds])

  const entryKey = (entry: VocabEntry) =>
    entry.normalizedKey || normalizeVocabKey(entry.term)

  const needle = input.trim().toLowerCase()
  const suggestions = useMemo(() => {
    if (!needle) return []
    return activeEntries
      .filter((entry) => !currentItemKeys.has(entryKey(entry)))
      .filter((entry) => {
        const haystack = `${entry.term} ${entry.meaning} ${entry.example ?? ''}`.toLowerCase()
        return haystack.includes(needle)
      })
      .sort((a, b) => {
        const aStarts = a.term.toLowerCase().startsWith(needle) ? 0 : 1
        const bStarts = b.term.toLowerCase().startsWith(needle) ? 0 : 1
        return aStarts - bStarts || a.term.localeCompare(b.term)
      })
      .slice(0, 6)
  }, [activeEntries, currentItemKeys, needle])

  const alreadyTaughtOthers = useMemo(() => {
    return activeEntries
      .filter((entry) => !currentItemKeys.has(entryKey(entry)))
      .filter((entry) =>
        (entry.studentIds ?? []).some((studentId) => !currentStudentIds.has(studentId)),
      )
      .filter((entry) => {
        if (!needle) return true
        const haystack = `${entry.term} ${entry.meaning} ${entry.example ?? ''}`.toLowerCase()
        return haystack.includes(needle)
      })
      .slice(0, 12)
  }, [activeEntries, currentItemKeys, currentStudentIds, needle])

  const commitValue = (value: string) => {
    const lines = value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length === 0) return
    let next = items
    lines.forEach((line) => {
      const parsed = parseVocabLine(line)
      if (!parsed) return
      const key = normalizeVocabKey(parsed.term)
      const match = activeEntries.find(
        (entry) => entry.normalizedKey === key || normalizeVocabKey(entry.term) === key,
      )
      const item: SessionVocabItem = {
        term: parsed.term,
        meaning: parsed.meaning || match?.meaning || '',
        ...(match?.example ? { example: match.example } : {}),
      }
      next = mergeItem(next, item)
    })
    if (next !== items) onChange(next)
    setInput('')
  }

  const addExisting = (entry: VocabEntry) => {
    const next = mergeItem(items, entryToItem(entry))
    if (next !== items) onChange(next)
    setInput('')
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      commitValue(input)
      return
    }
    if (event.key === 'Escape') {
      setInput('')
      event.currentTarget.blur()
    }
  }

  const updateItem = (index: number, patch: Partial<SessionVocabItem>) => {
    onChange(
      items.map((item, itemIndex) => {
        if (itemIndex !== index) return item
        const merged = { ...item, ...patch }
        if (!merged.example?.trim()) delete merged.example
        return merged
      }),
    )
  }

  const removeItem = (index: number) => {
    onChange(items.filter((_, itemIndex) => itemIndex !== index))
  }

  const showSuggestions = focused && needle.length > 0 && activeEntries.length > 0

  return (
    <section
      aria-label={copy.composerTitle}
      className="rounded-2xl border border-line bg-input p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-ink">
            <BookOpen size={14} className="text-[var(--warm)]" aria-hidden="true" />
            {copy.composerTitle}
            <span
              lang="my"
              className="font-myanmar my-safe text-[11px] font-normal text-ink-mute"
            >
              {myCopy.composerTitle}
            </span>
          </p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">{copy.composerHint}</p>
        </div>
        <span className="chip px-2 py-0.5 text-[10.5px] tabular-nums">
          {items.length}
        </span>
      </div>

      <div className="relative mt-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            value={input}
            onChange={(event) => {
              const value = event.target.value
              if (value.includes('\n')) {
                commitValue(value)
                return
              }
              setInput(value)
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder={copy.placeholder}
            aria-label={copy.placeholder}
            autoComplete="off"
            className="field flex-1 py-2 text-[12.5px]"
          />
          <button
            type="button"
            onClick={() => commitValue(input)}
            disabled={!input.trim()}
            className="btn btn-primary shrink-0 px-3 py-2 text-[12px]"
          >
            <Plus size={13} aria-hidden="true" />
            {copy.addItem}
          </button>
        </div>

        {showSuggestions ? (
          <div
            role="listbox"
            aria-label={copy.suggestionsTitle}
            className="glass-strong absolute left-0 right-0 top-full z-20 mt-1.5 max-h-64 overflow-auto rounded-2xl border border-line p-1.5 shadow-lg"
          >
            <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-mute">
              {copy.suggestionsTitle}
            </p>
            {suggestions.length > 0 ? (
              suggestions.map((entry) => {
                const names = (entry.studentIds ?? [])
                  .map((studentId) => studentNames.get(studentId))
                  .filter(Boolean)
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="option"
                    aria-selected={false}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => addExisting(entry)}
                    className="flex w-full items-start gap-2 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[var(--chip-bg)]"
                  >
                    <Sparkles
                      size={12}
                      className="mt-0.5 shrink-0 text-[var(--warm)]"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={classNames(
                          'block truncate text-[12.5px] font-medium text-ink',
                          hasMyanmarScript(entry.term) && 'font-myanmar my-safe',
                        )}
                      >
                        {entry.term}
                      </span>
                      {entry.meaning ? (
                        <span
                          className={classNames(
                            'block truncate text-[11px] text-ink-mute',
                            hasMyanmarScript(entry.meaning) && 'font-myanmar my-safe',
                          )}
                        >
                          {entry.meaning}
                        </span>
                      ) : null}
                      {names.length > 0 ? (
                        <span className="mt-0.5 block truncate text-[10px] text-ink-mute">
                          {copy.taughtTo}: {names.join(', ')}
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })
            ) : (
              <p className="px-2 py-2 text-[11.5px] text-ink-mute">{copy.noSuggestions}</p>
            )}
          </div>
        ) : null}
      </div>

      {items.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {items.map((item, index) => {
            const key = normalizeVocabKey(item.term)
            const matched = activeEntries.find(
              (entry) => entry.normalizedKey === key || normalizeVocabKey(entry.term) === key,
            )
            const others = (matched?.studentIds ?? [])
              .filter((studentId) => !currentStudentIds.has(studentId))
              .map((studentId) => studentNames.get(studentId))
              .filter(Boolean)
            return (
              <li
                key={`${key}-${index}`}
                className="rounded-xl border border-line bg-[var(--chip-bg)] p-2.5"
              >
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_auto]">
                  <input
                    value={item.term}
                    onChange={(event) => updateItem(index, { term: event.target.value })}
                    placeholder={copy.termPlaceholder}
                    aria-label={copy.termPlaceholder}
                    className={classNames(
                      'field py-1.5 text-[12px]',
                      hasMyanmarScript(item.term) && 'font-myanmar my-safe',
                    )}
                  />
                  <input
                    value={item.meaning}
                    onChange={(event) => updateItem(index, { meaning: event.target.value })}
                    placeholder={copy.meaningPlaceholder}
                    aria-label={copy.meaningPlaceholder}
                    className={classNames(
                      'field py-1.5 text-[12px]',
                      hasMyanmarScript(item.meaning) && 'font-myanmar my-safe',
                    )}
                  />
                  <input
                    value={item.example ?? ''}
                    onChange={(event) => updateItem(index, { example: event.target.value })}
                    placeholder={copy.examplePlaceholder}
                    aria-label={copy.examplePlaceholder}
                    className="field py-1.5 text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    aria-label={copy.removeItem}
                    title={copy.removeItem}
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-start rounded-full border border-line bg-glass text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </div>
                {others.length > 0 ? (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1 text-[10.5px] text-ink-mute">
                    <span className="inline-flex items-center gap-1 rounded-full bg-sage-soft px-2 py-0.5 font-medium text-sage-strong">
                      <Sparkles size={9} aria-hidden="true" />
                      {copy.alreadyTaughtOthers}
                    </span>
                    <span>{others.join(', ')}</span>
                  </p>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}

      {alreadyTaughtOthers.length > 0 ? (
        <div className="mt-3">
          <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-ink-soft">
            <Sparkles size={11} className="text-[var(--warm)]" aria-hidden="true" />
            {copy.alreadyTaughtOthers}
            <span className="font-normal text-ink-mute">· {copy.suggestionsHint}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {alreadyTaughtOthers.map((entry) => {
              const names = (entry.studentIds ?? [])
                .map((studentId) => studentNames.get(studentId))
                .filter(Boolean)
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => addExisting(entry)}
                  title={`${entry.term}${entry.meaning ? ` — ${entry.meaning}` : ''}${
                    names.length > 0 ? ` · ${copy.taughtTo}: ${names.join(', ')}` : ''
                  }`}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-line bg-glass px-2.5 py-1 text-[11px] text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
                >
                  <Plus size={10} aria-hidden="true" />
                  <span
                    className={classNames(
                      'max-w-[180px] truncate font-medium text-ink',
                      hasMyanmarScript(entry.term) && 'font-myanmar my-safe',
                    )}
                  >
                    {entry.term}
                  </span>
                  {names.length > 0 ? (
                    <span className="max-w-[120px] truncate text-[10px] text-ink-mute">
                      {names[0]}
                      {names.length > 1 ? ` +${names.length - 1}` : ''}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}

      <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-mute">{copy.savedNote}</p>
    </section>
  )
}
