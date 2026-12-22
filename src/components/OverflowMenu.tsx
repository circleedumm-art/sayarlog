import { useEffect, useRef, useState, type ReactNode } from 'react'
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

/**
 * Single overflow/disclosure trigger for secondary actions and options.
 * Expands with a short click-driven fade/slide; instant when motion is off.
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
  const rootRef = useRef<HTMLDivElement>(null)
  const { motionEnabled } = usePreferences()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent | TouchEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('touchstart', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('touchstart', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={rootRef} className={classNames('relative inline-flex', className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={buttonLabel ? undefined : label}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className={classNames(
          'btn btn-ghost',
          buttonLabel ? 'px-2.5 py-1.5 text-[12px]' : 'h-8 w-8 rounded-lg px-0 py-0',
        )}
      >
        <Icon size={buttonLabel ? 13 : 16} aria-hidden="true" />
        {buttonLabel ? buttonLabel : null}
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            aria-label={label}
            initial={motionEnabled ? { opacity: 0, y: -4, scale: 0.98 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={motionEnabled ? { opacity: 0, y: -4, scale: 0.98 } : { opacity: 0 }}
            transition={{ duration: motionEnabled ? 0.18 : 0, ease: 'easeOut' }}
            className={classNames(
              'absolute top-full z-40 mt-1.5 min-w-[220px] rounded-xl border border-line bg-[var(--glass-strong)] p-2 shadow-soft',
              align === 'right' ? 'right-0' : 'left-0',
              panelClassName,
            )}
          >
            {children(() => setOpen(false))}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
