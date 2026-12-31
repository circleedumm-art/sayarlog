import { useEffect, useState, type KeyboardEvent } from 'react'
import {
  Check,
  Copy,
  ExternalLink,
  Link2,
  LoaderCircle,
  Pencil,
  Trash2,
} from 'lucide-react'
import {
  getExamAssignmentScoreLabel,
  getExamAssignmentStatusLabel,
  hasExamAssignmentAttempt,
} from '../lib/examAssignments'
import type { ExamAssignment } from '../types'

export type ExamLinkAttemptResult =
  | { ok: true }
  | { ok: false; error: string }

interface SayarCheckExamLinkCardProps {
  assignment: ExamAssignment | null
  ready: boolean
  loadError: string | null
  shareUrl: string
  onCreateNew: () => Promise<void>
  onEdit: (assignment: ExamAssignment) => Promise<void>
  onLink: (input: string) => Promise<ExamLinkAttemptResult>
  onCheck: (assignment: ExamAssignment) => Promise<void>
  onUnlink: (assignment: ExamAssignment) => Promise<void>
}

async function copyToClipboard(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      // Fall through to the selection-based fallback.
    }
  }
  const textarea = document.createElement('textarea')
  textarea.value = value
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  document.body.removeChild(textarea)
  if (!copied) throw new Error('Copy failed.')
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : fallback
}

const STATUS_CLASS: Record<'Pending' | 'Submitted' | 'Checked', string> = {
  Pending: 'border-amber-300/60 bg-amber-50 text-amber-800',
  Submitted: 'border-sky-300/60 bg-sky-50 text-sky-800',
  Checked: 'border-sage-strong/40 bg-sage-soft text-sage-strong',
}

