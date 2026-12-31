import { useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, ImagePlus, Languages, LoaderCircle, ShieldCheck } from 'lucide-react'
import { MY_COPY } from '../lib/copy/my'
import { diagnoseFirebaseError } from '../lib/firebase'
import { usePreferences } from '../lib/preferences'
import type { DefaultLanguage, ProfileInput } from '../lib/store'
import type { TeacherHonorific } from '../types'
import { classNames } from '../lib/utils'
import { SegmentedControl } from './SegmentedControl'

const A = MY_COPY.account

export interface CopyPair {
  en: string
  my: string
}

export function Bilingual({ entry }: { entry: CopyPair }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-1.5">
      <span>{entry.en}</span>
      <span lang="my" className="font-myanmar my-safe text-[10.5px] font-normal text-ink-mute">
        {entry.my}
      </span>
    </span>
  )
}

export function deriveInitials(name: string, email: string): string {
  const source = name.trim() || email.trim() || 'Teacher'
  const parts = source.split(/[\s@._-]+/).filter(Boolean)
  const letters = parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
  return letters || 'T'
}

export function ProfileAvatar({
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

export function ProfileForm({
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
  const [honorific, setHonorific] = useState<TeacherHonorific>(
    initial.honorific ?? 'sayar',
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
        honorific,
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

      <div>
        <p className="detail-label">Teacher honorific</p>
        <SegmentedControl<TeacherHonorific>
          layoutId="account-profile-honorific"
          label="Teacher honorific"
          className="mt-2 w-full sm:w-auto"
          value={honorific}
          onChange={(next) => {
            setHonorific(next)
            setSaved(false)
            setError(null)
          }}
          options={[
            {
              id: 'sayar',
              label: (
                <>
                  Sayar
                  <span
                    lang="my"
                    className="font-myanmar my-safe text-[11px] font-normal opacity-80"
                  >
                    · ဆရာ
                  </span>
                </>
              ),
              className: 'flex-1 sm:flex-none',
            },
            {
              id: 'sayarma',
              label: (
                <>
                  Sayarma
                  <span
                    lang="my"
                    className="font-myanmar my-safe text-[11px] font-normal opacity-80"
                  >
                    · ဆရာမ
                  </span>
                </>
              ),
              className: 'flex-1 sm:flex-none',
            },
          ]}
        />
        <p className="mt-2 text-[11.5px] leading-relaxed text-ink-mute">
          Shown softly beside the Dashboard greeting and in PDF report headers.
        </p>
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
