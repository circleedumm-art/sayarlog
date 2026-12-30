import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Upload,
} from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { normalizeSafeUrl } from '../lib/safeUrl'
import { classNames } from '../lib/utils'
import {
  DEFAULT_SAYARCHECK_BASE_URL,
  isSayarCheckEnabled,
  isValidSyncKey,
  normalizeSayarCheckBaseUrl,
} from '../services/sayarcheckBridge'
import { SayarCheckImportDialog } from './SayarCheckImportDialog'

function validatePortalUrl(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      return 'Portal URL must start with http:// or https://.'
    }
    return null
  } catch {
    return 'Enter a valid portal URL, e.g. https://sayar-check.vercel.app.'
  }
}

/**
 * Connected Apps → SayarCheck settings card: enable toggle, portal URL, masked
 * sync key with validation, connection status pill, link/import entry points.
 */
export function SayarCheckSettingsCard() {
  const { sayarCheck, setSayarCheckConfig, chime } = usePreferences()
  const [enabledDraft, setEnabledDraft] = useState(sayarCheck.enabled)
  const [baseUrlDraft, setBaseUrlDraft] = useState(sayarCheck.baseUrl)
  const [syncKeyDraft, setSyncKeyDraft] = useState(sayarCheck.syncKey)
  const [showKey, setShowKey] = useState(false)
  const [note, setNote] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  )
  const [importOpen, setImportOpen] = useState(false)

  useEffect(() => {
    setEnabledDraft(sayarCheck.enabled)
    setBaseUrlDraft(sayarCheck.baseUrl)
    setSyncKeyDraft(sayarCheck.syncKey)
  }, [sayarCheck.enabled, sayarCheck.baseUrl, sayarCheck.syncKey])

  const connected = isSayarCheckEnabled(sayarCheck)
  const keyHasInput = syncKeyDraft.trim().length > 0
  const keyValid = isValidSyncKey(syncKeyDraft)
  const lastImportedLabel = sayarCheck.lastImportedAt
    ? new Date(sayarCheck.lastImportedAt).toLocaleString()
    : null
  const openUrl =
    normalizeSafeUrl(baseUrlDraft) ??
    normalizeSafeUrl(sayarCheck.baseUrl) ??
    DEFAULT_SAYARCHECK_BASE_URL

  const handleToggle = () => {
    setEnabledDraft((current) => !current)
    setNote(null)
    chime('toggle')
  }

  const handleSave = () => {
    const baseError = validatePortalUrl(baseUrlDraft)
    if (baseError) {
      setNote({ kind: 'error', text: baseError })
      chime('error')
      return
    }
    const key = syncKeyDraft.trim()
    if (key && !isValidSyncKey(key)) {
      setNote({
        kind: 'error',
        text: 'Sync key must start with sck_live_ and be at least 24 characters.',
      })
      chime('error')
      return
    }
    if (enabledDraft && !isValidSyncKey(key)) {
      setNote({
        kind: 'error',
        text: 'Add a valid sck_live_… sync key before enabling SayarCheck.',
      })
      chime('error')
      return
    }
    const normalizedBase = normalizeSayarCheckBaseUrl(baseUrlDraft)
    const nextEnabled = enabledDraft && isValidSyncKey(key)
    setSayarCheckConfig({
      enabled: nextEnabled,
      baseUrl: normalizedBase,
      syncKey: key,
    })
    setBaseUrlDraft(normalizedBase)
    setSyncKeyDraft(key)
    setNote({
      kind: 'ok',
      text: nextEnabled
        ? 'SayarCheck connected. Exam links and score import are now available.'
        : 'SayarCheck settings saved. Turn on the toggle and add a valid key to connect.',
    })
    chime('save')
  }

  const handleDisconnect = () => {
    const normalizedBase = normalizeSayarCheckBaseUrl(baseUrlDraft)
    setSayarCheckConfig({
      enabled: false,
      baseUrl: normalizedBase,
      syncKey: '',
      lastImportedAt: undefined,
    })
    setEnabledDraft(false)
    setBaseUrlDraft(normalizedBase)
    setSyncKeyDraft('')
    setShowKey(false)
    setNote({
      kind: 'ok',
      text: 'SayarCheck disconnected. SayarLog continues to work exactly as before.',
    })
    chime('toggle')
  }

  return (
    <>
      <div
        id="sayarcheck"
        data-tint="indigo"
        className="glass card-pad scroll-mt-24 rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line bg-input text-ink-soft">
              <CheckCircle2 size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="eyebrow">Connected Apps · SayarCheck</p>
              <h3 className="section-heading mt-0.5 font-display text-[21px] font-medium leading-tight text-ink">
                SayarCheck exam portal
              </h3>
              <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-ink-soft">
                Optional integration with your standalone SayarCheck portal. Generate
                personalized <code className="font-mono text-[11px]">?studentRef=</code> exam
                links and import student scores straight into SayarLog.
              </p>
            </div>
          </div>
          <span
            className={classNames(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium',
              connected
                ? 'border-sage-strong/40 bg-sage-soft text-sage-strong'
                : 'border-line bg-input text-ink-mute',
            )}
          >
            <span
              className={classNames(
                'h-1.5 w-1.5 rounded-full',
                connected ? 'bg-sage-strong' : 'bg-ink-mute/50',
              )}
              aria-hidden="true"
            />
            {connected ? 'Connected' : 'Not Connected'}
          </span>
        </div>

        <div className="mt-4 rounded-2xl border border-line bg-input px-3.5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-medium text-ink">Enable SayarCheck</p>
              <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">
                When off, no SayarCheck buttons or import prompts appear in student or session
                views.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabledDraft}
              aria-label="Enable SayarCheck"
              onClick={handleToggle}
              className="toggle"
            >
              <span className="toggle-knob" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          <div>
            <label htmlFor="sayarcheck-base-url" className="detail-label block">
              Portal URL
            </label>
            <input
              id="sayarcheck-base-url"
              value={baseUrlDraft}
              onChange={(event) => {
                setBaseUrlDraft(event.target.value)
                setNote(null)
              }}
              className="field mt-1.5"
              placeholder={DEFAULT_SAYARCHECK_BASE_URL}
              autoComplete="off"
              spellCheck={false}
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-mute">
              Defaults to{' '}
              <span className="font-medium text-ink-soft">{DEFAULT_SAYARCHECK_BASE_URL}</span>.
              Change only if you host SayarCheck elsewhere.
            </p>
          </div>

          <div>
            <label htmlFor="sayarcheck-sync-key" className="detail-label block">
              Sync Key
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="sayarcheck-sync-key"
                type={showKey ? 'text' : 'password'}
                value={syncKeyDraft}
                onChange={(event) => {
                  setSyncKeyDraft(event.target.value)
                  setNote(null)
                }}
                className="field flex-1 font-mono text-[12px]"
                placeholder="sck_live_…"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={() => setShowKey((current) => !current)}
                aria-label={showKey ? 'Hide sync key' : 'Show sync key'}
                title={showKey ? 'Hide sync key' : 'Show sync key'}
                className="btn btn-soft h-9 w-9 shrink-0 rounded-full px-0 py-0"
              >
                {showKey ? (
                  <EyeOff size={14} aria-hidden="true" />
                ) : (
                  <Eye size={14} aria-hidden="true" />
                )}
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              {keyHasInput ? (
                keyValid ? (
                  <span className="inline-flex items-center gap-1 font-medium text-sage-strong">
                    <Check size={12} aria-hidden="true" />
                    Valid sync key format
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 font-medium text-danger">
                    <AlertCircle size={12} aria-hidden="true" />
                    Key must start with sck_live_ (min 24 characters)
                  </span>
                )
              ) : (
                <span className="text-ink-mute">
                  Generate a key in SayarCheck → Settings → SayarLog Sync.
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSave}
            className="btn btn-primary px-3.5 py-2 text-[12.5px]"
          >
            <Check size={14} aria-hidden="true" />
            Save
          </button>
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={!sayarCheck.syncKey && !sayarCheck.enabled}
            className="btn btn-ghost px-3.5 py-2 text-[12.5px] text-danger disabled:opacity-45"
          >
            Disconnect
          </button>
          <a
            href={openUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-soft px-3.5 py-2 text-[12.5px] no-underline"
          >
            <ExternalLink size={14} aria-hidden="true" />
            Open SayarCheck
          </a>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            disabled={!connected}
            title={connected ? 'Import SayarCheck scores' : 'Connect SayarCheck first'}
            className="btn btn-soft px-3.5 py-2 text-[12.5px] disabled:opacity-45"
          >
            <Upload size={14} aria-hidden="true" />
            Import scores
          </button>
        </div>

        {connected ? (
          <p className="mt-2.5 text-[11.5px] text-ink-mute">
            {lastImportedLabel
              ? `Connected · Last import ${lastImportedLabel}`
              : 'Connected · No scores imported yet'}
          </p>
        ) : null}

        {note ? (
          <p
            role={note.kind === 'error' ? 'alert' : 'status'}
            className={classNames(
              'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
              note.kind === 'error'
                ? 'border-danger/30 text-danger'
                : 'border-sage-strong/30 bg-sage-soft/40 text-ink-soft',
            )}
          >
            {note.kind === 'error' ? (
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2
                size={14}
                className="mt-0.5 shrink-0 text-sage-strong"
                aria-hidden="true"
              />
            )}
            {note.text}
          </p>
        ) : null}
      </div>

      <SayarCheckImportDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </>
  )
}
