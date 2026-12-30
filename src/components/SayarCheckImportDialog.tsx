import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  FileJson,
  LoaderCircle,
  Upload,
  X,
} from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { useData } from '../lib/store'
import { classNames } from '../lib/utils'
import {
  buildExamRecordFromSubmission,
  hasImportedSubmission,
  matchSubmissionsToStudents,
  parseSayarCheckPayload,
  sayarCheckSourceTag,
  sayarCheckSubmissionKeyFor,
  type SayarCheckMatchedSubmission,
} from '../services/sayarcheckBridge'
import type {
  SayarCheckPayload,
  SayarCheckSubmission,
  Student,
} from '../types'

interface SayarCheckImportDialogProps {
  open: boolean
  onClose: () => void
  /** Highlight/apply the submission belonging to this learner after import. */
  focusStudentId?: string
  onImported?: (summary: { imported: number; skipped: number; students: string[] }) => void
  onApplyToSession?: (
    payload: SayarCheckPayload,
    submission: SayarCheckSubmission,
    student: Student,
  ) => void
}

interface PreviewRow {
  index: number
  submission: SayarCheckSubmission
  matched?: SayarCheckMatchedSubmission<Student>
  alreadyImported: boolean
  warning?: string
}

function StatusPill({ status }: { status: SayarCheckSubmission['status'] }) {
  const pending = status === 'pending_review'
  return (
    <span
      className={classNames(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap',
        pending
          ? 'border-amber/45 bg-amber-soft text-[var(--warm)]'
          : 'border-sage-strong/40 bg-sage-soft text-sage-strong',
      )}
    >
      {pending ? 'Pending review' : 'Graded'}
    </span>
  )
}

/**
 * Shared SayarCheck score import modal/drawer. Accepts pasted JSON or a
 * `.json` file, previews student matches, and writes selected scores into each
 * matched learner's exam records with dedupe metadata.
 */
