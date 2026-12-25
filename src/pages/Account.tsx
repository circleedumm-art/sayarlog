import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  HardDrive,
  ImagePlus,
  Languages,
  LoaderCircle,
  Lock,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
  UserPlus,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PageLoader } from '../components/PageLoader'
import { PageTransition } from '../components/PageTransition'
import { SegmentedControl } from '../components/SegmentedControl'
import { SyncStatusBadge } from '../components/SyncStatusBadge'
import { MY_COPY } from '../lib/copy/my'
import { diagnoseFirebaseError } from '../lib/firebase'
import { usePreferences } from '../lib/preferences'
import {
  useData,
  type DefaultLanguage,
  type ProfileInput,
} from '../lib/store'
import { classNames } from '../lib/utils'

const A = MY_COPY.account
const C = MY_COPY.account.conflict
const S = MY_COPY.sync

type AuthMode = 'login' | 'signup'
type AuthMethod = 'email' | 'google'

interface CopyPair {
  en: string
  my: string
}

function Bilingual({ entry }: { entry: CopyPair }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span>{entry.en}</span>
      <span lang="my" className="font-myanmar my-safe text-[10.5px] font-normal text-ink-mute">
        {entry.my}
      </span>
    </span>
  )
}

function deriveInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'Teacher'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  const letters = parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
  return letters || 'T'
}

