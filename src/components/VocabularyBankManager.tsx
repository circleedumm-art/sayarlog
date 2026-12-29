import { useMemo, useRef, useState, type FormEvent } from 'react'
import { toPng } from 'html-to-image'
import {
  Check,
  FileText,
  Image as ImageIcon,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react'
import type { VocabEntry } from '../types'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { useData } from '../lib/store'
import { dedupeVocabEntries, hasMyanmarScript } from '../lib/vocab'
import { classNames, formatDate, todayInputValue } from '../lib/utils'

const copy = FEATURE_COPY.en.vocabulary
const managerCopy = copy.manager
const myManager = MY_COPY.features.vocabulary.manager

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function scriptSafe(value: string): string {
  const escaped = escapeHtml(value)
  return hasMyanmarScript(value)
    ? `<span lang="my" class="my">${escaped}</span>`
    : escaped
}

export function VocabularyBankManager() {
  const {
    vocabBank,
    students,
    addVocabEntry,
    updateVocabEntry,
    deleteVocabEntry,
    detachVocabStudent,
    attachVocabStudent,
  } = useData()

  const [search, setSearch] = useState('')
  const [studentFilter, setStudentFilter] = useState('all')
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [term, setTerm] = useState('')
  const [meaning, setMeaning] = useState('')
  const [example, setExample] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null)
  const exportRef = useRef<HTMLDivElement>(null)

  const entries = useMemo(() => dedupeVocabEntries(vocabBank), [vocabBank])
  const studentName = useMemo(() => {
    const map = new Map<string, string>()
    students.forEach((student) => map.set(student.id, student.name))
    return map
  }, [students])

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return entries
      .filter((entry) => {
        if (studentFilter !== 'all' && !(entry.studentIds ?? []).includes(studentFilter)) {
          return false
        }
        if (!needle) return true
        return `${entry.term} ${entry.meaning} ${entry.example ?? ''}`
          .toLowerCase()
          .includes(needle)
      })
      .sort((a, b) => a.term.localeCompare(b.term))
  }, [entries, search, studentFilter])

  const openAdd = () => {
    setEditingId(null)
    setTerm('')
    setMeaning('')
    setExample('')
    setFormOpen(true)
    setMessage(null)
    setError(null)
  }

  const openEdit = (entry: VocabEntry) => {
    setEditingId(entry.id)
    setTerm(entry.term)
    setMeaning(entry.meaning)
    setExample(entry.example ?? '')
    setFormOpen(true)
    setMessage(null)
    setError(null)
  }

  const closeForm = () => {
    setFormOpen(false)
    setEditingId(null)
    setError(null)
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    if (!term.trim()) {
      setError('Add a word or phrase first.')
      return
    }
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      if (editingId) {
        await updateVocabEntry(editingId, {
          term,
          meaning,
          example,
        })
      } else {
        await addVocabEntry({ term, meaning, example })
      }
      setMessage(managerCopy.saved)
      setFormOpen(false)
      setEditingId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : managerCopy.saveError)
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id: string) => {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await deleteVocabEntry(id)
      setConfirmDeleteId(null)
      setMessage(managerCopy.saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : managerCopy.saveError)
    } finally {
      setBusy(false)
    }
  }

  const detach = async (entryId: string, studentId: string) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await detachVocabStudent(entryId, studentId)
    } catch (err) {
      setError(err instanceof Error ? err.message : managerCopy.saveError)
    } finally {
      setBusy(false)
    }
  }

  const attach = async (entryId: string, studentId: string) => {
    if (!studentId || busy) return
    setBusy(true)
    setError(null)
    try {
      await attachVocabStudent(entryId, studentId)
    } catch (err) {
      setError(err instanceof Error ? err.message : managerCopy.saveError)
    } finally {
      setBusy(false)
    }
  }

  const downloadDataUrl = (dataUrl: string, fileName: string) => {
    const link = document.createElement('a')
    link.download = fileName
    link.href = dataUrl
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  const exportPng = async () => {
    if (exporting || !exportRef.current || entries.length === 0) return
    setExporting('png')
    setError(null)
    try {
      await document.fonts?.ready
      const dataUrl = await toPng(exportRef.current, {
        cacheBust: true,
        pixelRatio: window.devicePixelRatio || 1,
        backgroundColor: '#f7f2ea',
      })
      downloadDataUrl(
        dataUrl,
        `sayarlog-vocab-bank-${todayInputValue()}.png`,
      )
      setMessage('PNG vocabulary bank downloaded.')
    } catch (err) {
      console.error('SayarLog: could not export vocabulary PNG.', err)
      setError(managerCopy.exportError)
    } finally {
      setExporting(null)
    }
  }

  const exportPdf = () => {
    if (exporting || entries.length === 0) return
    setExporting('pdf')
    setError(null)
    const sorted = [...entries].sort((a, b) => a.term.localeCompare(b.term))
    const origin = window.location.origin
    const rows = sorted
      .map((entry) => {
        const attached = (entry.studentIds ?? [])
          .map((id) => studentName.get(id))
          .filter(Boolean)
        return `<tr>
          <td class="term">${scriptSafe(entry.term)}</td>
          <td>${scriptSafe(entry.meaning)}</td>
          <td class="example">${scriptSafe(entry.example ?? '')}</td>
          <td class="students">${scriptSafe(attached.join(', ') || '—')}</td>
        </tr>`
      })
      .join('')
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(managerCopy.exportTitle)}</title>
<style>
  @font-face {
    font-family: "Ovelion Regular";
    src: url("${origin}/fonts/Ovelion%20Regular.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  @font-face {
    font-family: "MyanmarSanpya";
    src: url("${origin}/fonts/MyanmarSanpya.woff2") format("woff2");
    font-weight: 400;
    font-style: normal;
    font-display: swap;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 28px 32px;
    color: #1f2933;
    background: #ffffff;
    font-family: "Ovelion Regular", "MyanmarSanpya", ui-sans-serif, system-ui, sans-serif;
    line-height: 1.55;
  }
  .my {
    font-family: "MyanmarSanpya", "Noto Sans Myanmar", "Padauk", "Myanmar Text", sans-serif;
    line-height: 1.95;
    padding: 0 0.1em;
    display: inline-block;
  }
  header { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 18px; }
  h1 { margin: 0; font-size: 22px; font-weight: 600; }
  .meta { color: #52606d; font-size: 11.5px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { text-align: left; padding: 8px 10px; border-bottom: 1.5px solid #cbd2d9; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #52606d; }
  td { padding: 9px 10px; border-bottom: 1px solid #e4e7eb; vertical-align: top; overflow-wrap: anywhere; }
  td.term { font-weight: 600; width: 22%; }
  td.example { color: #52606d; width: 28%; }
  td.students { color: #52606d; width: 20%; }
  tr { break-inside: avoid; page-break-inside: avoid; }
  @media print {
    body { padding: 12mm 14mm; }
    @page { size: A4; margin: 0; }
  }
</style>
</head>
<body>
  <header>
    <div>
      <h1>${scriptSafe(managerCopy.exportTitle)}</h1>
      <div class="meta">SayarLog · ${escapeHtml(managerCopy.exportedOn)} ${escapeHtml(formatDate(todayInputValue()))} · ${escapeHtml(managerCopy.entryCount(sorted.length))}</div>
    </div>
  </header>
  <table>
    <thead>
      <tr>
        <th>${escapeHtml(managerCopy.fields.term)}</th>
        <th>${escapeHtml(managerCopy.fields.meaning)}</th>
        <th>${escapeHtml(managerCopy.fields.example)}</th>
        <th>${escapeHtml(copy.taughtTo)}</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`
    try {
      const win = window.open('', '_blank')
      if (!win) throw new Error('Pop-up blocked.')
      win.document.open()
      win.document.write(html)
      win.document.close()
      const trigger = () => {
        win.focus()
        win.print()
      }
      if (win.document.fonts) {
        void win.document.fonts.ready.then(() => window.setTimeout(trigger, 150))
      } else {
        window.setTimeout(trigger, 350)
      }
      setMessage('PDF print view opened — choose “Save as PDF”.')
    } catch (err) {
      console.error('SayarLog: could not open vocabulary PDF view.', err)
      setError(managerCopy.exportError)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-mute"
          />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={managerCopy.searchPlaceholder}
            aria-label={managerCopy.searchPlaceholder}
            className="field w-full py-1.5 pl-8 text-[12px]"
          />
        </label>
        <select
          value={studentFilter}
          onChange={(event) => setStudentFilter(event.target.value)}
          aria-label={managerCopy.filterStudent}
          className="field w-auto py-1.5 text-[12px]"
        >
          <option value="all">
            {managerCopy.filterStudent}: {managerCopy.filterAllStudents}
          </option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name}
            </option>
          ))}
        </select>
        <span className="chip px-2 py-0.5 text-[10.5px]">
          {managerCopy.entryCount(filtered.length)}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void exportPng()}
            disabled={exporting !== null || entries.length === 0}
            className="btn btn-soft px-2.5 py-1.5 text-[11.5px]"
          >
            {exporting === 'png' ? (
              <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
            ) : (
              <ImageIcon size={12} aria-hidden="true" />
            )}
            {managerCopy.exportPng}
          </button>
          <button
            type="button"
            onClick={exportPdf}
            disabled={exporting !== null || entries.length === 0}
            className="btn btn-soft px-2.5 py-1.5 text-[11.5px]"
          >
            <FileText size={12} aria-hidden="true" />
            {managerCopy.exportPdf}
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="btn btn-primary px-3 py-1.5 text-[12px]"
          >
            <Plus size={13} aria-hidden="true" />
            {managerCopy.addEntry}
          </button>
        </div>
      </div>

      <p lang="my" className="font-myanmar my-safe text-[11px] text-ink-mute">
        {MY_COPY.features.vocabulary.subtitle}
      </p>

      {message ? (
        <p
          role="status"
          className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-2.5 py-1 text-[11px] font-medium text-sage-strong"
        >
          <Check size={11} aria-hidden="true" />
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-[12px] text-danger">
          {error}
        </p>
      ) : null}

      {formOpen ? (
        <form
          onSubmit={submit}
          className="rounded-2xl border border-sage-strong/30 bg-input p-3.5"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-medium text-ink">
              {editingId ? managerCopy.editEntry : managerCopy.addEntry}
            </p>
            <button
              type="button"
              onClick={closeForm}
              aria-label={managerCopy.cancel}
              className="rounded-full p-1 text-ink-mute hover:text-ink"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block text-[11.5px] font-medium text-ink-soft">
              <span className="mb-1 block">{managerCopy.fields.term}</span>
              <input
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                className="field py-2 text-[12.5px]"
                placeholder={copy.termPlaceholder}
                autoComplete="off"
              />
            </label>
            <label className="block text-[11.5px] font-medium text-ink-soft">
              <span className="mb-1 block">{managerCopy.fields.meaning}</span>
              <input
                value={meaning}
                onChange={(event) => setMeaning(event.target.value)}
                className="field py-2 text-[12.5px]"
                placeholder={copy.meaningPlaceholder}
                autoComplete="off"
              />
            </label>
            <label className="block text-[11.5px] font-medium text-ink-soft sm:col-span-2">
              <span className="mb-1 block">{managerCopy.fields.example}</span>
              <input
                value={example}
                onChange={(event) => setExample(event.target.value)}
                className="field py-2 text-[12.5px]"
                placeholder={copy.examplePlaceholder}
                autoComplete="off"
              />
            </label>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary px-3 py-1.5 text-[12px]"
            >
              {busy ? (
                <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
              ) : (
                <Check size={12} aria-hidden="true" />
              )}
              {busy ? managerCopy.saving : managerCopy.saveEntry}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="btn btn-ghost px-2.5 py-1.5 text-[12px]"
            >
              {managerCopy.cancel}
            </button>
            <span lang="my" className="font-myanmar my-safe text-[10.5px] text-ink-mute">
              {myManager.saveEntry}
            </span>
          </div>
        </form>
      ) : null}

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[12.5px] text-ink-mute">
          {managerCopy.empty}
        </p>
      ) : (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {filtered.map((entry) => {
            const attached = (entry.studentIds ?? []).filter((id) => studentName.has(id))
            const unattachedStudents = students.filter(
              (student) => !(entry.studentIds ?? []).includes(student.id),
            )
            return (
              <li
                key={entry.id}
                className="rounded-2xl border border-line bg-input px-3.5 py-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold leading-snug text-ink">
                      <span className={hasMyanmarScript(entry.term) ? 'font-myanmar my-safe' : undefined}>
                        {entry.term}
                      </span>
                    </p>
                    {entry.meaning ? (
                      <p className="mt-0.5 text-[12px] leading-relaxed text-ink-soft">
                        <span
                          className={hasMyanmarScript(entry.meaning) ? 'font-myanmar my-safe' : undefined}
                        >
                          {entry.meaning}
                        </span>
                      </p>
                    ) : null}
                    {entry.example ? (
                      <p className="mt-1 text-[11.5px] italic leading-relaxed text-ink-mute">
                        {entry.example}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(entry)}
                      aria-label={`${managerCopy.editEntry} ${entry.term}`}
                      title={managerCopy.editEntry}
                      className="rounded-full border border-line bg-glass p-1.5 text-ink-soft transition-colors hover:border-sage hover:text-sage-strong"
                    >
                      <Pencil size={11} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(entry.id)}
                      aria-label={`${managerCopy.deleteEntry} ${entry.term}`}
                      title={managerCopy.deleteEntry}
                      className="rounded-full border border-line bg-glass p-1.5 text-ink-mute transition-colors hover:border-danger/50 hover:text-danger"
                    >
                      <Trash2 size={11} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {confirmDeleteId === entry.id ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-[var(--chip-bg)] px-2.5 py-2 text-[11.5px]">
                    <span className="text-ink-soft">{managerCopy.deleteConfirm}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void remove(entry.id)}
                      className="btn btn-danger px-2.5 py-1 text-[11px]"
                    >
                      {managerCopy.deleteEntry}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="btn btn-ghost px-2.5 py-1 text-[11px]"
                    >
                      {managerCopy.cancel}
                    </button>
                  </div>
                ) : null}
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {attached.length > 0 ? (
                    attached.map((studentId) => (
                      <span
                        key={studentId}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-glass px-2 py-0.5 text-[10.5px] font-medium text-ink-soft"
                      >
                        {studentName.get(studentId)}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void detach(entry.id, studentId)}
                          title={copy.detachStudent}
                          aria-label={`${copy.detachStudent} ${studentName.get(studentId)}`}
                          className="rounded-full p-0.5 text-ink-mute hover:text-danger"
                        >
                          <UserMinus size={10} aria-hidden="true" />
                        </button>
                      </span>
                    ))
                  ) : (
                    <span className="text-[10.5px] text-ink-mute">{copy.noStudents}</span>
                  )}
                  {unattachedStudents.length > 0 ? (
                    <select
                      value=""
                      disabled={busy}
                      onChange={(event) => void attach(entry.id, event.target.value)}
                      aria-label={copy.attachToStudent}
                      className="rounded-full border border-dashed border-line bg-transparent px-2 py-0.5 text-[10.5px] text-ink-mute"
                    >
                      <option value="">+ {copy.attachToStudent}</option>
                      {unattachedStudents.map((student) => (
                        <option key={student.id} value={student.id}>
                          {student.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {/* Hidden export sheet captured as PNG with devicePixelRatio. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-[-10000px] top-0"
      >
        <div
          ref={exportRef}
          className="w-[720px] bg-[#f7f2ea] p-8 text-[#1f2933]"
          style={{
            fontFamily:
              '"Ovelion Regular", "MyanmarSanpya", ui-sans-serif, system-ui, sans-serif',
          }}
        >
          <div className="flex items-baseline justify-between gap-4 border-b border-[#cbd2d9] pb-3">
            <h3 className="text-[22px] font-semibold tracking-tight">
              {managerCopy.exportTitle}
            </h3>
            <span className="text-[11px] text-[#52606d]">
              SayarLog · {managerCopy.exportedOn} {formatDate(todayInputValue())}
            </span>
          </div>
          <p className="mt-2 text-[11.5px] text-[#52606d]">
            {managerCopy.entryCount(entries.length)}
          </p>
          <table className="mt-4 w-full border-collapse text-[12px]">
            <thead>
              <tr className="border-b border-[#cbd2d9] text-left text-[10px] uppercase tracking-[0.08em] text-[#52606d]">
                <th className="py-2 pr-2">{managerCopy.fields.term}</th>
                <th className="py-2 pr-2">{managerCopy.fields.meaning}</th>
                <th className="py-2 pr-2">{managerCopy.fields.example}</th>
                <th className="py-2">{copy.taughtTo}</th>
              </tr>
            </thead>
            <tbody>
              {[...entries]
                .sort((a, b) => a.term.localeCompare(b.term))
                .map((entry) => (
                  <tr key={entry.id} className="border-b border-[#e4e7eb] align-top">
                    <td className="py-2 pr-2 font-semibold">
                      <span className={classNames(hasMyanmarScript(entry.term) && 'font-myanmar my-safe')}>
                        {entry.term}
                      </span>
                    </td>
                    <td className="py-2 pr-2">
                      <span className={classNames(hasMyanmarScript(entry.meaning) && 'font-myanmar my-safe')}>
                        {entry.meaning}
                      </span>
                    </td>
                    <td className="py-2 pr-2 text-[#52606d]">
                      <span className={classNames(hasMyanmarScript(entry.example ?? '') && 'font-myanmar my-safe')}>
                        {entry.example ?? '—'}
                      </span>
                    </td>
                    <td className="py-2 text-[#52606d]">
                      <span
                        className={classNames(
                          hasMyanmarScript(
                            (entry.studentIds ?? [])
                              .map((id) => studentName.get(id))
                              .filter(Boolean)
                              .join(', '),
                          ) && 'font-myanmar my-safe',
                        )}
                      >
                        {(entry.studentIds ?? [])
                          .map((id) => studentName.get(id))
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
