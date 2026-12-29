import { useMemo, useState } from 'react'
import {
  BookOpen,
  Check,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import {
  CEFR_LEVELS,
  GRAMMAR_PARTS_OF_SPEECH,
  LEXICAL_ENTRY_KINDS,
  PRONUNCIATION_ENTRY_KINDS,
  SKILLS,
  type BankEntry,
  type BankEntryDraft,
  type CEFRLevel,
  type GrammarBankEntry,
  type KnowledgeBankKind,
  type LexicalBankEntry,
  type PronunciationBankEntry,
  type Skill,
} from '../types'
import { builtInBankEntries } from '../data/knowledgeBanks'
import { FEATURE_COPY } from '../lib/i18n'
import { useData } from '../lib/store'
import { classNames } from '../lib/utils'

const copy = FEATURE_COPY.en.banks

const BANK_KINDS: KnowledgeBankKind[] = ['lexical', 'pronunciation', 'grammar']

function bankTitle(bank: KnowledgeBankKind): string {
  return bank === 'lexical' ? copy.lexical : bank === 'pronunciation' ? copy.pronunciation : copy.grammar
}

function entryTitle(entry: BankEntry): string {
  if (entry.bank === 'lexical') return entry.term
  return entry.title
}

function entrySubtitle(entry: BankEntry): string {
  if (entry.bank === 'lexical') return `${entry.meaning}${entry.example ? ` — ${entry.example}` : ''}`
  if (entry.bank === 'pronunciation') {
    const parts = [entry.targetSound]
    if (entry.minimalPairs?.length) parts.push(entry.minimalPairs.join(' · '))
    if (entry.examplePhrases?.length) parts.push(entry.examplePhrases.join(' · '))
    return parts.join(' — ')
  }
  return `${entry.explanation}${entry.examples.length ? ` — ${entry.examples.join(' · ')}` : ''}`
}

function entryKind(entry: BankEntry): string {
  if (entry.bank === 'lexical') return copy.kinds[entry.kind]
  if (entry.bank === 'pronunciation') return copy.kinds[entry.kind]
  return copy.partsOfSpeech[entry.pos]
}

function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function emptyForm(bank: KnowledgeBankKind): Record<string, string> {
  if (bank === 'lexical') {
    return {
      cefr: 'A1.1',
      kind: 'vocabulary',
      term: '',
      meaning: '',
      example: '',
      skill: 'Vocabulary',
      notes: '',
    }
  }
  if (bank === 'pronunciation') {
    return {
      cefr: 'A1.1',
      kind: 'phoneme',
      title: '',
      targetSound: '',
      minimalPairs: '',
      examplePhrases: '',
      notes: '',
    }
  }
  return {
    cefr: 'A1.1',
    pos: 'Noun',
    title: '',
    explanation: '',
    examples: '',
    notes: '',
  }
}

function formFromEntry(entry: BankEntry): Record<string, string> {
  if (entry.bank === 'lexical') {
    return {
      cefr: entry.cefr,
      kind: entry.kind,
      term: entry.term,
      meaning: entry.meaning,
      example: entry.example ?? '',
      skill: entry.skill ?? '',
      notes: entry.notes ?? '',
    }
  }
  if (entry.bank === 'pronunciation') {
    return {
      cefr: entry.cefr,
      kind: entry.kind,
      title: entry.title,
      targetSound: entry.targetSound,
      minimalPairs: (entry.minimalPairs ?? []).join(', '),
      examplePhrases: (entry.examplePhrases ?? []).join(', '),
      notes: entry.notes ?? '',
    }
  }
  return {
    cefr: entry.cefr,
    pos: entry.pos,
    title: entry.title,
    explanation: entry.explanation,
    examples: entry.examples.join(', '),
    notes: entry.notes ?? '',
  }
}

function draftFromForm(bank: KnowledgeBankKind, form: Record<string, string>): BankEntryDraft {
  const cefr = (CEFR_LEVELS.includes(form.cefr as CEFRLevel) ? form.cefr : 'A1.1') as CEFRLevel
  const notes = form.notes?.trim() || undefined
  if (bank === 'lexical') {
    const draft: Omit<LexicalBankEntry, 'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'deleted' | 'builtIn'> = {
      bank: 'lexical',
      cefr,
      kind: LEXICAL_ENTRY_KINDS.includes(form.kind as LexicalBankEntry['kind'])
        ? (form.kind as LexicalBankEntry['kind'])
        : 'vocabulary',
      term: form.term.trim(),
      meaning: form.meaning.trim(),
      ...(form.example?.trim() ? { example: form.example.trim() } : {}),
      ...(form.skill && SKILLS.includes(form.skill as Skill) ? { skill: form.skill as Skill } : {}),
      ...(notes ? { notes } : {}),
    }
    return draft
  }
  if (bank === 'pronunciation') {
    const minimalPairs = splitList(form.minimalPairs ?? '')
    const examplePhrases = splitList(form.examplePhrases ?? '')
    const draft: Omit<
      PronunciationBankEntry,
      'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'deleted' | 'builtIn'
    > = {
      bank: 'pronunciation',
      cefr,
      kind: PRONUNCIATION_ENTRY_KINDS.includes(form.kind as PronunciationBankEntry['kind'])
        ? (form.kind as PronunciationBankEntry['kind'])
        : 'phoneme',
      title: form.title.trim(),
      targetSound: form.targetSound.trim(),
      ...(minimalPairs.length ? { minimalPairs } : {}),
      ...(examplePhrases.length ? { examplePhrases } : {}),
      ...(notes ? { notes } : {}),
    }
    return draft
  }
  const examples = splitList(form.examples ?? '')
  const draft: Omit<
    GrammarBankEntry,
    'id' | 'createdAt' | 'updatedAt' | 'ownerId' | 'deleted' | 'builtIn'
  > = {
    bank: 'grammar',
    cefr,
    pos: GRAMMAR_PARTS_OF_SPEECH.includes(form.pos as GrammarBankEntry['pos'])
      ? (form.pos as GrammarBankEntry['pos'])
      : 'Noun',
    title: form.title.trim(),
    explanation: form.explanation.trim(),
    examples,
    ...(notes ? { notes } : {}),
  }
  return draft
}

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="block text-[11.5px] font-medium text-ink-soft">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  )
}