function ProfileAvatar({
  photoURL,
  initials,
  size = 'md',
}: {
  photoURL?: string
  initials: string
  size?: 'md' | 'lg'
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  const sizeClass =
    size === 'lg' ? 'h-16 w-16 text-[20px]' : 'h-12 w-12 text-[16px]'

  if (photoURL && failedSrc !== photoURL) {
    return (
      <img
        src={photoURL}
        alt=""
        onError={() => setFailedSrc(photoURL)}
        className={classNames(
          'shrink-0 rounded-full border border-sage-strong/30 object-cover',
          sizeClass,
        )}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={classNames(
        'flex shrink-0 items-center justify-center rounded-full border border-sage-strong/30 bg-sage-soft font-display font-semibold text-sage-strong',
        sizeClass,
      )}
    >
      {initials}
    </span>
  )
}

function ProfileForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial: ProfileInput
  submitLabel: CopyPair
  onSubmit: (input: ProfileInput) => Promise<void>
}) {
  const { chime } = usePreferences()
  const [displayName, setDisplayName] = useState(initial.displayName ?? '')
  const [initials, setInitials] = useState(initial.initials ?? '')
  const [photoURL, setPhotoURL] = useState(initial.photoURL ?? '')
  const [defaultLanguage, setDefaultLanguage] = useState<DefaultLanguage>(
    initial.defaultLanguage ?? 'en',
  )
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<CopyPair | null>(null)

  const previewInitials = initials.trim()
    ? initials
        .replace(/[^\p{L}\p{N}]/gu, '')
        .slice(0, 2)
        .toUpperCase() || deriveInitials(displayName, '')
    : deriveInitials(displayName, '')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setSaved(false)
    setError(null)
    const trimmedName = displayName.replace(/\s+/g, ' ').trim()
    if (!trimmedName) {
      setError(A.validation.displayName)
      chime('error')
      return
    }
    setBusy(true)
    try {
      await onSubmit({
        displayName: trimmedName,
        initials: initials.trim() || undefined,
        photoURL: photoURL.trim() || undefined,
        defaultLanguage,
      })
      setSaved(true)
      chime('save')
    } catch (submitError) {
      console.error('SayarLog: could not save the cloud profile.', submitError)
      const issue = diagnoseFirebaseError(submitError)
      setError({
        en: issue.message,
        my: A.couldNotSaveProfile.my,
      })
      chime('error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-4">
      <div className="flex items-center gap-3 rounded-2xl border border-line bg-input px-3.5 py-3">
        <ProfileAvatar photoURL={photoURL.trim() || undefined} initials={previewInitials} />
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold leading-tight text-ink">
            {displayName.trim() || A.displayNamePlaceholder.en}
          </p>
          <p className="mt-0.5 text-[11.5px] text-ink-mute">
            <Bilingual entry={A.displayName} />
          </p>
        </div>
      </div>

      <div>
        <label htmlFor="profile-name" className="detail-label">
          <Bilingual entry={A.displayName} />
        </label>
        <input
          id="profile-name"
          value={displayName}
          onChange={(event) => {
            setDisplayName(event.target.value)
            setSaved(false)
            setError(null)
          }}
          placeholder={A.displayNamePlaceholder.en}
          autoComplete="name"
          className="field mt-1.5"
          disabled={busy}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="profile-initials" className="detail-label">
            <Bilingual entry={A.initialsOptional} />
          </label>
          <input
            id="profile-initials"
            value={initials}
            onChange={(event) => {
              setInitials(event.target.value)
              setSaved(false)
              setError(null)
            }}
            placeholder={A.initialsPlaceholder.en}
            maxLength={2}
            autoComplete="off"
            className="field mt-1.5 uppercase"
            disabled={busy}
          />
        </div>
        <div>
          <label htmlFor="profile-photo" className="detail-label">
            <ImagePlus size={12} aria-hidden="true" className="mr-1 inline" />
            <Bilingual entry={A.photoUrlOptional} />
          </label>
          <input
            id="profile-photo"
            type="url"
            value={photoURL}
            onChange={(event) => {
              setPhotoURL(event.target.value)
              setSaved(false)
              setError(null)
            }}
            placeholder={A.photoUrlPlaceholder.en}
            autoComplete="photo"
            className="field mt-1.5"
            disabled={busy}
          />
        </div>
      </div>

      <div>
        <p className="detail-label flex items-center gap-1.5">
          <Languages size={12} aria-hidden="true" />
          <Bilingual entry={A.defaultLanguage} />
        </p>
        <SegmentedControl<DefaultLanguage>
          layoutId="account-profile-language"
          label={A.defaultLanguage.en}
          className="mt-2 w-full sm:w-auto"
          value={defaultLanguage}
          onChange={(next) => {
            setDefaultLanguage(next)
            setSaved(false)
            setError(null)
          }}
          options={[
            {
              id: 'en',
              label: (
                <>
                  English
                  <span
                    lang="my"
                    className="font-myanmar my-safe text-[11px] font-normal opacity-80"
                  >
                    · {A.languageEnglish.my}
                  </span>
                </>
              ),
              className: 'flex-1 sm:flex-none',
            },
            {
              id: 'my',
              label: (
                <span lang="my" className="font-myanmar my-safe">
                  {A.languageBurmese.my}
                </span>
              ),
              className: 'flex-1 sm:flex-none',
            },
          ]}
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy}
          className="btn btn-primary px-3.5 py-2 text-[12.5px]"
        >
          {busy ? (
            <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
          ) : (
            <ShieldCheck size={14} aria-hidden="true" />
          )}
          <span className="flex flex-col items-start leading-tight">
            <span>{busy ? A.saving.en : submitLabel.en}</span>
            <span
              lang="my"
              className="font-myanmar my-safe text-[10px] font-normal opacity-85"
            >
              {busy ? A.saving.my : submitLabel.my}
            </span>
          </span>
        </button>
      </div>

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-danger/35 px-3.5 py-2.5 text-[12px] leading-relaxed text-danger"
        >
          <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {error.en}
            {error.my && error.my !== error.en ? (
              <span lang="my" className="font-myanmar my-safe mt-0.5 block text-[11px]">
                {error.my}
              </span>
            ) : null}
          </span>
        </p>
      ) : null}

      {saved ? (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl border border-sage-strong/35 bg-sage-soft/40 px-3.5 py-2.5 text-[12px] leading-relaxed text-sage-strong"
        >
          <CheckCircle2 size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            <Bilingual entry={A.profileSaved} />
          </span>
        </p>
      ) : null}
    </form>
  )
}

function CountsRow({
  groups,
  students,
  sessions,
}: {
  groups: number
  students: number
  sessions: number
}) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {[
        { label: C.groups, value: groups },
        { label: C.students, value: students },
        { label: C.sessions, value: sessions },
      ].map((item) => (
        <div key={item.label.en} className="rounded-2xl border border-line bg-input px-3 py-2.5">
          <p className="font-display text-[22px] font-medium leading-none text-ink tabular-nums">
            {item.value}
          </p>
          <p className="mt-1.5 text-[10.5px] font-medium text-ink-mute">
            <span className="uppercase tracking-[0.08em]">{item.label.en}</span>
            <span lang="my" className="font-myanmar my-safe ml-1">
              {item.label.my}
            </span>
          </p>
        </div>
      ))}
    </div>
  )
}

