import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  GraduationCap,
  LoaderCircle,
  X,
} from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { useSayarCheckLive } from '../lib/sayarcheckSync'
import {
  buildStudentExamLink,
  extractShareCode,
  isSayarCheckEnabled,
} from '../services/sayarcheckBridge'
import type { Student } from '../types'
import { classNames } from '../lib/utils'

interface SayarCheckLinkGeneratorProps {
  student: Pick<Student, 'id' | 'name' | 'studentCode'>
  buttonLabel?: string
  className?: string
  /** Optional hook to apply the generated link into the current session form. */
  onApplyLink?: (link: string, shareCode: string) => void
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path.
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const copied = document.execCommand('copy')
    document.body.removeChild(textarea)
    return copied
  } catch {
    return false
  }
}

/**
 * Compact Connected Apps → SayarCheck link generator. Shows a dropdown of
 * live published SayarCheck tests for the signed-in Google account and
 * auto-generates a personalized `?studentRef=${studentCode || student.id}` link.
 */
export function SayarCheckLinkGenerator({
  student,
  buttonLabel = 'Assign SayarCheck Exam',
  className,
  onApplyLink,
}: SayarCheckLinkGeneratorProps) {
  const { sayarCheck, motionEnabled } = usePreferences()
  const live = useSayarCheckLive()
  const enabled =
    isSayarCheckEnabled(sayarCheck) ||
    (live.signedIn && sayarCheck.autoSync !== false)
  const autoSyncOn = live.signedIn && sayarCheck.autoSync !== false
  const [open, setOpen] = useState(false)
  const [selectedTestId, setSelectedTestId] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [manualShare, setManualShare] = useState('')
  const [copied, setCopied] = useState(false)
  const [copyError, setCopyError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => {
    if (!enabled) setOpen(false)
  }, [enabled])

  useEffect(() => {
    if (!open) return
    if (live.publishedTests.length === 0) {
      if (selectedTestId) setSelectedTestId('')
      return
    }
    if (!live.publishedTests.some((test) => test.id === selectedTestId)) {
      setSelectedTestId(live.publishedTests[0].id)
    }
  }, [open, live.publishedTests, selectedTestId])

  if (!enabled) return null

  const selectedTest =
    live.publishedTests.find((test) => test.id === selectedTestId) ?? null
  const manualSource = manualOpen ? manualShare.trim() : ''
  const shareSource =
    manualSource ||
    (selectedTest ? selectedTest.shareCode || selectedTest.shareUrl : '')
  const shareCode = extractShareCode(shareSource)
  const studentRef = student.studentCode || student.id
  const link = shareSource
    ? buildStudentExamLink(sayarCheck.baseUrl, shareSource, studentRef)
    : ''
  const hasInput = shareSource.length > 0
  const loadingTests = live.syncing && live.publishedTests.length === 0

  const handleCopy = async () => {
    if (!link) return
    setCopyError(null)
    const ok = await copyToClipboard(link)
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } else {
      setCopyError('Could not copy automatically. Select the link and copy it manually.')
    }
  }

  const close = () => {
    setOpen(false)
    setCopied(false)
    setCopyError(null)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={classNames('btn btn-soft', className)}
      >
        <GraduationCap size={14} aria-hidden="true" />
        {buttonLabel}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={motionEnabled ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            exit={motionEnabled ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.18 : 0 }}
            className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          >
            <button
              type="button"
              aria-label="Close SayarCheck exam link dialog"
              onClick={close}
              className="absolute inset-0 cursor-default bg-[var(--overlay)] backdrop-blur-[3px]"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="sayarcheck-link-heading"
              initial={motionEnabled ? { opacity: 0, y: 12, scale: 0.98 } : false}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={motionEnabled ? { opacity: 0, y: 8, scale: 0.98 } : { opacity: 0 }}
              transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
              className="glass-strong relative z-10 w-full max-w-lg rounded-[26px] p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line bg-input text-ink-soft">
                    <GraduationCap size={18} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="eyebrow">Connected Apps · SayarCheck</p>
                    <h2
                      id="sayarcheck-link-heading"
                      className="section-heading mt-0.5 font-display text-[21px] font-medium leading-tight text-ink"
                    >
                      Assign exam link
                    </h2>
                    <p className="mt-0.5 text-[11.5px] text-ink-mute">
                      For {student.name} · studentRef {studentRef}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close SayarCheck exam link dialog"
                  className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label
                    htmlFor="sayarcheck-live-test"
                    className="detail-label block"
                  >
                    Published SayarCheck exam
                  </label>
                  {live.publishedTests.length > 0 ? (
                    <div className="relative mt-1.5">
                      <select
                        id="sayarcheck-live-test"
                        value={selectedTestId}
                        onChange={(event) => {
                          setSelectedTestId(event.target.value)
                          setManualOpen(false)
                          setManualShare('')
                          setCopied(false)
                          setCopyError(null)
                        }}
                        className="field appearance-none pr-9"
                      >
                        {live.publishedTests.map((test) => (
                          <option key={test.id} value={test.id}>
                            {test.title}
                            {test.shareCode ? ` · ${test.shareCode}` : ''}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={15}
                        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-mute"
                        aria-hidden="true"
                      />
                    </div>
                  ) : (
                    <div className="mt-1.5 rounded-2xl border border-line bg-input px-3.5 py-3 text-[11.5px] leading-relaxed text-ink-mute">
                      {loadingTests ? (
                        <span className="inline-flex items-center gap-2">
                          <LoaderCircle
                            size={14}
                            className="animate-spin"
                            aria-hidden="true"
                          />
                          Loading published SayarCheck exams…
                        </span>
                      ) : live.signedIn && autoSyncOn ? (
                        'No published SayarCheck exams found for this Google account yet. Publish a test in SayarCheck, then use Sync Now in Settings.'
                      ) : live.signedIn ? (
                        'Turn on Auto-Synced via Google Account in Settings to load your published SayarCheck exams.'
                      ) : (
                        'Sign in with Google to load your published SayarCheck exams, or use a share code below.'
                      )}
                    </div>
                  )}
                  {live.publishedTests.length > 0 ? (
                    <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
                      Live from SayarCheck. We automatically add this learner&apos;s{' '}
                      <code className="font-mono text-[10.5px]">studentRef</code> to the
                      link.
                    </p>
                  ) : null}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setManualOpen((current) => {
                        const next = !current
                        if (!next) setManualShare('')
                        return next
                      })
                      setCopied(false)
                      setCopyError(null)
                    }}
                    aria-expanded={manualOpen}
                    className="inline-flex items-center gap-1 text-[11.5px] font-medium text-ink-soft hover:text-ink"
                  >
                    <ChevronDown
                      size={13}
                      className={classNames(
                        'transition-transform',
                        manualOpen && 'rotate-180',
                      )}
                      aria-hidden="true"
                    />
                    {manualOpen ? 'Hide manual share code' : 'Use a share code instead'}
                  </button>
                  {manualOpen ? (
                    <div className="mt-2">
                      <label
                        htmlFor="sayarcheck-share-code"
                        className="sr-only"
                      >
                        Share code or exam link
                      </label>
                      <input
                        id="sayarcheck-share-code"
                        value={manualShare}
                        onChange={(event) => {
                          setManualShare(event.target.value)
                          setCopied(false)
                          setCopyError(null)
                        }}
                        className="field"
                        placeholder="e.g. EXM509 or https://sayar-check.vercel.app/t/EXM509"
                        autoComplete="off"
                        spellCheck={false}
                      />
                      <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
                        Enter a share code from SayarCheck. We will add this learner&apos;s
                        personal{' '}
                        <code className="font-mono text-[10.5px]">studentRef</code>.
                      </p>
                    </div>
                  ) : null}
                </div>

                {hasInput && !link ? (
                  <p
                    role="alert"
                    className="rounded-2xl border border-danger/30 px-3 py-2 text-[11.5px] leading-relaxed text-danger"
                  >
                    Enter a share code like <span className="font-medium">EXM509</span> or a full
                    SayarCheck <span className="font-medium">/t/EXM509</span> link.
                  </p>
                ) : null}

                {link ? (
                  <div className="rounded-2xl border border-line bg-input px-3.5 py-3">
                    <p className="detail-label">Personalized link</p>
                    <p className="mt-1.5 break-all font-mono text-[11.5px] leading-relaxed text-ink">
                      {link}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopy()}
                        className="btn btn-primary px-3.5 py-2 text-[12px]"
                      >
                        {copied ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          <Copy size={13} aria-hidden="true" />
                        )}
                        {copied ? 'Link copied' : 'Copy Link'}
                      </button>
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-soft px-3.5 py-2 text-[12px] no-underline"
                      >
                        <ExternalLink size={13} aria-hidden="true" />
                        Open in SayarCheck
                      </a>
                      {onApplyLink ? (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyLink(link, shareCode)
                            close()
                          }}
                          className="btn btn-ghost px-3.5 py-2 text-[12px]"
                        >
                          Use in this session
                        </button>
                      ) : null}
                    </div>
                    {copyError ? (
                      <p role="alert" className="mt-2 text-[11.5px] text-danger">
                        {copyError}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