export function KnowledgeBankManager() {
  const {
    lexicalBank,
    pronunciationBank,
    grammarBank,
    addBankEntry,
    updateBankEntry,
    deleteBankEntry,
  } = useData()
  const [bank, setBank] = useState<KnowledgeBankKind>('lexical')
  const [search, setSearch] = useState('')
  const [cefrFilter, setCefrFilter] = useState<'all' | CEFRLevel>('all')
  const [kindFilter, setKindFilter] = useState('all')
  const [skillFilter, setSkillFilter] = useState('all')
  const [posFilter, setPosFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Record<string, string>>(() => emptyForm('lexical'))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const customForBank = useMemo(() => {
    if (bank === 'lexical') return lexicalBank as BankEntry[]
    if (bank === 'pronunciation') return pronunciationBank as BankEntry[]
    return grammarBank as BankEntry[]
  }, [bank, lexicalBank, pronunciationBank, grammarBank])

  const allEntries = useMemo(
    () => [...builtInBankEntries(bank), ...customForBank],
    [bank, customForBank],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return allEntries.filter((entry) => {
      if (cefrFilter !== 'all' && entry.cefr !== cefrFilter) return false
      if (bank === 'lexical' && entry.bank === 'lexical') {
        if (kindFilter !== 'all' && entry.kind !== kindFilter) return false
        if (skillFilter !== 'all' && entry.skill !== skillFilter) return false
      } else if (bank === 'pronunciation' && entry.bank === 'pronunciation') {
        if (kindFilter !== 'all' && entry.kind !== kindFilter) return false
      } else if (bank === 'grammar' && entry.bank === 'grammar') {
        if (posFilter !== 'all' && entry.pos !== posFilter) return false
      }
      if (!term) return true
      return `${entryTitle(entry)} ${entrySubtitle(entry)} ${entryKind(entry)} ${entry.cefr}`
        .toLowerCase()
        .includes(term)
    })
  }, [allEntries, bank, cefrFilter, kindFilter, posFilter, search, skillFilter])

  const switchBank = (next: KnowledgeBankKind) => {
    setBank(next)
    setFormOpen(false)
    setEditingId(null)
    setMessage(null)
    setForm(emptyForm(next))
    setKindFilter('all')
    setSkillFilter('all')
    setPosFilter('all')
  }

  const openAdd = () => {
    setEditingId(null)
    setForm(emptyForm(bank))
    setFormOpen(true)
    setMessage(null)
  }

  const openEdit = (entry: BankEntry) => {
    setEditingId(entry.id)
    setForm(formFromEntry(entry))
    setFormOpen(true)
    setMessage(null)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setMessage(null)
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const draft = draftFromForm(bank, form)
      if (editingId) await updateBankEntry(editingId, draft)
      else await addBankEntry(draft)
      setMessage(copy.saved)
      setFormOpen(false)
      setEditingId(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : copy.saveError)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    setBusy(true)
    setMessage(null)
    try {
      await deleteBankEntry(id)
      setConfirmDeleteId(null)
      setMessage(copy.saved)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : copy.saveError)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {BANK_KINDS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => switchBank(item)}
            aria-pressed={bank === item}
            className={classNames('chip', bank === item && 'is-active')}
          >
            <BookOpen size={12} aria-hidden="true" />
            {bankTitle(item)}
            <span className="text-[10px] opacity-70">
              {builtInBankEntries(item).length +
                (item === 'lexical'
                  ? lexicalBank.length
                  : item === 'pronunciation'
                    ? pronunciationBank.length
                    : grammarBank.length)}
            </span>
          </button>
        ))}
        <button type="button" onClick={openAdd} className="btn btn-primary ml-auto px-3 py-1.5 text-[12px]">
          <Plus size={13} aria-hidden="true" />
          {copy.addEntry}
        </button>
      </div>

      <p className="text-[11.5px] leading-relaxed text-ink-mute">{copy.builtInNote}</p>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <label className="relative sm:col-span-2 lg:col-span-1">
          <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-mute" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="field w-full py-1.5 pl-8 text-[12px]"
          />
        </label>
        <select
          value={cefrFilter}
          onChange={(event) => setCefrFilter(event.target.value as 'all' | CEFRLevel)}
          aria-label={copy.filterCefr}
          className="field py-1.5 text-[12px]"
        >
          <option value="all">{copy.filterCefr}: {copy.filterAll}</option>
          {CEFR_LEVELS.map((level) => (
            <option key={level} value={level}>{level}</option>
          ))}
        </select>
        {bank === 'lexical' ? (
          <>
            <select
              value={kindFilter}
              onChange={(event) => setKindFilter(event.target.value)}
              aria-label={copy.filterKind}
              className="field py-1.5 text-[12px]"
            >
              <option value="all">{copy.filterKind}: {copy.filterAll}</option>
              {LEXICAL_ENTRY_KINDS.map((kind) => (
                <option key={kind} value={kind}>{copy.kinds[kind]}</option>
              ))}
            </select>
            <select
              value={skillFilter}
              onChange={(event) => setSkillFilter(event.target.value)}
              aria-label={copy.filterSkill}
              className="field py-1.5 text-[12px]"
            >
              <option value="all">{copy.filterSkill}: {copy.filterAll}</option>
              {SKILLS.map((skill) => (
                <option key={skill} value={skill}>{skill}</option>
              ))}
            </select>
          </>
        ) : null}
        {bank === 'pronunciation' ? (
          <select
            value={kindFilter}
            onChange={(event) => setKindFilter(event.target.value)}
            aria-label={copy.filterKind}
            className="field py-1.5 text-[12px]"
          >
            <option value="all">{copy.filterKind}: {copy.filterAll}</option>
            {PRONUNCIATION_ENTRY_KINDS.map((kind) => (
              <option key={kind} value={kind}>{copy.kinds[kind]}</option>
            ))}
          </select>
        ) : null}
        {bank === 'grammar' ? (
          <select
            value={posFilter}
            onChange={(event) => setPosFilter(event.target.value)}
            aria-label={copy.filterPos}
            className="field py-1.5 text-[12px]"
          >
            <option value="all">{copy.filterPos}: {copy.filterAll}</option>
            {GRAMMAR_PARTS_OF_SPEECH.map((pos) => (
              <option key={pos} value={pos}>{copy.partsOfSpeech[pos]}</option>
            ))}
          </select>
        ) : null}
      </div>

      {formOpen ? (
        <form onSubmit={(event) => void submit(event)} className="rounded-2xl border border-line bg-[var(--glass)] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-ink">
              {editingId ? copy.editEntry : copy.addEntry} · {bankTitle(bank)}
            </p>
            <button type="button" onClick={closeForm} className="btn btn-ghost px-2 py-1 text-[11.5px]">
              <X size={13} aria-hidden="true" />
              {copy.cancel}
            </button>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            <Field label={copy.fields.cefr}>
              <select
                value={form.cefr}
                onChange={(event) => setForm((prev) => ({ ...prev, cefr: event.target.value }))}
                className="field w-full py-1.5 text-[12px]"
              >
                {CEFR_LEVELS.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </Field>
            {bank === 'lexical' ? (
              <>
                <Field label={copy.fields.kind}>
                  <select
                    value={form.kind}
                    onChange={(event) => setForm((prev) => ({ ...prev, kind: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  >
                    {LEXICAL_ENTRY_KINDS.map((kind) => (
                      <option key={kind} value={kind}>{copy.kinds[kind]}</option>
                    ))}
                  </select>
                </Field>
                <Field label={copy.fields.term}>
                  <input
                    required
                    value={form.term}
                    onChange={(event) => setForm((prev) => ({ ...prev, term: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.meaning}>
                  <input
                    required
                    value={form.meaning}
                    onChange={(event) => setForm((prev) => ({ ...prev, meaning: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.example}>
                  <input
                    value={form.example}
                    onChange={(event) => setForm((prev) => ({ ...prev, example: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.skill}>
                  <select
                    value={form.skill}
                    onChange={(event) => setForm((prev) => ({ ...prev, skill: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  >
                    <option value="">—</option>
                    {SKILLS.map((skill) => (
                      <option key={skill} value={skill}>{skill}</option>
                    ))}
                  </select>
                </Field>
              </>
            ) : null}
            {bank === 'pronunciation' ? (
              <>
                <Field label={copy.fields.kind}>
                  <select
                    value={form.kind}
                    onChange={(event) => setForm((prev) => ({ ...prev, kind: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  >
                    {PRONUNCIATION_ENTRY_KINDS.map((kind) => (
                      <option key={kind} value={kind}>{copy.kinds[kind]}</option>
                    ))}
                  </select>
                </Field>
                <Field label={copy.fields.title}>
                  <input
                    required
                    value={form.title}
                    onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.targetSound}>
                  <input
                    required
                    value={form.targetSound}
                    onChange={(event) => setForm((prev) => ({ ...prev, targetSound: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.minimalPairs}>
                  <input
                    value={form.minimalPairs}
                    onChange={(event) => setForm((prev) => ({ ...prev, minimalPairs: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.examplePhrases}>
                  <input
                    value={form.examplePhrases}
                    onChange={(event) => setForm((prev) => ({ ...prev, examplePhrases: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
              </>
            ) : null}
            {bank === 'grammar' ? (
              <>
                <Field label={copy.fields.pos}>
                  <select
                    value={form.pos}
                    onChange={(event) => setForm((prev) => ({ ...prev, pos: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  >
                    {GRAMMAR_PARTS_OF_SPEECH.map((pos) => (
                      <option key={pos} value={pos}>{copy.partsOfSpeech[pos]}</option>
                    ))}
                  </select>
                </Field>
                <Field label={copy.fields.title}>
                  <input
                    required
                    value={form.title}
                    onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.explanation}>
                  <input
                    required
                    value={form.explanation}
                    onChange={(event) => setForm((prev) => ({ ...prev, explanation: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
                <Field label={copy.fields.examples}>
                  <input
                    value={form.examples}
                    onChange={(event) => setForm((prev) => ({ ...prev, examples: event.target.value }))}
                    className="field w-full py-1.5 text-[12px]"
                  />
                </Field>
              </>
            ) : null}
            <div className="sm:col-span-2">
              <Field label={copy.fields.notes}>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
                  className="field w-full py-1.5 text-[12px]"
                />
              </Field>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="submit" disabled={busy} className="btn btn-primary px-3 py-1.5 text-[12px]">
              {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} />}
              {busy ? copy.saving : copy.saveEntry}
            </button>
            {message ? <span className="text-[11.5px] text-ink-soft">{message}</span> : null}
          </div>
        </form>
      ) : message ? (
        <p className="text-[11.5px] text-ink-soft">{message}</p>
      ) : null}

      <p className="text-[11px] font-medium text-ink-mute">
        {copy.entryCount(filtered.length)}
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[12px] text-ink-mute">
          {copy.empty}
        </p>
      ) : (
        <ul className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
          {filtered.map((entry) => (
            <li key={`${entry.bank}-${entry.id}`} className="rounded-2xl border border-line bg-input px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-[13px] font-semibold text-ink">{entryTitle(entry)}</p>
                    <span className="chip px-1.5 py-0.5 text-[10px]">{entry.cefr}</span>
                    <span className="chip px-1.5 py-0.5 text-[10px]">{entryKind(entry)}</span>
                    <span className="chip border-dashed px-1.5 py-0.5 text-[10px]">
                      {entry.builtIn ? copy.builtIn : copy.custom}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-[12px] leading-relaxed text-ink-soft">
                    {entrySubtitle(entry)}
                  </p>
                  {entry.notes ? (
                    <p className="mt-1 text-[11.5px] text-ink-mute">{entry.notes}</p>
                  ) : null}
                </div>
                {!entry.builtIn ? (
                  confirmDeleteId === entry.id ? (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void remove(entry.id)}
                        className="btn btn-danger px-2 py-1 text-[11px]"
                      >
                        {copy.deleteEntry}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="btn btn-ghost px-2 py-1 text-[11px]"
                      >
                        {copy.cancel}
                      </button>
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(entry)}
                        aria-label={copy.editEntry}
                        className="btn btn-ghost px-2 py-1 text-[11px]"
                      >
                        <Pencil size={12} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        aria-label={copy.deleteEntry}
                        className="btn btn-ghost px-2 py-1 text-[11px] text-danger"
                      >
                        <Trash2 size={12} aria-hidden="true" />
                      </button>
                    </div>
                  )
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Compact searchable picker used inside LogSession topic blocks. */
export function KnowledgeBankPicker({
  onInsert,
  defaultSkill,
  defaultCefr,
}: {
  onInsert: (entry: BankEntry) => void
  defaultSkill?: Skill
  defaultCefr?: CEFRLevel
}) {
  const { lexicalBank, pronunciationBank, grammarBank } = useData()
  const [open, setOpen] = useState(false)
  const [bank, setBank] = useState<KnowledgeBankKind>('lexical')
  const [search, setSearch] = useState('')
  const [cefr, setCefr] = useState<'all' | CEFRLevel>(defaultCefr ?? 'all')

  const entries = useMemo(() => {
    const custom =
      bank === 'lexical'
        ? (lexicalBank as BankEntry[])
        : bank === 'pronunciation'
          ? (pronunciationBank as BankEntry[])
          : (grammarBank as BankEntry[])
    const term = search.trim().toLowerCase()
    return [...builtInBankEntries(bank), ...custom].filter((entry) => {
      if (cefr !== 'all' && entry.cefr !== cefr) return false
      if (
        bank === 'lexical' &&
        entry.bank === 'lexical' &&
        defaultSkill &&
        entry.skill &&
        entry.skill !== defaultSkill
      ) {
        return false
      }
      if (!term) return true
      return `${entryTitle(entry)} ${entrySubtitle(entry)} ${entryKind(entry)}`
        .toLowerCase()
        .includes(term)
    })
  }, [bank, cefr, defaultSkill, grammarBank, lexicalBank, pronunciationBank, search])

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-soft px-2.5 py-1 text-[11.5px]"
      >
        <BookOpen size={12} aria-hidden="true" />
        {copy.pickerTitle}
      </button>
    )
  }

  return (
    <div className="w-full rounded-2xl border border-line bg-[var(--glass)] p-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {BANK_KINDS.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setBank(item)}
            aria-pressed={bank === item}
            className={classNames('chip px-2 py-0.5 text-[11px]', bank === item && 'is-active')}
          >
            {bankTitle(item)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn btn-ghost ml-auto px-2 py-0.5 text-[11px]"
        >
          <X size={12} aria-hidden="true" />
          {copy.cancel}
        </button>
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-mute" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.searchPlaceholder}
            className="field w-full py-1.5 pl-8 text-[12px]"
          />
        </div>
        <select
          value={cefr}
          onChange={(event) => setCefr(event.target.value as 'all' | CEFRLevel)}
          aria-label={copy.filterCefr}
          className="field py-1.5 text-[12px]"
        >
          <option value="all">{copy.filterAll} CEFR</option>
          {CEFR_LEVELS.map((level) => (
            <option key={level} value={level}>{level}</option>
          ))}
        </select>
      </div>
      <ul className="mt-2 max-h-52 space-y-1.5 overflow-y-auto pr-1">
        {entries.length === 0 ? (
          <li className="py-3 text-center text-[12px] text-ink-mute">{copy.empty}</li>
        ) : (
          entries.map((entry) => (
            <li
              key={`${entry.bank}-${entry.id}`}
              className="flex items-center justify-between gap-2 rounded-xl border border-line bg-input px-2.5 py-2"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-medium text-ink">
                  {entryTitle(entry)}{' '}
                  <span className="font-normal text-ink-mute">
                    · {entry.cefr} · {entryKind(entry)}
                  </span>
                </p>
                <p className="truncate text-[11px] text-ink-soft">{entrySubtitle(entry)}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onInsert(entry)
                  setOpen(false)
                }}
                className="btn btn-primary shrink-0 px-2.5 py-1 text-[11px]"
              >
                <Plus size={11} aria-hidden="true" />
                {FEATURE_COPY.en.topics.insert}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
