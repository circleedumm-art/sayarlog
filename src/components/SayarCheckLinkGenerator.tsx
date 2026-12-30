import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, ExternalLink, GraduationCap, X } from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import {
  buildStudentExamLink,
  extractShareCode,
  isSayarCheckEnabled,
} from '../services/sayarcheckBridge'
import type { Student } from '../types'
import { classNames } from '../lib/utils'

interface SayarCheckLinkGeneratorProps {
  student: Pick<Student, 'id' | 'name'>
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
 * Compact Connected Apps → SayarCheck link generator. Renders only when the
 * integration is enabled with a valid sync key.
 */
export function SayarCheckLinkGenerator({
  student,
  buttonLabel = 'Assign SayarCheck Exam',
  className,
  onApplyLink,
}: SayarCheckLinkGeneratorProps) {
  const { sayarCheck, motionEnabled } = usePreferences()
  const enabled = isSayarCheckEnabled(sayarCheck)
  const [open, setOpen] = useState(false)
  const [shareInput, setShareInput] = useState('')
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

  if (!enabled) return null

  const shareCode = extractShareCode(shareInput)
  const link = buildStudentExamLink(sayarCheck.baseUrl, shareInput, student.id)
  const hasInput = shareInput.trim().length > 0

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
                      For {student.name} · studentRef {student.id}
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
                    htmlFor="sayarcheck-share-code"
                    className="detail-label block"
                  >
                    Share code or exam link
                  </label>
                  <input
                    id="sayarcheck-share-code"
                    value={shareInput}
                    onChange={(event) => {
                      setShareInput(event.target.value)
                      setCopied(false)
                      setCopyError(null)
                    }}
                    className="field mt-1.5"
                    placeholder="e.g. EXM509 or https://sayar-check.vercel.app/t/EXM509"
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
                    Paste the share code from SayarCheck. We will add this learner&apos;s
                    personal <code className="font-mono text-[10.5px]">studentRef</code>.
                  </p>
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
