import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { usePreferences } from '../lib/preferences'

interface PageTransitionProps {
  children: ReactNode
  className?: string
}

export function PageTransition({ children, className }: PageTransitionProps) {
  const { motionEnabled } = usePreferences()
  return (
    <motion.div
      initial={motionEnabled ? { opacity: 0, y: 8 } : false}
      animate={{ opacity: 1, y: 0 }}
      exit={motionEnabled ? { opacity: 0, y: -6 } : { opacity: 0 }}
      transition={{ duration: motionEnabled ? 0.2 : 0, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
