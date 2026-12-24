import {
  useRef,
  useSyncExternalStore,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react'
import { MotionConfig, motion, type PanInfo } from 'framer-motion'
import { ArrowRight, Trash2 } from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

export interface SwipeRowProps {
  children: ReactNode
  /** Horizontal swipe threshold in pixels (default 64). */
  threshold?: number
  onSwipeLeft?: () => void | Promise<void>
  onSwipeRight?: () => void | Promise<void>
  /** Action shown on the right-hand panel when swiping left (e.g. Delete). */
  swipeLeftLabel?: string
  /** Action shown on the left-hand panel when swiping right (e.g. Advance). */
  swipeRightLabel?: string
  /** Optional Burmese label rendered with .font-myanmar .my-safe. */
  swipeLeftLabelMy?: string
  swipeRightLabelMy?: string
  swipeLeftHint?: string
  swipeRightHint?: string
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  disabled?: boolean
  className?: string
  foregroundClassName?: string
}

/** True on touch-first devices (`pointer: coarse`) or devices reporting touch points. */
function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  const coarse =
    typeof window.matchMedia === 'function' &&
    (window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(hover: none)').matches)
  const touchPoints =
    typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0
  return coarse || touchPoints
}

function subscribeTouchDevice(onChange: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => undefined
  }
  const queries = [
    window.matchMedia('(pointer: coarse)'),
    window.matchMedia('(hover: none)'),
  ]
  queries.forEach((query) => query.addEventListener('change', onChange))
  return () => queries.forEach((query) => query.removeEventListener('change', onChange))
}

function useTouchDevice(): boolean {
  return useSyncExternalStore(subscribeTouchDevice, isTouchDevice, () => false)
}

/**
 * Motion-safe horizontal swipe wrapper for touchscreens.
 *
 * - Framer Motion drag/pan is gated by `MotionConfig reducedMotion="user"`
 *   (app-level and here) and `preferences.motionEnabled`.
 * - Uses `dragDirectionLock` + `touch-action: pan-y` + a directional offset
 *   check so vertical scrolling never triggers an action.
 * - Every gesture has visible button fallbacks in the parent UI.
 */
export function SwipeRow({
  children,
  threshold = 64,
  onSwipeLeft,
  onSwipeRight,
  swipeLeftLabel = 'Delete',
  swipeRightLabel = 'Advance',
  swipeLeftLabelMy,
  swipeRightLabelMy,
  swipeLeftHint,
  swipeRightHint,
  leftIcon,
  rightIcon,
  disabled = false,
  className,
  foregroundClassName,
}: SwipeRowProps) {
  const { motionEnabled } = usePreferences()
  const touchDevice = useTouchDevice()
  const gesturesEnabled = touchDevice && motionEnabled && !disabled
  const draggedRef = useRef(false)

  const handleDragStart = () => {
    draggedRef.current = false
  }

  const handleDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 8) draggedRef.current = true
  }

  const handleClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!draggedRef.current) return
    event.preventDefault()
    event.stopPropagation()
  }

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!gesturesEnabled) return
    const offsetX = info.offset.x
    const offsetY = info.offset.y
    const horizontal = Math.abs(offsetX) > Math.abs(offsetY) * 1.25
    if (!horizontal) return

    const distancePassed = Math.abs(offsetX) >= threshold
    const velocityPassed = Math.abs(info.velocity.x) >= 520 && Math.abs(offsetX) >= 24
    if (!distancePassed && !velocityPassed) return

    const run = (action: () => void | Promise<void>) => {
      try {
        void Promise.resolve(action()).catch((error) => {
          console.error('SayarLog: swipe action failed.', error)
        })
      } catch (error) {
        console.error('SayarLog: swipe action failed.', error)
      }
    }
    if (offsetX > 0) {
      if (onSwipeRight) run(onSwipeRight)
    } else if (onSwipeLeft) {
      run(onSwipeLeft)
    }
  }

  const hasLeft = Boolean(onSwipeLeft)
  const hasRight = Boolean(onSwipeRight)

  return (
    <MotionConfig reducedMotion="user">
      <div className={classNames('swipe-row relative overflow-hidden', className)}>
        {/* Right-swipe action panel (revealed on the left while dragging right). */}
        {hasRight ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 flex w-1/2 items-center gap-1.5 bg-sage-soft px-3 text-[11px] font-semibold text-sage-strong"
          >
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sage-strong/15">
              {rightIcon ?? <ArrowRight size={13} aria-hidden="true" />}
            </span>
            <span className="min-w-0 truncate">
              <span className="block truncate">{swipeRightLabel}</span>
              {swipeRightLabelMy ? (
                <span
                  lang="my"
                  className="font-myanmar my-safe block truncate text-[9.5px] font-normal"
                >
                  {swipeRightLabelMy}
                </span>
              ) : null}
              {swipeRightHint ? (
                <span className="block truncate text-[9.5px] font-normal opacity-80">
                  {swipeRightHint}
                </span>
              ) : null}
            </span>
          </div>
        ) : null}

        {/* Left-swipe action panel (revealed on the right while dragging left). */}
        {hasLeft ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 flex w-1/2 items-center justify-end gap-1.5 bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] px-3 text-[11px] font-semibold text-danger"
          >
            <span className="min-w-0 truncate text-right">
              <span className="block truncate">{swipeLeftLabel}</span>
              {swipeLeftLabelMy ? (
                <span
                  lang="my"
                  className="font-myanmar my-safe block truncate text-[9.5px] font-normal"
                >
                  {swipeLeftLabelMy}
                </span>
              ) : null}
              {swipeLeftHint ? (
                <span className="block truncate text-[9.5px] font-normal opacity-80">
                  {swipeLeftHint}
                </span>
              ) : null}
            </span>
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-danger/15">
              {leftIcon ?? <Trash2 size={13} aria-hidden="true" />}
            </span>
          </div>
        ) : null}

        <motion.div
          drag={gesturesEnabled ? 'x' : false}
          dragDirectionLock
          dragConstraints={{ left: -120, right: 120 }}
          dragElastic={0.08}
          dragMomentum={false}
          dragSnapToOrigin
          onPointerDownCapture={() => {
            draggedRef.current = false
          }}
          onDragStart={handleDragStart}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          onClickCapture={handleClickCapture}
          style={{ touchAction: 'pan-y' }}
          className={classNames(
            'relative z-10 bg-input',
            disabled && 'opacity-70',
            foregroundClassName,
          )}
          aria-roledescription={gesturesEnabled ? 'swipeable row' : undefined}
        >
          {children}
        </motion.div>
      </div>
    </MotionConfig>
  )
}
