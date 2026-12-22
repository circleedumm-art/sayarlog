import { motion } from 'framer-motion'
import { CloudOff, X } from 'lucide-react'
import { usePreferences } from '../lib/preferences'

interface NoticeBannerProps {
  message: string
  onDismiss: () => void
}

export function NoticeBanner({ message, onDismiss }: NoticeBannerProps) {
  const { motionEnabled } = usePreferences()
  return (
    <motion.div
      role="status"
      initial={motionEnabled ? { opacity: 0, y: -8 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={motionEnabled ? { opacity: 0, y: -8 } : { opacity: 0 }}
      transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
      className="glass flex items-start gap-3 rounded-2xl px-4 py-3 text-[13px] text-ink-soft"
    >
      <CloudOff size={16} className="mt-0.5 shrink-0 text-warm" aria-hidden="true" />
      <p className="flex-1 leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notice"
        className="-m-1 rounded-full p-1 text-ink-mute transition-colors hover:bg-sage-soft hover:text-ink"
      >
        <X size={15} aria-hidden="true" />
      </button>
    </motion.div>
  )
}
