import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  LoaderCircle,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PageTransition } from '../components/PageTransition'
import { SegmentedControl } from '../components/SegmentedControl'
import { SyncStatusBadge } from '../components/SyncStatusBadge'
import { MY_COPY } from '../lib/copy/my'
import { usePreferences } from '../lib/preferences'
import { useData, type SyncStatus } from '../lib/store'
import { classNames } from '../lib/utils'

const PROFILE_KEY = 'sayarlog:account-profile:v1'

interface LocalProfile {
  name: string
  email: string
}

function readProfile(): LocalProfile {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY)
    if (!raw) return { name: '', email: '' }
    const parsed = JSON.parse(raw) as Partial<LocalProfile> | null
    return {
      name: typeof parsed?.name === 'string' ? parsed.name.slice(0, 80) : '',
      email: typeof parsed?.email === 'string' ? parsed.email.slice(0, 120) : '',
    }
  } catch {
    return { name: '', email: '' }
  }
}

function initialsFor(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'Local teacher'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

type AuthMethod = 'email' | 'google'

/**
 * Login-ready cloud profile. The screen works fully offline: sign-in UI state
 * and the local profile are usable immediately, and Firestore only connects
 * when credentials exist AND the teacher flips “Connect Firestore later” on.
 */
export function AccountPage() {
  const {
    syncStatus,
    backend,
    status,
    cloudConfigured,
    cloudOptIn,
    setCloudOptIn,
    syncIssue,
    lastSyncedAt,
    online,
    syncNow,
    exportBackup,
    notice,
    schools,
    students,
    sessions,
  } = useData()
  const { chime } = usePreferences()

  const [profile, setProfile] = useState<LocalProfile>(readProfile)
  const [name, setName] = useState(profile.name)
  const [email, setEmail] = useState(profile.email)
  const [password, setPassword] = useState('')
  const [method, setMethod] = useState<AuthMethod>('email')
  const [profileNote, setProfileNote] = useState<string | null>(null)
  const [authNote, setAuthNote] = useState<{ kind: 'info' | 'error'; text: string } | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncActionNote, setSyncActionNote] = useState<{
    kind: 'ok' | 'error' | 'info'
    text: string
  } | null>(null)

  useEffect(() => {
    try {
      if (profile.name || profile.email) {
        window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
      } else {
        window.localStorage.removeItem(PROFILE_KEY)
      }
    } catch {
      // Profile is a nicety — ignore storage failures.
    }
  }, [profile])

  const displayName = profile.name || profile.email.split('@')[0] || 'Local teacher'
  const syncing = backend === 'cloud' && (status === 'loading' || syncStatus === 'syncing')

  const statusHeading: Record<SyncStatus, string> = {
    'signed-out': 'Saved on this device only',
    syncing: 'Saving changes…',
    synced: 'Live sync with Firestore',
    offline: 'Offline — changes saved on this device',
    error: 'Sync needs attention',
  }

  const statusDescription: Record<SyncStatus, string> = {
    'signed-out': cloudConfigured
      ? 'Firebase credentials were found in this build. Flip the toggle below whenever you want to connect Firestore — until then everything stays in this browser.'
      : 'Everything is saved in this browser under sayarlog:data:v1. Connect Firestore later without losing your local notebook.',
    syncing:
      'Changes are saved immediately on this device and stream to Firestore in realtime.',
    synced:
      'Your groups, students and sessions live-sync across devices through Firestore with IndexedDB offline persistence. Turning sync off keeps a local copy on this device.',
    offline:
      'You are offline. Local edits stay in Firestore’s IndexedDB cache and sync automatically when the connection returns.',
    error: cloudConfigured
      ? 'Firestore is not responding as expected. Your notebook is still safe on this device — see the diagnosis below.'
      : 'Firestore credentials (VITE_FIREBASE_*) are not added to this build yet. Your notebook stays in local storage and will be ready the moment they are.',
  }

  const handleSyncNow = async () => {
    if (syncBusy) return
    setSyncBusy(true)
    setSyncActionNote(null)
    try {
      const result = await syncNow()
      setSyncActionNote({
        kind: result.ok ? 'ok' : 'error',
        text: result.hint ? `${result.message} ${result.hint}` : result.message,
      })
      chime(result.ok ? 'check' : 'error')
    } catch (error) {
      console.error('SayarLog: manual sync failed.', error)
      setSyncActionNote({
        kind: 'error',
        text: 'Could not run a sync check right now. Your changes stay saved on this device.',
      })
      chime('error')
    } finally {
      setSyncBusy(false)
    }
  }

  const handleExportBackup = () => {
    const result = exportBackup()
    setSyncActionNote({ kind: result.ok ? 'ok' : 'error', text: result.message })
    chime(result.ok ? 'save' : 'error')
  }

  const handleProfileSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim().slice(0, 80)
    const trimmedEmail = email.trim().slice(0, 120)
    if (!trimmedName && !trimmedEmail) {
      setProfileNote(null)
      setAuthNote({ kind: 'error', text: 'Add a name or an email to save your local profile.' })
      return
    }
    setProfile({ name: trimmedName, email: trimmedEmail })
    setProfileNote('Profile saved on this device. It is never uploaded while sync is off.')
    setAuthNote(null)
    chime('save')
  }

  const handleEmailAuth = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthNote({ kind: 'error', text: 'Enter a valid email address to continue.' })
      return
    }
    if (password.length < 6) {
      setAuthNote({ kind: 'error', text: 'Passwords need at least 6 characters.' })
      return
    }
    setAuthBusy(true)
    window.setTimeout(() => {
      setAuthBusy(false)
      setPassword('')
      setProfile((current) => ({
        name: current.name || name.trim() || trimmedEmail.split('@')[0] || '',
        email: trimmedEmail,
      }))
      setAuthNote({
        kind: 'info',
        text: cloudOptIn && cloudConfigured && backend === 'cloud'
          ? 'Sign-in is in preview: your profile is saved locally and the notebook keeps syncing with the connected Firestore project.'
          : 'Login-ready: your sign-in details are validated locally. Turn on “Connect Firestore later” with live credentials to activate account sync.',
      })
      chime('check')
    }, 450)
  }

  const handleGoogleAuth = () => {
    setAuthBusy(true)
    window.setTimeout(() => {
      setAuthBusy(false)
      setAuthNote({
        kind: 'info',
        text: 'Google sign-in is login-ready. Connect Firestore later with your Firebase project to link a Google account.',
      })
      chime('toggle')
    }, 450)
  }

  const handleToggleCloud = () => {
    const next = !cloudOptIn
    setCloudOptIn(next)
    chime('toggle')
    setAuthNote(null)
  }

  return (
    <PageTransition className="density-stack">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 self-start rounded-full text-[13px] font-medium text-ink-soft transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} aria-hidden="true" />
        Back to dashboard
      </Link>

      <PageHeader
        eyebrow={
          <>
            <UserRound size={13} aria-hidden="true" />
            Account &amp; sync
          </>
        }
        title="Cloud sync profile"
        subtitle="Keep your notebook local-first, or connect Firestore when you are ready. Nothing here blocks offline teaching."
      />

      {/* Sync status + toggle */}
      <section
        aria-labelledby="sync-status-heading"
        data-tint="indigo"
        className="glass card-pad rounded-[28px]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Sync status</p>
            <h2
              id="sync-status-heading"
              className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
            >
              {statusHeading[syncStatus]}
            </h2>
            <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
              {statusDescription[syncStatus]}
            </p>
          </div>
          <SyncStatusBadge status={syncStatus} className="px-3 py-1.5 text-[12px]" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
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
              <span
                lang="my"
                className="font-myanmar my-safe text-[10px] font-normal opacity-85"
              >
                {syncBusy ? MY_COPY.sync.syncingNow : MY_COPY.sync.syncNow}
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="btn btn-soft px-3.5 py-2 text-[12.5px]"
          >
            <Download size={14} aria-hidden="true" />
            <span className="flex flex-col items-start leading-tight">
              <span>Export JSON backup</span>
              <span
                lang="my"
                className="font-myanmar my-safe text-[10px] font-normal opacity-85"
              >
                {MY_COPY.sync.exportBackup}
              </span>
            </span>
          </button>
        </div>

        <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-mute">
          <span className="font-myanmar my-safe" lang="my">
            {MY_COPY.sync.lastSynced}
          </span>
          <span>
            {lastSyncedAt
              ? new Date(lastSyncedAt).toLocaleString()
              : `${MY_COPY.sync.neverSynced} · Not yet`}
          </span>
          <span>· {online ? 'Online' : 'Offline'}</span>
        </p>

        {syncActionNote ? (
          <p
            role={syncActionNote.kind === 'error' ? 'alert' : 'status'}
            className={classNames(
              'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
              syncActionNote.kind === 'error'
                ? 'border-danger/35 text-danger'
                : 'border-line bg-input text-ink-soft',
            )}
          >
            {syncActionNote.kind === 'error' ? (
              <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
            )}
            {syncActionNote.text}
          </p>
        ) : null}

        {syncIssue ? (
          <div
            role="alert"
            className="mt-3 rounded-2xl border border-amber/35 bg-amber-soft/30 px-3.5 py-3"
          >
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

        {notice ? (
          <p
            role="status"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"
          >
            <AlertCircle size={14} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
            {notice}
          </p>
        ) : null}

        <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-line bg-input px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold text-ink">
              <Cloud size={15} className="text-sage-strong" aria-hidden="true" />
              Connect Firestore later
              {cloudConfigured ? (
                <span className="chip border-sage-strong/35 px-2 py-0.5 text-[10.5px] text-sage-strong">
                  VITE_FIREBASE_* detected
                </span>
              ) : (
                <span className="chip border-dashed px-2 py-0.5 text-[10.5px] text-ink-mute">
                  Credentials not added yet
                </span>
              )}
            </p>
            <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">
              {cloudOptIn
                ? cloudConfigured
                  ? syncing
                    ? 'Connecting to Firestore…'
                    : 'Opted in. Your notebook will sync whenever the connection is available.'
                  : 'Opted in, waiting for Firestore credentials. Until then local storage keeps everything safe.'
                : 'Off. SayarLog stays 100% on this device — no account or network required.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cloudOptIn}
            aria-label="Connect Firestore later"
            onClick={handleToggleCloud}
            className="toggle shrink-0 self-start sm:self-center"
          >
            <span className="toggle-knob" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {[
            { label: 'Groups', value: schools.length },
            { label: 'Students', value: students.length },
            { label: 'Sessions', value: sessions.length },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-line bg-input px-3 py-2.5">
              <p className="font-display text-[22px] font-medium leading-none text-ink tabular-nums">
                {item.value}
              </p>
              <p className="mt-1.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-ink-mute">
                {item.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Profile + sign-in */}
      <div className="density-grid grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section
          aria-labelledby="profile-heading"
          data-tint="sage"
          className="glass card-pad rounded-[28px]"
        >
          <p className="eyebrow">Teacher profile</p>
          <h2
            id="profile-heading"
            className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
          >
            Your local profile
          </h2>

          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-input px-3.5 py-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-sage-strong/30 bg-sage-soft font-display text-[16px] font-semibold text-sage-strong">
              {initialsFor(profile.name, profile.email)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold leading-tight text-ink">
                {displayName}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-ink-mute">
                {profile.email || 'No email saved yet'}
              </p>
            </div>
          </div>

          <form onSubmit={handleProfileSave} className="mt-4 space-y-3">
            <div>
              <label htmlFor="account-name" className="detail-label">
                Display name
              </label>
              <input
                id="account-name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value)
                  setProfileNote(null)
                }}
                placeholder="e.g. Sayar Aye"
                autoComplete="name"
                className="field mt-1.5"
              />
            </div>
            <div>
              <label htmlFor="account-email" className="detail-label">
                Email
              </label>
              <input
                id="account-email"
                type="email"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value)
                  setProfileNote(null)
                }}
                placeholder="you@example.com"
                autoComplete="email"
                className="field mt-1.5"
              />
            </div>
            <button type="submit" className="btn btn-primary px-3.5 py-2 text-[12.5px]">
              <ShieldCheck size={14} aria-hidden="true" />
              Save local profile
            </button>
            {profileNote ? (
              <p role="status" className="flex items-start gap-1.5 text-[12px] leading-relaxed text-sage-strong">
                <CheckCircle2 size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {profileNote}
              </p>
            ) : null}
          </form>
        </section>

        <section
          aria-labelledby="signin-heading"
          data-tint="coral"
          className="glass card-pad rounded-[28px]"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="eyebrow">Login-ready</p>
              <h2
                id="signin-heading"
                className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
              >
                Sign in to sync
              </h2>
            </div>
            <span className="chip border-dashed px-2.5 py-1 text-[11px] text-ink-mute">
              <Sparkles size={12} aria-hidden="true" />
              Optional
            </span>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
            Choose how you want to sign in once Firestore is connected. You can keep teaching
            offline without an account at all.
          </p>

          <SegmentedControl<AuthMethod>
            layoutId="account-signin-method"
            label="Sign-in method"
            className="mt-4 w-full sm:w-auto"
            value={method}
            onChange={(next) => {
              setMethod(next)
              setAuthNote(null)
            }}
            options={[
              {
                id: 'email',
                label: (
                  <>
                    <Mail size={13} aria-hidden="true" />
                    Email &amp; password
                  </>
                ),
                className: 'flex-1 sm:flex-none',
              },
              {
                id: 'google',
                label: (
                  <>
                    <span aria-hidden="true" className="font-display text-[12px] font-bold">
                      G
                    </span>
                    Google
                  </>
                ),
                className: 'flex-1 sm:flex-none',
              },
            ]}
          />

          {method === 'email' ? (
            <form onSubmit={handleEmailAuth} className="mt-4 space-y-3">
              <div>
                <label htmlFor="signin-email" className="detail-label">
                  Email
                </label>
                <input
                  id="signin-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    setAuthNote(null)
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="field mt-1.5"
                />
              </div>
              <div>
                <label htmlFor="signin-password" className="detail-label">
                  Password
                </label>
                <input
                  id="signin-password"
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value)
                    setAuthNote(null)
                  }}
                  placeholder="At least 6 characters"
                  autoComplete="current-password"
                  className="field mt-1.5"
                />
              </div>
              <button
                type="submit"
                disabled={authBusy}
                className="btn btn-primary w-full px-3.5 py-2 text-[12.5px] sm:w-auto"
              >
                {authBusy ? (
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Lock size={14} aria-hidden="true" />
                )}
                {authBusy ? 'Checking…' : 'Sign in with email'}
              </button>
            </form>
          ) : (
            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={authBusy}
                className="btn btn-soft w-full px-3.5 py-2.5 text-[13px] sm:w-auto"
              >
                {authBusy ? (
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <span aria-hidden="true" className="font-display text-[14px] font-bold text-[#4285F4]">
                    G
                  </span>
                )}
                Continue with Google
              </button>
              <p className="text-[11.5px] leading-relaxed text-ink-mute">
                Google sign-in opens in a secure pop-up once your Firebase project is connected.
              </p>
            </div>
          )}

          {authNote ? (
            <p
              role={authNote.kind === 'error' ? 'alert' : 'status'}
              className={classNames(
                'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
                authNote.kind === 'error'
                  ? 'border-danger/35 text-danger'
                  : 'border-line bg-input text-ink-soft',
              )}
            >
              {authNote.kind === 'error' ? (
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
              )}
              {authNote.text}
            </p>
          ) : null}

          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-dashed border-line px-3.5 py-2.5 text-[11.5px] leading-relaxed text-ink-mute">
            <Database size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
            Passwords are never stored by SayarLog. Live account sign-in activates when Firebase
            Authentication and Firestore credentials are wired for your deployment.
          </p>
        </section>
      </div>

      <p className="text-center text-[12px] text-ink-mute">
        Looking for exports, backups or a reset?{' '}
        <Link to="/settings#data" className="font-medium text-sage-strong underline">
          Open Settings → Data &amp; sync
        </Link>
      </p>
    </PageTransition>
  )
}