export function SayarCheckExamLinkCard({
  assignment,
  ready,
  loadError,
  shareUrl,
  onCreateNew,
  onEdit,
  onLink,
  onCheck,
  onUnlink,
}: SayarCheckExamLinkCardProps) {
  const [manualInput, setManualInput] = useState('')
  const [manualError, setManualError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState<
    'create' | 'link' | 'edit' | 'copy' | 'check' | 'unlink' | null
  >(null)
  const [copied, setCopied] = useState(false)
  const [confirmUnlink, setConfirmUnlink] = useState(false)
  const [waitingForLink, setWaitingForLink] = useState(false)

  useEffect(() => {
    setConfirmUnlink(false)
    setActionError(null)
    setWaitingForLink(false)
  }, [assignment])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(timer)
  }, [copied])

  const runAction = async (
    kind: 'create' | 'edit' | 'check',
    action: () => Promise<void>,
    fallback: string,
  ) => {
    if (busy) return
    setActionError(null)
    setBusy(kind)
    try {
      await action()
    } catch (error) {
      setActionError(errorMessage(error, fallback))
      setBusy(null)
    }
  }

  const submitManualLink = async () => {
    if (busy || waitingForLink) return
    setManualError(null)
    setActionError(null)
    if (!manualInput.trim()) {
      setManualError('Paste a SayarCheck exam link or a share code such as EXM509.')
      return
    }
    setBusy('link')
    setWaitingForLink(true)
    const result = await onLink(manualInput)
    setBusy(null)
    if (!result.ok) {
      setWaitingForLink(false)
      setManualError(result.error)
      return
    }
    setManualInput('')
  }

  const handleManualLinkKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return
    event.preventDefault()
    event.stopPropagation()
    if (event.repeat) return
    void submitManualLink()
  }

  const copyShareLink = async () => {
    if (!shareUrl || busy) return
    setActionError(null)
    setBusy('copy')
    try {
      await copyToClipboard(shareUrl)
      setCopied(true)
    } catch (error) {
      setActionError(errorMessage(error, 'Could not copy the exam link.'))
    } finally {
      setBusy(null)
    }
  }

  const confirmAndUnlink = async () => {
    if (!assignment || busy) return
    setActionError(null)
    setBusy('unlink')
    try {
      await onUnlink(assignment)
      setConfirmUnlink(false)
    } catch (error) {
      setActionError(errorMessage(error, 'Could not unlink this exam.'))
    } finally {
      setBusy(null)
    }
  }

  const statusLabel = assignment ? getExamAssignmentStatusLabel(assignment) : null
  const scoreLabel = assignment ? getExamAssignmentScoreLabel(assignment) : null
  const canCheck = hasExamAssignmentAttempt(assignment)
  const hasAttempt = Boolean(assignment?.firstAttemptId)

  return (
    <div className="rounded-2xl border border-line bg-glass px-3.5 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5">
            <Link2 size={12} aria-hidden="true" />
            SayarCheck
          </p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-mute">
            {assignment
              ? 'This session is linked to a live SayarCheck exam. Only the first attempt is recorded here.'
              : 'Create a SayarCheck exam for this student, or link an exam that already exists.'}
          </p>
        </div>
        {statusLabel && assignment ? (
          <span
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium ${STATUS_CLASS[statusLabel]}`}
          >
            {statusLabel}
          </span>
        ) : null}
      </div>

      {loadError ? (
        <p className="mt-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger" role="alert">
          {loadError}
        </p>
      ) : null}

      {!ready ? (
        <p className="mt-3 flex items-center gap-2 text-xs text-ink-soft">
          <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          Loading live exam links…
        </p>
      ) : assignment ? (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="min-w-0 flex-1 text-[13px] font-medium text-ink">
              {assignment.title || 'Untitled exam'}
            </p>
            {scoreLabel ? (
              <span className="rounded-full bg-[var(--chip-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-ink">
                {scoreLabel}
              </span>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void runAction(
                  'edit',
                  () => onEdit(assignment),
                  'Could not open the exam builder.',
                )
              }
              disabled={Boolean(busy)}
              className="btn btn-soft px-3 py-1.5 text-[12px]"
            >
              {busy === 'edit' ? (
                <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <Pencil size={13} aria-hidden="true" />
              )}
              Edit exam
            </button>
            {shareUrl ? (
              <button
                type="button"
                onClick={() => void copyShareLink()}
                disabled={Boolean(busy)}
                className="btn btn-soft px-3 py-1.5 text-[12px]"
              >
                {copied ? (
                  <Check size={13} aria-hidden="true" />
                ) : busy === 'copy' ? (
                  <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {copied ? 'Copied' : 'Copy link'}
              </button>
            ) : null}
            {canCheck ? (
              <button
                type="button"
                onClick={() =>
                  void runAction(
                    'check',
                    () => onCheck(assignment),
                    'Could not open the exam results.',
                  )
                }
                disabled={Boolean(busy)}
                className="btn btn-soft px-3 py-1.5 text-[12px]"
              >
                {busy === 'check' ? (
                  <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                ) : (
                  <ExternalLink size={13} aria-hidden="true" />
                )}
                Check
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setConfirmUnlink(true)}
              disabled={Boolean(busy)}
              className="ml-auto inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-1.5 text-[11.5px] text-ink-mute transition-colors hover:border-danger/30 hover:text-danger"
              aria-label="Unlink exam"
              title="Unlink exam"
            >
              <Trash2 size={13} aria-hidden="true" />
              Unlink
            </button>
          </div>

          {shareUrl ? (
            <p className="break-all rounded-xl bg-input px-2.5 py-2 text-[11px] text-ink-soft">
              {shareUrl}
            </p>
          ) : (
            <p className="text-[11px] text-ink-mute">
              This exam has no share code yet. Publish it in SayarCheck to create a student link.
            </p>
          )}

          {confirmUnlink ? (
            <div
              className="rounded-xl border border-danger/30 bg-danger/5 px-3 py-2.5"
              role="alertdialog"
              aria-label="Confirm unlinking exam"
            >
              <p className="text-xs font-medium text-ink">
                Unlink this exam from the session?
              </p>
              <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">
                {hasAttempt
                  ? 'A first attempt is already recorded. Unlinking removes this live link and its score display, but keeps the exam, results and session.'
                  : 'The exam, its share link and the session stay intact. You can link an exam again afterwards.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmUnlink(false)}
                  disabled={busy === 'unlink'}
                  className="btn btn-soft px-3 py-1.5 text-[12px]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void confirmAndUnlink()}
                  disabled={busy === 'unlink'}
                  className="inline-flex items-center gap-1.5 rounded-full bg-danger px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-60"
                >
                  {busy === 'unlink' ? (
                    <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 size={13} aria-hidden="true" />
                  )}
                  Unlink exam
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void runAction(
                  'create',
                  onCreateNew,
                  'Could not open the SayarCheck exam builder.',
                )
              }
              disabled={Boolean(busy) || waitingForLink}
              className="btn inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px]"
            >
              {busy === 'create' ? (
                <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
              ) : (
                <ExternalLink size={13} aria-hidden="true" />
              )}
              Create new exam
            </button>
            <span className="text-[11px] text-ink-mute">
              Opens SayarCheck and links on return
            </span>
          </div>

          {waitingForLink ? (
            <p className="flex items-center gap-2 text-xs text-ink-soft" role="status">
              <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
              Link created — waiting for live sync…
            </p>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor="sayarcheck-manual-link" className="sr-only">
                Existing SayarCheck exam link or share code
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sayarcheck-manual-link"
                  value={manualInput}
                  onChange={(event) => {
                    setManualInput(event.target.value)
                    if (manualError) setManualError(null)
                  }}
                  onKeyDown={handleManualLinkKeyDown}
                  className="field min-w-0 flex-1"
                  placeholder="Paste exam link or code, e.g. EXM509"
                  autoComplete="off"
                  disabled={Boolean(busy)}
                  aria-invalid={Boolean(manualError)}
                />
                <button
                  type="button"
                  onClick={() => void submitManualLink()}
                  disabled={Boolean(busy) || !manualInput.trim()}
                  className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
                >
                  {busy === 'link' ? (
                    <LoaderCircle size={13} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Link2 size={13} aria-hidden="true" />
                  )}
                  Link
                </button>
              </div>
              {manualError ? (
                <p className="text-xs text-danger" role="alert">
                  {manualError}
                </p>
              ) : null}
            </div>
          )}
        </div>
      )}

      {actionError ? (
        <p className="mt-2 rounded-xl border border-danger/30 bg-danger/5 px-3 py-2 text-xs text-danger" role="alert">
          {actionError}
        </p>
      ) : null}
    </div>
  )
}
