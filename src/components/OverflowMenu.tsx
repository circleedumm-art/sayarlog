import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { MoreHorizontal, type LucideIcon } from 'lucide-react'
import { usePreferences } from '../lib/preferences'
import { classNames } from '../lib/utils'

interface OverflowMenuProps {
  label: string
  buttonLabel?: string
  icon?: LucideIcon
  align?: 'left' | 'right'
  className?: string
  panelClassName?: string
  children: (close: () => void) => ReactNode
}

const VIEWPORT_MARGIN = 8
const PANEL_GAP = 6

interface PanelCoords {
  top: number
  left: number
  opensUp: boolean
}

/**
 * Single overflow/disclosure trigger for secondary actions and options.
 * The panel is fixed-positioned and viewport-clamped so it never clips off
 * screen. It expands with a short spring fade/slide; instant when motion is off.
 */
export function OverflowMenu({
  label,
  buttonLabel,
  icon: Icon = MoreHorizontal,
  align = 'right',
  className,
  panelClassName,
  children,
}: OverflowMenuProps) {
  const [open, setOpen] = useState(false)
  const [coords, setCoords] = useState<PanelCoords | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const { motionEnabled } = usePreferences()

  const close = useCallback(() => {
    setOpen(false)
  }, [])

  const dismissToTrigger = useCallback(() => {
    setOpen(false)
    buttonRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        dismissToTrigger()
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open, dismissToTrigger])

  useLayoutEffect(() => {
    if (!open) return
    const position = () => {
      const trigger = buttonRef.current
      const panel = panelRef.current
      if (!trigger || !panel) return
      const triggerRect = trigger.getBoundingClientRect()
      const panelRect = panel.getBoundingClientRect()
      const viewportWidth = window.innerWidth
      const viewportHeight = window.innerHeight
      const maxLeft = Math.max(
        VIEWPORT_MARGIN,
        viewportWidth - panelRect.width - VIEWPORT_MARGIN,
      )
      const preferredLeft =
        align === 'right' ? triggerRect.right - panelRect.width : triggerRect.left
      const left = Math.min(Math.max(VIEWPORT_MARGIN, preferredLeft), maxLeft)
      const spaceBelow = viewportHeight - triggerRect.bottom - PANEL_GAP - VIEWPORT_MARGIN
      const opensUp = spaceBelow < panelRect.height && triggerRect.top > spaceBelow
      const top = opensUp
        ? Math.max(VIEWPORT_MARGIN, triggerRect.top - panelRect.height - PANEL_GAP)
        : Math.min(
            triggerRect.bottom + PANEL_GAP,
            Math.max(VIEWPORT_MARGIN, viewportHeight - panelRect.height - VIEWPORT_MARGIN),
          )
      setCoords((previous) => {
        if (previous && previous.top === top && previous.left === left && previous.opensUp === opensUp) {
          return previous
        }
        return { top, left, opensUp }
      })
    }
    position()
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => {
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
    }
  }, [open, align])

  return (
    <div ref={rootRef} className={classNames('relative inline-flex', className)}>
      <motion.button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={buttonLabel ? undefined : label}
        title={label}
        onClick={() => setOpen((value) => !value)}
        whileHover={motionEnabled ? { y: -1.5 } : undefined}
        whileTap={motionEnabled ? { scale: 0.9 } : undefined}
        transition={{ type: 'spring', stiffness: 540, damping: 26, mass: 0.55 }}
        className={classNames(
          'btn btn-ghost',
          buttonLabel ? 'px-2.5 py-1.5 text-[12px]' : 'h-8 w-8 rounded-lg px-0 py-0',
        )}
      >
        <motion.span
          className="inline-flex items-center justify-center"
          animate={motionEnabled ? { rotate: open ? 90 : 0 } : undefined}
          transition={{ type: 'spring', stiffness: 460, damping: 24, mass: 0.6 }}
          aria-hidden="true"
        >
          <Icon size={buttonLabel ? 13 : 16} aria-hidden="true" />
        </motion.span>
        {buttonLabel ? buttonLabel : null}
      </motion.button>
      <AnimatePresence>
        {open ? (
          <motion.div
            ref={panelRef}
            role="menu"
            aria-label={label}
            initial={motionEnabled ? { opacity: 0, y: coords?.opensUp ? 4 : -4, scale: 0.97 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 0, y: coords?.opensUp ? 4 : -4, scale: 0.97 } : { opacity: 0 }}
            transition={
              motionEnabled
                ? { type: 'spring', stiffness: 480, damping: 34, mass: 0.65 }
                : { duration: 0 }
            }
            style={{
              position: 'fixed',
              top: coords?.top ?? 0,
              left: coords?.left ?? 0,
              visibility: coords ? 'visible' : 'hidden',
              transformOrigin: `${align === 'right' ? 'right' : 'left'} ${
                coords?.opensUp ? 'bottom' : 'top'
              }`,
            }}
            className={classNames(
              'z-50 min-w-[220px] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-line bg-[var(--glass-strong)] p-2 shadow-soft',
              'max-h-[min(420px,calc(100vh-5rem))]',
              panelClassName,
            )}
          >
            {children(close)}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
