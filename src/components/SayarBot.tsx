import type { ReactNode } from 'react'
import { classNames } from '../lib/utils'
import { usePreferences } from '../lib/preferences'

export type SayarBotState =
  | 'idle'
  | 'thinking'
  | 'carryover'
  | 'celebrate'
  | 'draft-recovered'

export interface SayarBotPrompt {
  id: string
  label: string
  onClick: () => void
  disabled?: boolean
  title?: string
  icon?: ReactNode
}

interface SayarBotProps {
  state?: SayarBotState
  message?: string
  prompts?: SayarBotPrompt[]
  className?: string
  compact?: boolean
}

const STATE_META: Record<SayarBotState, { label: string; message: string }> = {
  idle: {
    label: 'Ready',
    message: 'Here when you need a nudge — no interruptions while you log.',
  },
  thinking: {
    label: 'Thinking',
    message: 'Checking carryover, scores and recent topics…',
  },
  carryover: {
    label: 'Carryover',
    message: 'Red/yellow items are waiting for a quick re-check.',
  },
  celebrate: {
    label: 'Saved',
    message: 'Session logged — nice and calm.',
  },
  'draft-recovered': {
    label: 'Draft recovered',
    message: 'Picked up the draft you were typing earlier on this device.',
  },
}

function SayarBotMascot({
  state,
  motionEnabled,
}: {
  state: SayarBotState
  motionEnabled: boolean
}) {
  const bob = motionEnabled ? 'sayarbot-bob' : undefined
  const blink = motionEnabled ? 'sayarbot-blink' : undefined
  return (
    <span className="relative inline-flex h-[76px] w-[76px] shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 96 96"
        role="img"
        aria-label="SayarBot, a soft cream and sage study buddy wearing round glasses and holding a pencil and notebook"
        className="h-full w-full overflow-visible"
      >
        <g className={bob}>
          {/* Soft shadow */}
          <ellipse cx="48" cy="88" rx="24" ry="4.5" fill="var(--ink)" opacity="0.08" />
          {/* Notebook (held in front) */}
          <g transform="rotate(-7 25 72)">
            <rect
              x="12"
              y="61"
              width="23"
              height="24"
              rx="4"
              fill="#f4e4dc"
              stroke="#b98a7b"
              strokeWidth="1.6"
            />
            <path d="M18 67.5h11M18 72h9M18 76.5h7" stroke="#b98a7b" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M35 61v24" stroke="#d5aa9d" strokeWidth="1.2" opacity="0.7" />
          </g>
          {/* Pencil */}
          <g transform="rotate(30 77 66)">
            <rect x="74.5" y="46" width="5.5" height="22" rx="2" fill="#efc27a" stroke="#b89053" strokeWidth="1.2" />
            <path d="M74.5 68h5.5l-2.75 6z" fill="#f6e6c9" stroke="#b89053" strokeWidth="1.1" />
            <rect x="74.5" y="43" width="5.5" height="4.5" rx="1.4" fill="#c98f8c" stroke="#a5716e" strokeWidth="1.1" />
          </g>
          {/* Body — sage rounded suit */}
          <rect
            x="20"
            y="24"
            width="56"
            height="60"
            rx="27"
            fill="#dfe9d8"
            stroke="#8aa687"
            strokeWidth="2"
          />
          {/* Cream face / belly */}
          <rect x="27" y="30" width="42" height="41" rx="20" fill="#fbf4e6" stroke="#d9cdb8" strokeWidth="1.2" />
          {/* Sage beret / cap */}
          <path
            d="M26.5 35.5c2.5-14.5 13.5-21.5 23-21.5 10 0 19.5 7 20.5 21-12.5-5-30-4.5-43.5.5z"
            fill="#a9c1a4"
            stroke="#7f9b7b"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="51" cy="14" r="3.2" fill="#a9c1a4" stroke="#7f9b7b" strokeWidth="1.4" />
          {/* Rosy cheeks */}
          <ellipse cx="34.5" cy="57.5" rx="4.6" ry="3" fill="#efb3a8" opacity="0.55" />
          <ellipse cx="61.5" cy="57.5" rx="4.6" ry="3" fill="#efb3a8" opacity="0.55" />
          {/* Tiny round glasses + eyes */}
          <g>
            <circle cx="38" cy="48" r="7.6" fill="#fffdf7" fillOpacity="0.55" stroke="#5f7c5f" strokeWidth="2" />
            <circle cx="58" cy="48" r="7.6" fill="#fffdf7" fillOpacity="0.55" stroke="#5f7c5f" strokeWidth="2" />
            <path d="M45.6 47.5c1.6-1.2 3.2-1.2 4.8 0" fill="none" stroke="#5f7c5f" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M30.4 46.5l-4.4-1M65.6 46.5l4.4-1" stroke="#5f7c5f" strokeWidth="1.6" strokeLinecap="round" />
            <g className={blink}>
              {state === 'thinking' ? (
                <>
                  <circle cx="40" cy="46.5" r="1.8" fill="#35413a" />
                  <circle cx="60" cy="46.5" r="1.8" fill="#35413a" />
                </>
              ) : state === 'celebrate' ? (
                <>
                  <path d="M35 49c1.8-2 4.4-2 6 0M55 49c1.8-2 4.4-2 6 0" fill="none" stroke="#35413a" strokeWidth="1.9" strokeLinecap="round" />
                </>
              ) : (
                <>
                  <circle cx="38" cy="48" r="2" fill="#35413a" />
                  <circle cx="58" cy="48" r="2" fill="#35413a" />
                  <circle cx="38.7" cy="47.2" r="0.6" fill="#fffdf7" />
                  <circle cx="58.7" cy="47.2" r="0.6" fill="#fffdf7" />
                </>
              )}
            </g>
          </g>
          {/* Mouth */}
          {state === 'carryover' ? (
            <path d="M45.5 59.5c1.6 1.4 3.4 1.4 5 0" fill="none" stroke="#8d6b5b" strokeWidth="1.7" strokeLinecap="round" />
          ) : state === 'celebrate' ? (
            <path d="M43.5 58c2.4 3.6 6.6 3.6 9 0" fill="none" stroke="#7d5c4d" strokeWidth="1.8" strokeLinecap="round" />
          ) : (
            <path d="M44 59c2.2 2 5.8 2 8 0" fill="none" stroke="#8d6b5b" strokeWidth="1.7" strokeLinecap="round" />
          )}
          {/* Little arms holding the notebook & pencil */}
          <path d="M26 63.5c-2.5 1.6-4.6 3.2-5.5 5.5" stroke="#8aa687" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M70 64c2.3 1.8 4.2 3.8 4.8 6.6" stroke="#8aa687" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          {state === 'thinking' ? (
            <g fill="#b7c9b4">
              <circle cx="83" cy="22" r="2.2" />
              <circle cx="89" cy="16" r="3" />
              <circle cx="84" cy="10" r="2" />
            </g>
          ) : null}
          {state === 'celebrate' ? (
            <g fill="#e5b970">
              <path d="M13 24l1.4 3.2 3.2 1.4-3.2 1.4L13 33.2 11.6 30 8.4 28.6l3.2-1.4z" />
              <path d="M82 26l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" opacity="0.85" />
            </g>
          ) : null}
          {state === 'carryover' ? (
            <g>
              <circle cx="81" cy="20" r="8.5" fill="#f2d48d" stroke="#b88d3d" strokeWidth="1.5" />
              <path d="M81 15.5v5.5" stroke="#6f5524" strokeWidth="2" strokeLinecap="round" />
              <circle cx="81" cy="24" r="1.2" fill="#6f5524" />
            </g>
          ) : null}
          {state === 'draft-recovered' ? (
            <g transform="rotate(10 82 20)">
              <rect x="74" y="11" width="15" height="18" rx="3" fill="#f4e9d1" stroke="#b89d6b" strokeWidth="1.4" />
              <path d="M77.5 16h8M77.5 19.5h6M77.5 23h4" stroke="#9c8357" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          ) : null}
        </g>
      </svg>
    </span>
  )
}

/** Small non-intrusive helper mascot for /log and Dashboard. */
export function SayarBot({
  state = 'idle',
  message,
  prompts = [],
  className,
  compact = false,
}: SayarBotProps) {
  const { motionEnabled } = usePreferences()
  const meta = STATE_META[state]
  return (
    <aside
      aria-label="SayarBot helper"
      className={classNames(
        'glass flex items-center gap-3 rounded-[24px] px-3.5 py-2.5',
        compact && 'px-3 py-2',
        className,
      )}
    >
      <SayarBotMascot state={state} motionEnabled={motionEnabled} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p className="text-[12.5px] font-semibold text-ink">SayarBot</p>
          <span className="chip px-2 py-0.5 text-[10px]" role="status">
            {meta.label}
          </span>
        </div>
        <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">
          {message ?? meta.message}
        </p>
        {prompts.length > 0 ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {prompts.map((prompt) => (
              <button
                key={prompt.id}
                type="button"
                onClick={prompt.onClick}
                disabled={prompt.disabled}
                title={prompt.title}
                className="btn btn-soft px-2.5 py-1 text-[11px]"
              >
                {prompt.icon}
                {prompt.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  )
}