export function SayarCheckImportDialog({
  open,
  onClose,
  focusStudentId,
  onImported,
  onApplyToSession,
}: SayarCheckImportDialogProps) {
  const { students, updateStudent } = useData()
  const { setSayarCheckConfig, chime, motionEnabled } = usePreferences()

  const [rawJson, setRawJson] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [skipImported, setSkipImported] = useState(true)
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{
    imported: number
    skipped: number
    students: string[]
  } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const payload = useMemo(() => parseSayarCheckPayload(rawJson), [rawJson])
  const hasRaw = rawJson.trim().length > 0

  const matchResult = useMemo(
    () => matchSubmissionsToStudents(payload?.submissions ?? [], students),
    [payload, students],
  )

  const rows = useMemo<PreviewRow[]>(() => {
    if (!payload) return []
    const matchedBySubmission = new Map<
      SayarCheckSubmission,
      SayarCheckMatchedSubmission<Student>
    >()
    matchResult.matched.forEach((entry) => {
      matchedBySubmission.set(entry.submission, entry)
    })
    const warningBySubmission = new Map<SayarCheckSubmission, string>()
    matchResult.unmatched.forEach((entry) => {
      warningBySubmission.set(entry.submission, entry.warning)
    })
    return payload.submissions.map((submission, index) => {
      const matched = matchedBySubmission.get(submission)
      return {
        index,
        submission,
        matched,
        alreadyImported: matched
          ? hasImportedSubmission(matched.student.exams, submission, matched.student.id)
          : false,
        warning: warningBySubmission.get(submission),
      }
    })
  }, [payload, matchResult])

  const selectableRows = useMemo(
    () =>
      rows.filter(
        (row) =>
          row.matched && !(skipImported && row.alreadyImported),
      ),
    [rows, skipImported],
  )

  const selectedRows = useMemo(
    () =>
      selectableRows.filter((row) => selected.has(row.index)),
    [selectableRows, selected],
  )

  useEffect(() => {
    if (!open) {
      setRawJson('')
      setFileName(null)
      setFileError(null)
      setError(null)
      setResult(null)
      setSelected(new Set())
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const next = new Set<number>()
    rows.forEach((row) => {
      if (!row.matched) return
      if (skipImported && row.alreadyImported) return
      next.add(row.index)
    })
    setSelected(next)
  }, [open, rows, skipImported])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, busy, onClose])

  const handleFile = (file: File | undefined) => {
    if (!file) return
    setFileError(null)
    setError(null)
    setResult(null)
    if (
      !file.name.toLowerCase().endsWith('.json') &&
      file.type !== 'application/json'
    ) {
      setFileError('Choose a SayarCheck .json export file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError('That file is larger than 5 MB. Export only the results you need.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setFileError('Could not read that file. Try pasting the JSON instead.')
        return
      }
      setRawJson(reader.result)
      setFileName(file.name)
    }
    reader.onerror = () => {
      setFileError('Could not read that file. Try pasting the JSON instead.')
    }
    reader.readAsText(file)
  }

  const handleFileInput = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0])
    event.target.value = ''
  }

  const toggleRow = (index: number, row: PreviewRow) => {
    if (!row.matched || (skipImported && row.alreadyImported)) return
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
  }

  const allSelectableSelected =
    selectableRows.length > 0 &&
    selectableRows.every((row) => selected.has(row.index))

  const toggleAll = () => {
    if (allSelectableSelected) {
      setSelected(new Set())
      return
    }
    setSelected(new Set(selectableRows.map((row) => row.index)))
  }

  const handleImport = async () => {
    if (!payload || busy || selectedRows.length === 0) return
    setBusy(true)
    setError(null)
    setResult(null)

    const grouped = new Map<
      string,
      { student: Student; submissions: SayarCheckSubmission[] }
    >()
    selectedRows.forEach((row) => {
      if (!row.matched) return
      const student = row.matched.student
      const existing = grouped.get(student.id)
      if (existing) existing.submissions.push(row.submission)
      else grouped.set(student.id, { student, submissions: [row.submission] })
    })

    let importedCount = 0
    const updatedStudentIds: string[] = []
    try {
      for (const { student, submissions } of grouped.values()) {
        const existingExams = student.exams ?? []
        const nextExams = [...existingExams]
        let addedForStudent = 0
        submissions.forEach((submission) => {
          if (skipImported && hasImportedSubmission(nextExams, submission, student.id)) {
            return
          }
          const record = buildExamRecordFromSubmission(submission, student)
          nextExams.push(record)
          importedCount += 1
          addedForStudent += 1
        })
        if (addedForStudent > 0) {
          await updateStudent(student.id, { exams: nextExams })
          updatedStudentIds.push(student.id)
        }
      }

      if (importedCount > 0) {
        setSayarCheckConfig({ lastImportedAt: new Date().toISOString() })
        if (focusStudentId && onApplyToSession && payload) {
          const focusRow = selectedRows.find(
            (row) => row.matched?.student.id === focusStudentId,
          )
          if (focusRow?.matched) {
            onApplyToSession(
              payload,
              focusRow.submission,
              focusRow.matched.student,
            )
          }
        }
      }

      const skipped = rows.length - importedCount
      const summary = {
        imported: importedCount,
        skipped: Math.max(0, skipped),
        students: updatedStudentIds,
      }
      setResult(summary)
      onImported?.(summary)
      chime(importedCount > 0 ? 'success' : 'toggle')
    } catch (importError) {
      console.error('SayarLog: could not import SayarCheck scores.', importError)
      setError(
        'Could not save the imported scores. Check your connection and try again.',
      )
      chime('error')
    } finally {
      setBusy(false)
    }
  }

  const payloadSummary = payload
    ? [
        payload.title,
        payload.mode,
        payload.shareCode ? `#${payload.shareCode}` : '',
        payload.examId,
      ]
        .filter(Boolean)
        .join(' · ')
    : ''

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={motionEnabled ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={motionEnabled ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: motionEnabled ? 0.18 : 0 }}
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-4"
        >
          <button
            type="button"
            aria-label="Close SayarCheck import dialog"
            onClick={() => {
              if (!busy) onClose()
            }}
            className="absolute inset-0 cursor-default bg-[var(--overlay)] backdrop-blur-[3px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sayarcheck-import-heading"
            initial={motionEnabled ? { opacity: 0, y: 14, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 0, y: 8, scale: 0.98 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
            className="glass-strong relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line bg-input text-ink-soft">
                  <FileJson size={18} aria-hidden="true" />
                </span>
                <div>
                  <p className="eyebrow">Connected Apps · SayarCheck</p>
                  <h2
                    id="sayarcheck-import-heading"
                    className="section-heading mt-0.5 font-display text-[21px] font-medium leading-tight text-ink"
                  >
                    Import exam scores
                  </h2>
                  <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
                    Paste a SayarCheck JSON export or upload the exported{' '}
                    <code className="font-mono text-[10.5px]">.json</code> file.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!busy) onClose()
                }}
                disabled={busy}
                aria-label="Close SayarCheck import dialog"
                className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6">
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <label htmlFor="sayarcheck-json-input" className="detail-label block">
                    SayarCheck JSON
                  </label>
                  <textarea
                    id="sayarcheck-json-input"
                    value={rawJson}
                    onChange={(event) => {
                      setRawJson(event.target.value)
                      setFileName(null)
                      setError(null)
                      setResult(null)
                    }}
                    rows={5}
                    className="field mt-1.5 min-h-[118px] resize-y font-mono text-[11px] leading-relaxed"
                    placeholder='{"examId":"...","title":"...","results":[...]} or a single submission record'
                    spellCheck={false}
                  />
                </div>
                <div className="flex flex-col justify-end gap-2 lg:w-44">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileInput}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="btn btn-soft w-full px-3.5 py-2 text-[12px]"
                  >
                    <Upload size={13} aria-hidden="true" />
                    Upload .json file
                  </button>
                  {fileName ? (
                    <p className="truncate text-[11px] text-ink-mute" title={fileName}>
                      Loaded: {fileName}
                    </p>
                  ) : null}
                  {rawJson ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRawJson('')
                        setFileName(null)
                        setError(null)
                        setResult(null)
                      }}
                      className="btn btn-ghost w-full px-3.5 py-2 text-[12px]"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              {fileError ? (
                <p role="alert" className="text-[12px] leading-relaxed text-danger">
                  {fileError}
                </p>
              ) : null}

              {hasRaw && !payload ? (
                <div className="flex items-start gap-2 rounded-2xl border border-danger/30 px-3.5 py-3 text-[12px] leading-relaxed text-danger">
                  <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-medium">Could not read that SayarCheck payload.</p>
                    <p className="mt-0.5 text-ink-soft">
                      Check that you pasted the complete exported JSON or a single submission
                      record with a student name or studentRef and a score.
                    </p>
                  </div>
                </div>
              ) : null}

              {payload ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-ink">
                        {payloadSummary || 'SayarCheck export'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-mute">
                        {payload.submissions.length} submission
                        {payload.submissions.length === 1 ? '' : 's'} ·{' '}
                        {matchResult.matched.length} matched ·{' '}
                        {matchResult.unmatched.length} unmatched
                      </p>
                    </div>
                    <span className="chip px-2.5 py-1 text-[10.5px]">
                      {sayarCheckSourceTag(payload.examId)}
                    </span>
                  </div>

                  {rows.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-[12px] text-ink-mute">
                      This export has no submissions to import.
                    </p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-ink-soft">
                          <input
                            type="checkbox"
                            checked={skipImported}
                            onChange={(event) => {
                              setSkipImported(event.target.checked)
                              setResult(null)
                            }}
                            className="h-4 w-4 accent-[var(--accent-primary)]"
                          />
                          Skip already-imported submissions
                          <span className="text-[10.5px] text-ink-mute">
                            (examId + studentRef + submittedAt)
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={toggleAll}
                          disabled={selectableRows.length === 0}
                          className="text-[11.5px] font-medium text-ink-soft underline decoration-line underline-offset-2 hover:text-ink disabled:opacity-45"
                        >
                          {allSelectableSelected ? 'Clear selection' : 'Select all matched'}
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-2xl border border-line">
                        <table className="w-full min-w-[720px] border-collapse text-left">
                          <thead className="bg-input text-[10.5px] uppercase tracking-[0.08em] text-ink-mute">
                            <tr>
                              <th className="w-10 px-3 py-2.5">
                                <span className="sr-only">Select</span>
                              </th>
                              <th className="px-3 py-2.5">Student match</th>
                              <th className="px-3 py-2.5">Exam</th>
                              <th className="px-3 py-2.5">Score</th>
                              <th className="px-3 py-2.5">Status</th>
                              <th className="px-3 py-2.5">Import</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((row) => {
                              const { submission, matched } = row
                              const disabled =
                                !matched || (skipImported && row.alreadyImported)
                              const checked = selected.has(row.index) && !disabled
                              return (
                                <tr
                                  key={`${sayarCheckSubmissionKeyFor(submission)}-${row.index}`}
                                  className={classNames(
                                    'border-t border-line align-top text-[12px]',
                                    disabled ? 'opacity-70' : '',
                                  )}
                                >
                                  <td className="px-3 py-3">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={disabled || busy}
                                      onChange={() => toggleRow(row.index, row)}
                                      aria-label={`Import ${submission.studentName || 'submission'}`}
                                      className="mt-0.5 h-4 w-4 accent-[var(--accent-primary)]"
                                    />
                                  </td>
                                  <td className="px-3 py-3">
                                    {matched ? (
                                      <>
                                        <p className="font-medium text-ink">
                                          {matched.student.name}
                                        </p>
                                        <p className="mt-0.5 text-[10.5px] text-ink-mute">
                                          {submission.studentName || '—'}
                                          {submission.studentRef
                                            ? ` · ref ${submission.studentRef}`
                                            : ''}
                                        </p>
                                        <span
                                          className={classNames(
                                            'mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium',
                                            matched.matchedBy === 'studentRef'
                                              ? 'bg-sage-soft text-sage-strong'
                                              : 'bg-amber-soft text-[var(--warm)]',
                                          )}
                                        >
                                          {matched.matchedBy === 'studentRef'
                                            ? 'Matched by studentRef'
                                            : 'Matched by name'}
                                        </span>
                                      </>
                                    ) : (
                                      <>
                                        <p className="font-medium text-ink-soft">
                                          {submission.studentName || 'Unnamed learner'}
                                        </p>
                                        <p className="mt-0.5 text-[10.5px] text-danger">
                                          {submission.studentRef
                                            ? `ref ${submission.studentRef} · no SayarLog match`
                                            : 'No student match'}
                                        </p>
                                        {row.warning ? (
                                          <p className="mt-0.5 text-[10.5px] leading-snug text-ink-mute">
                                            {row.warning}
                                          </p>
                                        ) : null}
                                      </>
                                    )}
                                  </td>
                                  <td className="px-3 py-3">
                                    <p className="font-medium text-ink">
                                      {submission.title}
                                    </p>
                                    <p className="mt-0.5 text-[10.5px] text-ink-mute">
                                      {submission.mode}
                                      {submission.shareCode
                                        ? ` · ${submission.shareCode}`
                                        : ''}
                                    </p>
                                    {submission.submittedAt ? (
                                      <p className="mt-0.5 text-[10.5px] text-ink-mute">
                                        {submission.submittedAt}
                                      </p>
                                    ) : null}
                                  </td>
                                  <td className="px-3 py-3 tabular-nums">
                                    <p className="font-medium text-ink">
                                      {submission.totalPossibleScore > 0
                                        ? `${submission.score}/${submission.totalPossibleScore}`
                                        : submission.score}
                                    </p>
                                    <p className="mt-0.5 text-[10.5px] text-ink-mute">
                                      {submission.percentage}%
                                    </p>
                                  </td>
                                  <td className="px-3 py-3">
                                    <StatusPill status={submission.status} />
                                  </td>
                                  <td className="px-3 py-3">
                                    {!matched ? (
                                      <span className="text-[10.5px] text-ink-mute">
                                        Unmatched
                                      </span>
                                    ) : row.alreadyImported ? (
                                      <span className="inline-flex rounded-full bg-[var(--chip-bg)] px-2 py-0.5 text-[10.5px] font-medium text-ink-soft">
                                        Already imported
                                      </span>
                                    ) : (
                                      <span className="inline-flex rounded-full bg-sage-soft px-2 py-0.5 text-[10.5px] font-medium text-sage-strong">
                                        Ready
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </>
              ) : null}

              {result ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-2xl border border-sage-strong/35 bg-sage-soft/50 px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft"
                >
                  <CheckCircle2
                    size={15}
                    className="mt-0.5 shrink-0 text-sage-strong"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-ink">
                      {result.imported > 0
                        ? `Imported ${result.imported} score${result.imported === 1 ? '' : 's'}`
                        : 'No new scores imported'}
                    </p>
                    <p className="mt-0.5 text-ink-mute">
                      {result.imported > 0
                        ? `Updated ${result.students.length} learner${result.students.length === 1 ? '' : 's'} · Saved to exam records.`
                        : 'Selected rows were skipped or already imported.'}
                    </p>
                  </div>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl border border-danger/30 px-3.5 py-2.5 text-[12px] leading-relaxed text-danger"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {error}
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5 sm:px-6">
              <p className="text-[11px] text-ink-mute">
                {payload
                  ? `${selectedRows.length} selected`
                  : 'Ready when a valid payload is loaded'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (!busy) onClose()
                  }}
                  disabled={busy}
                  className="btn btn-ghost px-3.5 py-2 text-[12.5px]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => void handleImport()}
                  disabled={busy || !payload || selectedRows.length === 0}
                  className="btn btn-primary px-3.5 py-2 text-[12.5px] disabled:opacity-45"
                >
                  {busy ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Check size={14} aria-hidden="true" />
                  )}
                  {busy
                    ? 'Importing…'
                    : `Import Selected${selectedRows.length > 0 ? ` (${selectedRows.length})` : ''}`}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
