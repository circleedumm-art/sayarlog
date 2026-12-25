import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Cloud,
  GitMerge,
  HardDrive,
  LoaderCircle,
  ShieldAlert,
} from 'lucide-react'
import { MY_COPY } from '../lib/copy/my'
import { useData, type ConflictChoice } from '../lib/store'
import { classNames } from '../lib/utils'

const C = MY_COPY.account.conflict

function BilingualLabel({
  entry,
  className,
}: {
  entry: { en: string; my: string }
  className?: string
}) {
  return (
    <span className={classNames('inline-flex flex-wrap items-baseline gap-x-1.5', className)}>
      <span>{entry.en}</span>
      <span lang="my" className="font-myanmar my-safe text-[10.5px] font-normal text-ink-mute">
        {entry.my}
      </span>
    </span>
  )
}

export function ConflictDialog() {
  const { conflict, conflictBusy, resolveConflict, syncIssue } = useData()
  const [localError, setLocalError] = useState<string | null>(null)

  const handleChoice = async (choice: ConflictChoice) => {
    if (conflictBusy) return
    setLocalError(null)
    try {
      await resolveConflict(choice)
    } catch (error) {
      console.error('SayarLog: could not resolve the cloud conflict.', error)
      setLocalError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not apply your choice. Nothing was lost — try again.',
      )
    }
  }

  const options: ReadonlyArray<{
    choice: ConflictChoice
    title: { en: string; my: string }
    hint: string
    icon: typeof Cloud
    tone: string
  }> = [
    {
      choice: 'cloud',
      title: C.keepCloud,
      hint: C.keepCloudHint.en,
      icon: Cloud,
      tone: 'border-sage-strong/40 bg-sage-soft/50 text-sage-strong',
    },
    {
      choice: 'device',
      title: C.keepDevice,
      hint: C.keepDeviceHint.en,
      icon: HardDrive,
      tone: 'border-coral/40 bg-coral-soft/40 text-coral',
    },
    {
      choice: 'merge',
      title: C.mergeBoth,
      hint: C.mergeBothHint.en,
      icon: GitMerge,
      tone: 'border-indigo/40 bg-indigo-soft/45 text-indigo',
    },
  ]

  return (
    <AnimatePresence>
      {conflict ? (
        <motion.div
          key="conflict-dialog"
          className="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--overlay)] backdrop-blur-[3px]"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="conflict-title"
            aria-describedby="conflict-body"
            initial={{ y: 28, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 330, damping: 30 }}
            className="glass-strong relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-[28px] p-5 sm:p-7"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-amber/40 bg-amber-soft/50 text-amber">
                <ShieldAlert size={19} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="eyebrow">
                  <BilingualLabel entry={MY_COPY.account.cloudAccount} />
                </p>
                <h2
                  id="conflict-title"
                  className="section-heading mt-1 font-display text-[22px] font-medium leading-tight text-ink sm:text-[25px]"
                >
                  {C.title.en}
                </h2>
                <p
                  lang="my"
                  className="font-myanmar my-safe mt-1 text-[12px] leading-relaxed text-ink-soft"
                >
                  {C.title.my}
                </p>
                <p id="conflict-body" className="mt-2 text-[12.5px] leading-relaxed text-ink-soft">
                  {C.body.en}
                </p>
                <p
                  lang="my"
                  className="font-myanmar my-safe mt-1 text-[11.5px] leading-relaxed text-ink-mute"
                >
                  {C.body.my}
                </p>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                {
                  label: C.thisDevice,
                  icon: HardDrive,
                  counts: conflict.local,
                  tone: 'border-coral/30 bg-coral-soft/25',
                },
                {
                  label: C.cloud,
                  icon: Cloud,
                  counts: conflict.cloud,
                  tone: 'border-sage-strong/30 bg-sage-soft/35',
                },
              ].map((side) => {
                const SideIcon = side.icon
                return (
                  <div
                    key={side.label.en}
                    className={classNames('rounded-2xl border px-3.5 py-3', side.tone)}
                  >
                    <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-ink">
                      <SideIcon size={14} aria-hidden="true" />
                      <BilingualLabel entry={side.label} />
                    </p>
                    <dl className="mt-2.5 space-y-1.5">
                      {(
                        [
                          ['groups', side.counts.groups],
                          ['students', side.counts.students],
                          ['sessions', side.counts.sessions],
                        ] as const
                      ).map(([key, value]) => (
                        <div key={key} className="flex items-center justify-between gap-2">
                          <dt className="text-[11.5px] text-ink-soft">
                            <BilingualLabel entry={C[key]} />
                          </dt>
                          <dd className="font-display text-[17px] font-medium leading-none text-ink tabular-nums">
                            {value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )
              })}
            </div>

            <div className="mt-5 space-y-2.5">
              {options.map((option) => {
                const Icon = option.icon
                return (
                  <button
                    key={option.choice}
                    type="button"
                    disabled={conflictBusy}
                    onClick={() => void handleChoice(option.choice)}
                    className="flex w-full items-start gap-3 rounded-2xl border border-line bg-input px-3.5 py-3 text-left transition-colors hover:border-line-strong hover:bg-glass disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span
                      className={classNames(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                        option.tone,
                      )}
                    >
                      <Icon size={15} aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-ink">
                        <BilingualLabel entry={option.title} />
                      </span>
                      <span className="mt-0.5 block text-[11.5px] leading-relaxed text-ink-soft">
                        {option.hint}
                      </span>
                    </span>
                    {conflictBusy ? (
                      <LoaderCircle
                        size={15}
                        className="mt-1.5 shrink-0 animate-spin text-ink-mute"
                        aria-hidden="true"
                      />
                    ) : null}
                  </button>
                )
              })}
            </div>

            {conflictBusy ? (
              <p
                role="status"
                className="mt-3 flex items-center gap-2 text-[12px] text-ink-soft"
              >
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
                <BilingualLabel entry={C.resolving} />
              </p>
            ) : null}

            {localError || syncIssue ? (
              <p
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/35 px-3.5 py-2.5 text-[12px] leading-relaxed text-danger"
              >
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {localError ?? syncIssue?.message}
              </p>
            ) : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
