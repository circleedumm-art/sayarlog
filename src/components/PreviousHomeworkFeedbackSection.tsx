import { Check, LoaderCircle, NotebookPen } from 'lucide-react'
import { HOMEWORK_OUTCOMES, type PreviousHomeworkFeedback } from '../types'
import { FEATURE_COPY } from '../lib/i18n'
import { MY_COPY } from '../lib/copy/my'
import { classNames } from '../lib/utils'

const copy = FEATURE_COPY.en.homework

export function PreviousHomeworkFeedbackSection({
  rows,
  onChange,
  onSave,
  saving,
  saved,
  error,
}: {
  rows: PreviousHomeworkFeedback[]
  onChange: (rows: PreviousHomeworkFeedback[]) => void
  onSave: () => void
  saving: boolean
  saved: boolean
  error: string | null
}) {
  if (rows.length === 0) return null

  const updateRow = (index: number, patch: Partial<PreviousHomeworkFeedback>) => {
    onChange(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)))
  }

  return (
    <section
      aria-label={copy.title}
      className="rounded-2xl border border-line bg-input p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[13px] font-medium text-ink">
            <NotebookPen size={14} className="text-sage-strong" aria-hidden="true" />
            {copy.title}
          </p>
          <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-mute">{copy.hint}</p>
          <p lang="my" className="font-myanmar my-safe mt-1 text-[10.5px] leading-relaxed text-ink-mute">
            {MY_COPY.features.homework.hint}
          </p>
        </div>
        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="btn btn-soft px-2.5 py-1.5 text-[11.5px]"
        >
          {saving ? (
            <LoaderCircle size={12} className="animate-spin" aria-hidden="true" />
          ) : saved ? (
            <Check size={12} aria-hidden="true" />
          ) : (
            <NotebookPen size={12} aria-hidden="true" />
          )}
          {saving ? copy.saving : saved ? copy.saved : copy.save}
        </button>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[11.5px] leading-snug text-danger">
          {error}
        </p>
      ) : null}

      <ul className="mt-3 space-y-2.5">
        {rows.map((row, index) => (
          <li key={row.homeworkId ?? `${row.title}-${index}`} className="rounded-xl border border-line bg-[var(--chip-bg)] p-3">
            <p className="text-[12.5px] font-medium text-ink">{row.title}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-ink-mute">{copy.outcome}</span>
              {HOMEWORK_OUTCOMES.map((outcome) => (
                <button
                  key={outcome}
                  type="button"
                  aria-pressed={row.outcome === outcome}
                  onClick={() => updateRow(index, { outcome })}
                  className={classNames(
                    'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    row.outcome === outcome
                      ? 'border-sage-strong/50 bg-sage-soft text-sage-strong'
                      : 'border-line bg-glass text-ink-soft hover:border-line-strong hover:text-ink',
                  )}
                >
                  {copy.outcomes[outcome]}
                </button>
              ))}
            </div>
            <div className="mt-2 grid gap-2 sm:grid-cols-[140px_minmax(0,1fr)]">
              <label className="block text-[11px] font-medium text-ink-mute">
                <span className="mb-1 block">{copy.grade}</span>
                <input
                  value={row.grade ?? ''}
                  onChange={(event) => updateRow(index, { grade: event.target.value })}
                  placeholder={copy.gradePlaceholder}
                  className="field py-1.5 text-[12px]"
                  autoComplete="off"
                />
              </label>
              <label className="block text-[11px] font-medium text-ink-mute">
                <span className="mb-1 block">{copy.comment}</span>
                <textarea
                  value={row.comment ?? ''}
                  onChange={(event) => updateRow(index, { comment: event.target.value })}
                  rows={1}
                  placeholder={copy.commentPlaceholder}
                  className="field min-h-[34px] resize-y py-1.5 text-[12px]"
                />
              </label>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