export function AccountPage() {
  const {
    schools,
    students,
    sessions,
    backend,
    cloudConfigured,
    authReady,
    profileLoading,
    needsProfile,
    authUser,
    cloudProfile,
    syncStatus,
    syncIssue,
    lastSyncedAt,
    online,
    syncNow,
    exportBackup,
    createCloudProfile,
    updateCloudProfile,
    signUpEmail,
    signInEmail,
    signInGoogle,
    signOutUser,
    notice,
    dismissNotice,
  } = useData()
  const { chime } = usePreferences()

  const [mode, setMode] = useState<AuthMode>('login')
  const [method, setMethod] = useState<AuthMethod>('email')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState<CopyPair | null>(null)
  const [accountNote, setAccountNote] = useState<{
    kind: 'ok' | 'error'
    text: string
  } | null>(null)
  const [syncBusy, setSyncBusy] = useState(false)
  const [syncActionNote, setSyncActionNote] = useState<{
    kind: 'ok' | 'error'
    text: string
  } | null>(null)
  const [loggingOut, setLoggingOut] = useState(false)

  const guestMode = !authUser && authReady
  const creatingProfile = Boolean(authUser && needsProfile && authReady)
  const signedIn = Boolean(authUser && !needsProfile && authReady)

  const handleEmailAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (authBusy || !cloudConfigured) return
    setAccountNote(null)
    const trimmedEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setAuthError(A.validation.email)
      chime('error')
      return
    }
    if (password.length < 6) {
      setAuthError(A.validation.password)
      chime('error')
      return
    }
    setAuthError(null)
    setAuthBusy(true)
    try {
      if (mode === 'signup') {
        await signUpEmail(trimmedEmail, password)
      } else {
        await signInEmail(trimmedEmail, password)
      }
      setPassword('')
      chime('check')
    } catch (error) {
      console.error('SayarLog: email authentication failed.', error)
      const issue = diagnoseFirebaseError(error)
      setAuthError({ en: `${issue.message} ${issue.hint}`, my: '' })
      chime('error')
    } finally {
      setAuthBusy(false)
    }
  }

  const handleGoogleAuth = async () => {
    if (authBusy || !cloudConfigured) return
    setAccountNote(null)
    setAuthError(null)
    setAuthBusy(true)
    try {
      await signInGoogle()
      chime('check')
    } catch (error) {
      console.error('SayarLog: Google authentication failed.', error)
      const issue = diagnoseFirebaseError(error)
      setAuthError({ en: `${issue.message} ${issue.hint}`, my: '' })
      chime('error')
    } finally {
      setAuthBusy(false)
    }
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

  const handleLogOut = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    setAccountNote(null)
    try {
      await signOutUser()
      setPassword('')
      setAuthError(null)
      setSyncActionNote(null)
      dismissNotice()
      chime('toggle')
    } catch (error) {
      console.error('SayarLog: could not log out.', error)
      setAccountNote({ kind: 'error', text: `${A.couldNotLogOut.en} ${A.couldNotLogOut.my}` })
      chime('error')
    } finally {
      setLoggingOut(false)
    }
  }

  const syncHeading = S.statusLabelsEn[syncStatus]
  const syncDetail = S.statusDetailsEn[syncStatus]
  const cloudInitials = cloudProfile
    ? cloudProfile.initials || deriveInitials(cloudProfile.displayName, cloudProfile.email)
    : authUser
      ? deriveInitials(authUser.displayName, authUser.email)
      : 'T'

  const checkingAccount = Boolean(authUser && !signedIn && !creatingProfile)
  const headerTitle = signedIn
    ? A.signedInTitle.en
    : creatingProfile
      ? A.createProfile.en
      : checkingAccount
        ? A.loadingAccount.en
        : A.guestTitle.en
  const headerSubtitle = signedIn
    ? A.signedInBody.en
    : creatingProfile
      ? A.createProfileBody.en
      : checkingAccount
        ? `${A.loadingAccount.en} · ${A.loadingAccount.my}`
        : A.guestBody.en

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
        title={headerTitle}
        subtitle={headerSubtitle}
      />

      {!authReady ? (
        <section className="glass card-pad rounded-[28px]">
          <PageLoader label={`${A.loadingAccount.en} · ${A.loadingAccount.my}`} />
        </section>
      ) : creatingProfile && authUser ? (
        /* ------------------------ Create profile step ------------------------ */
        <section
          aria-labelledby="create-profile-heading"
          data-tint="sage"
          className="glass card-pad mx-auto w-full max-w-xl rounded-[28px]"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="eyebrow">{A.profileSetup.en}</p>
              <p lang="my" className="font-myanmar my-safe text-[11px] text-ink-mute">
                {A.profileSetup.my}
              </p>
              <h2
                id="create-profile-heading"
                className="section-heading mt-1 font-display text-[24px] font-medium leading-tight text-ink"
              >
                {A.createProfile.en}
              </h2>
              <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
                {A.createProfile.my}
              </p>
            </div>
            <SyncStatusBadge status="syncing" className="px-2.5 py-1 text-[11px]" />
          </div>

          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">
            {A.createProfileBody.en}
          </p>
          <p lang="my" className="font-myanmar my-safe mt-1 text-[11.5px] leading-relaxed text-ink-mute">
            {A.createProfileBody.my}
          </p>

          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5">
            <Mail size={14} className="shrink-0 text-ink-mute" aria-hidden="true" />
            <p className="min-w-0 flex-1 truncate text-[12.5px] text-ink-soft">
              {authUser.email || authUser.displayName || 'Google account'}
            </p>
          </div>

          <ProfileForm
            initial={{
              displayName:
                authUser.displayName || authUser.email.split('@')[0] || '',
              initials: '',
              photoURL: authUser.photoURL || '',
              defaultLanguage: 'en',
            }}
            submitLabel={A.saveProfile}
            onSubmit={createCloudProfile}
          />
        </section>
      ) : signedIn && authUser ? (
        /* ------------------------- Cloud account view ------------------------ */
        <div className="density-grid grid gap-4">
          <section
            aria-labelledby="cloud-account-heading"
            data-tint="indigo"
            className="glass card-pad rounded-[28px]"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">
                  <Bilingual entry={A.cloudAccount} />
                </p>
                <h2
                  id="cloud-account-heading"
                  className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
                >
                  {A.signedInTitle.en}
                </h2>
                <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
                  {A.signedInTitle.my}
                </p>
              </div>
              <SyncStatusBadge status={syncStatus} className="px-3 py-1.5 text-[12px]" />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-input px-3.5 py-3">
              <ProfileAvatar
                photoURL={cloudProfile?.photoURL}
                initials={cloudInitials}
                size="lg"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[18px] font-semibold leading-tight text-ink">
                  {cloudProfile?.displayName ||
                    authUser.displayName ||
                    authUser.email.split('@')[0] ||
                    'Teacher'}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-ink-soft">
                  <Mail size={13} className="shrink-0" aria-hidden="true" />
                  <span className="truncate">{authUser.email || cloudProfile?.email || '—'}</span>
                </p>
                <p className="mt-1 text-[11px] text-ink-mute">
                  <span className="font-medium">{A.signedInAs.en}:</span>{' '}
                  {authUser.email || 'Google'} ·{' '}
                  <span lang="my" className="font-myanmar my-safe">
                    {A.signedInAs.my}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogOut()}
                disabled={loggingOut}
                className="btn btn-soft shrink-0 px-3 py-2 text-[12px]"
              >
                {loggingOut ? (
                  <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut size={14} aria-hidden="true" />
                )}
                <span className="flex flex-col items-start leading-tight">
                  <span>{loggingOut ? A.checking.en : A.logOut.en}</span>
                  <span
                    lang="my"
                    className="font-myanmar my-safe text-[10px] font-normal opacity-85"
                  >
                    {loggingOut ? A.checking.my : A.logOut.my}
                  </span>
                </span>
              </button>
            </div>

            <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-ink-soft">
              <Database size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
              <span>
                {A.cloudIsSourceOfTruth.en}{' '}
                <span lang="my" className="font-myanmar my-safe text-[11.5px] text-ink-mute">
                  {A.cloudIsSourceOfTruth.my}
                </span>
              </span>
            </p>

            <div className="mt-4 rounded-2xl border border-line bg-input px-3.5 py-3">
              <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-semibold text-ink">
                {syncHeading}
                <span lang="my" className="font-myanmar my-safe text-[11px] font-normal text-ink-mute">
                  · {S.statusLabels[syncStatus]}
                </span>
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">{syncDetail}</p>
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
                    {syncBusy ? S.syncingNow : S.syncNow}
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
                  <span lang="my" className="font-myanmar my-safe text-[10px] font-normal opacity-85">
                    {S.exportBackup}
                  </span>
                </span>
              </button>
            </div>

            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-ink-mute">
              <span className="font-myanmar my-safe" lang="my">
                {S.lastSynced}
              </span>
              <span>
                {lastSyncedAt
                  ? new Date(lastSyncedAt).toLocaleString()
                  : `${S.neverSynced} · Not yet`}
              </span>
              <span>· {online ? 'Online' : 'Offline'}</span>
              <span>· {backend === 'cloud' ? 'Firestore live' : 'Device cache'}</span>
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
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-sage-strong"
                    aria-hidden="true"
                  />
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
                  <span className="chip px-2 py-0.5 text-[10px] text-ink-mute">
                    {syncIssue.code}
                  </span>
                </p>
                <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">{syncIssue.hint}</p>
                <p lang="my" className="font-myanmar my-safe mt-1.5 text-[11px] text-ink-mute">
                  {S.issueTitle} · {S.errorCode}: {syncIssue.code}
                </p>
              </div>
            ) : null}

            {notice ? (
              <p
                role="status"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-line bg-input px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink-soft"
              >
                <Cloud size={14} className="mt-0.5 shrink-0 text-sage-strong" aria-hidden="true" />
                <span className="flex-1">{notice}</span>
                <button
                  type="button"
                  onClick={dismissNotice}
                  className="rounded-full px-1.5 text-[11px] text-ink-mute transition-colors hover:text-ink"
                >
                  Dismiss
                </button>
              </p>
            ) : null}

            <div className="mt-4">
              <CountsRow
                groups={schools.length}
                students={students.length}
                sessions={sessions.length}
              />
            </div>
          </section>

          <section
            aria-labelledby="cloud-profile-heading"
            data-tint="sage"
            className="glass card-pad rounded-[28px]"
          >
            <p className="eyebrow">{A.cloudAccount.en}</p>
            <h2
              id="cloud-profile-heading"
              className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
            >
              {A.profileEditTitle.en}
            </h2>
            <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
              {A.profileEditTitle.my}
            </p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
              Changes save to your cloud profile in Firestore and update your Firebase account name.
            </p>
            <ProfileForm
              key={authUser.uid}
              initial={{
                displayName:
                  cloudProfile?.displayName ||
                  authUser.displayName ||
                  authUser.email.split('@')[0] ||
                  '',
                initials: cloudProfile?.initials ?? '',
                photoURL: cloudProfile?.photoURL ?? authUser.photoURL ?? '',
                defaultLanguage: cloudProfile?.defaultLanguage ?? 'en',
              }}
              submitLabel={A.saveChanges}
              onSubmit={updateCloudProfile}
            />
          </section>
        </div>
      ) : guestMode ? (
        /* ----------------------- Guest + Sign in/up view --------------------- */
        <div className="density-grid grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section
            aria-labelledby="guest-heading"
            data-tint="sage"
            className="glass card-pad rounded-[28px]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow">
                  <Bilingual entry={A.guestMode} />
                </p>
                <h2
                  id="guest-heading"
                  className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
                >
                  {A.guestTitle.en}
                </h2>
                <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
                  {A.guestTitle.my}
                </p>
              </div>
              <SyncStatusBadge status="signed-out" className="px-2.5 py-1 text-[11px]" />
            </div>
            <p className="mt-3 text-[12.5px] leading-relaxed text-ink-soft">{A.guestBody.en}</p>
            <p lang="my" className="font-myanmar my-safe mt-1 text-[11.5px] leading-relaxed text-ink-mute">
              {A.guestBody.my}
            </p>

            <div className="mt-4 flex items-start gap-2 rounded-2xl border border-line bg-input px-3.5 py-3 text-[12px] leading-relaxed text-ink-soft">
              <HardDrive size={14} className="mt-0.5 shrink-0 text-ink-mute" aria-hidden="true" />
              <span>
                {S.statusDetailsEn['signed-out']} ·{' '}
                <span lang="my" className="font-myanmar my-safe text-[11px] text-ink-mute">
                  {S.statusLabels['signed-out']}
                </span>
              </span>
            </div>

            <div className="mt-4">
              <CountsRow
                groups={schools.length}
                students={students.length}
                sessions={sessions.length}
              />
            </div>
          </section>

          <section
            aria-labelledby="signin-heading"
            data-tint="coral"
            className="glass card-pad rounded-[28px]"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="eyebrow">{A.cloudAccount.en}</p>
                <h2
                  id="signin-heading"
                  className="section-heading mt-1 font-display text-[23px] font-medium leading-tight text-ink"
                >
                  {A.signInTitle.en}
                </h2>
                <p lang="my" className="font-myanmar my-safe mt-0.5 text-[12px] text-ink-soft">
                  {A.signInTitle.my}
                </p>
              </div>
              <Cloud size={18} className="mt-1 shrink-0 text-sage-strong" aria-hidden="true" />
            </div>

            {!cloudConfigured ? (
              <p
                role="status"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-amber/35 bg-amber-soft/30 px-3.5 py-2.5 text-[12px] leading-relaxed text-ink-soft"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0 text-amber" aria-hidden="true" />
                <span>
                  {A.cloudNotConfigured.en}
                  <span lang="my" className="font-myanmar my-safe mt-0.5 block text-[11px]">
                    {A.cloudNotConfigured.my}
                  </span>
                </span>
              </p>
            ) : null}

            <SegmentedControl<AuthMode>
              layoutId="account-auth-mode"
              label={`${A.logIn.en} / ${A.signUp.en}`}
              className="mt-4 w-full sm:w-auto"
              value={mode}
              onChange={(next) => {
                setMode(next)
                setPassword('')
                setAuthError(null)
                setAccountNote(null)
              }}
              options={[
                {
                  id: 'login',
                  label: (
                    <>
                      <LogIn size={13} aria-hidden="true" />
                      <Bilingual entry={A.logIn} />
                    </>
                  ),
                  className: 'flex-1 sm:flex-none',
                },
                {
                  id: 'signup',
                  label: (
                    <>
                      <UserPlus size={13} aria-hidden="true" />
                      <Bilingual entry={A.signUp} />
                    </>
                  ),
                  className: 'flex-1 sm:flex-none',
                },
              ]}
            />

            <SegmentedControl<AuthMethod>
              layoutId="account-signin-method"
              label="Sign-in method"
              className="mt-2.5 w-full sm:w-auto"
              value={method}
              onChange={(next) => {
                setMethod(next)
                setAuthError(null)
              }}
              options={[
                {
                  id: 'email',
                  label: (
                    <>
                      <Mail size={13} aria-hidden="true" />
                      <Bilingual entry={A.emailPassword} />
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
                      {A.google.en}
                    </>
                  ),
                  className: 'flex-1 sm:flex-none',
                },
              ]}
            />

            {method === 'email' ? (
              <form onSubmit={(event) => void handleEmailAuth(event)} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="signin-email" className="detail-label">
                    <Bilingual entry={A.email} />
                  </label>
                  <input
                    id="signin-email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value)
                      setAuthError(null)
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="field mt-1.5"
                    disabled={authBusy || !cloudConfigured}
                  />
                </div>
                <div>
                  <label htmlFor="signin-password" className="detail-label">
                    <Bilingual entry={A.password} />
                  </label>
                  <input
                    id="signin-password"
                    type="password"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value)
                      setAuthError(null)
                    }}
                    placeholder={A.passwordPlaceholder.en}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="field mt-1.5"
                    disabled={authBusy || !cloudConfigured}
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy || !cloudConfigured}
                  className="btn btn-primary w-full px-3.5 py-2 text-[12.5px] sm:w-auto"
                >
                  {authBusy ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : mode === 'signup' ? (
                    <UserPlus size={14} aria-hidden="true" />
                  ) : (
                    <Lock size={14} aria-hidden="true" />
                  )}
                  <span className="flex flex-col items-start leading-tight">
                    <span>
                      {authBusy
                        ? mode === 'signup'
                          ? A.creatingAccount.en
                          : A.loggingIn.en
                        : mode === 'signup'
                          ? A.signUpWithEmail.en
                          : A.logInWithEmail.en}
                    </span>
                    <span
                      lang="my"
                      className="font-myanmar my-safe text-[10px] font-normal opacity-85"
                    >
                      {authBusy
                        ? mode === 'signup'
                          ? A.creatingAccount.my
                          : A.loggingIn.my
                        : mode === 'signup'
                          ? A.signUpWithEmail.my
                          : A.logInWithEmail.my}
                    </span>
                  </span>
                </button>
              </form>
            ) : (
              <div className="mt-4 space-y-3">
                <button
                  type="button"
                  onClick={() => void handleGoogleAuth()}
                  disabled={authBusy || !cloudConfigured}
                  className="btn btn-soft w-full px-3.5 py-2.5 text-[13px] sm:w-auto"
                >
                  {authBusy ? (
                    <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="font-display text-[14px] font-bold text-[#4285F4]"
                    >
                      G
                    </span>
                  )}
                  <span className="flex flex-col items-start leading-tight">
                    <span>
                      {authBusy
                        ? mode === 'signup'
                          ? A.creatingAccount.en
                          : A.loggingIn.en
                        : mode === 'signup'
                          ? A.signUpWithGoogle.en
                          : A.logInWithGoogle.en}
                    </span>
                    <span
                      lang="my"
                      className="font-myanmar my-safe text-[10px] font-normal opacity-85"
                    >
                      {mode === 'signup'
                        ? A.signUpWithGoogle.my
                        : A.logInWithGoogle.my}
                    </span>
                  </span>
                </button>
                <p className="text-[11.5px] leading-relaxed text-ink-mute">
                  Google sign-in opens a secure pop-up. Choose the account you want to use for
                  SayarLog.
                </p>
              </div>
            )}

            {authError ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/35 px-3.5 py-2.5 text-[12px] leading-relaxed text-danger"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>
                  {authError.en}
                  {authError.my ? (
                    <span lang="my" className="font-myanmar my-safe mt-0.5 block text-[11px]">
                      {authError.my}
                    </span>
                  ) : null}
                </span>
              </p>
            ) : null}

            {accountNote ? (
              <p
                role={accountNote.kind === 'error' ? 'alert' : 'status'}
                className={classNames(
                  'mt-3 flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed',
                  accountNote.kind === 'error'
                    ? 'border-danger/35 text-danger'
                    : 'border-line bg-input text-ink-soft',
                )}
              >
                {accountNote.kind === 'error' ? (
                  <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-sage-strong"
                    aria-hidden="true"
                  />
                )}
                {accountNote.text}
              </p>
            ) : null}

            <p className="mt-4 flex items-start gap-2 rounded-2xl border border-dashed border-line px-3.5 py-2.5 text-[11.5px] leading-relaxed text-ink-mute">
              <ShieldCheck size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              Passwords are handled by Firebase Authentication and never stored by SayarLog. You can
              keep teaching as a guest on this device at any time.
            </p>
          </section>
        </div>
      ) : profileLoading || authUser ? (
        <section className="glass card-pad rounded-[28px]">
          <PageLoader label={`${A.loadingAccount.en} · ${A.loadingAccount.my}`} />
        </section>
      ) : null}

      <p className="text-center text-[12px] text-ink-mute">
        Looking for exports, backups or a reset?{' '}
        <Link to="/settings#data" className="font-medium text-sage-strong underline">
          Open Settings → Data &amp; sync
        </Link>
      </p>
    </PageTransition>
  )
}

