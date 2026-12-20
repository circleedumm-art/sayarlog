import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, Share, Smartphone, X } from 'lucide-react'
import { usePreferences } from '../lib/preferences'

export const INSTALL_DISMISSED_KEY = 'sayarlog:install-dismissed:v1'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type Platform = 'android' | 'ios' | 'desktop'

function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'desktop'
  const ua = navigator.userAgent
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  if (/iPad|iPhone|iPod/i.test(ua) || isIPadOS) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const displayMode = window.matchMedia?.('(display-mode: standalone)').matches ?? false
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return displayMode || iosStandalone
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(pointer: coarse)').matches ?? false
}

/**
 * Touchscreen / mobile PWA install card.
 * - Hidden once the app runs standalone (already installed).
 * - Android / Chrome uses the native `beforeinstallprompt` flow when available.
 * - iOS / Safari shows a concise "Add to Home Screen" guide instead.
 * - Dismissible; the choice is remembered locally.
 */
export function InstallPrompt() {
  const { motionEnabled, chime } = usePreferences()
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(INSTALL_DISMISSED_KEY) === '1'
    } catch {
      return false
    }
  })
  const [standalone, setStandalone] = useState<boolean>(isStandalone)
  const [platform] = useState<Platform>(detectPlatform)
  const [touch] = useState<boolean>(isTouchDevice)
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installing, setInstalling] = useState(false)

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as BeforeInstallPromptEvent)
    }
    const onInstalled = () => {
      setStandalone(true)
      setPromptEvent(null)
    }
    const media = window.matchMedia?.('(display-mode: standalone)')
    const onDisplayChange = () => setStandalone(isStandalone())

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    media?.addEventListener('change', onDisplayChange)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
      media?.removeEventListener('change', onDisplayChange)
    }
  }, [])

  const dismiss = () => {
    setDismissed(true)
    try {
      window.localStorage.setItem(INSTALL_DISMISSED_KEY, '1')
    } catch {
      // Ignore storage errors.
    }
    chime('toggle')
  }

  // Shown only when not installed: iOS Safari always gets the Add-to-Home-Screen
  // guide; Android/Chrome and desktop browsers show once installable.
  const show =
    !standalone &&
    !dismissed &&
    (platform === 'ios' || promptEvent !== null || (platform === 'android' && touch))

  const handleInstall = async () => {
    if (!promptEvent) return
    setInstalling(true)
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice?.outcome === 'accepted') {
        setStandalone(true)
        chime('success')
      } else {
        chime('toggle')
      }
    } catch (error) {
      console.warn('SayarLog: install prompt failed.', error)
    } finally {
      setPromptEvent(null)
      setInstalling(false)
    }
  }

  return (
    <AnimatePresence>
      {show ? (
        <motion.section
          aria-labelledby="install-prompt-heading"
          data-tint="coral"
          initial={motionEnabled ? { opacity: 0, y: 10 } : false}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={motionEnabled ? { duration: 0.28, ease: [0.22, 1, 0.36, 1] } : { duration: 0 }}
          className="glass card-pad rounded-[26px]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="skill-tile h-10 w-10 shrink-0 rounded-2xl" data-skill="Listening">
                <Smartphone size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="eyebrow">Install app</p>
                <h2
                  id="install-prompt-heading"
                  className="section-heading mt-0.5 font-display text-[19px] font-medium leading-tight text-ink"
                >
                  Add SayarLog to your home screen
                </h2>
                {platform === 'ios' ? (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
                    Tap <Share size={12} className="inline align-[-2px]" aria-hidden="true" />{' '}
                    <span className="font-medium text-ink">Share</span> in Safari, then choose{' '}
                    <span className="font-medium text-ink">Add to Home Screen</span> for a
                    full-screen, offline-ready notebook.
                  </p>
                ) : (
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-soft">
                    {promptEvent
                      ? 'Install SayarLog for a full-screen, offline-ready notebook that opens like a native app.'
                      : 'Open your browser menu and choose “Install app” or “Add to Home screen” for a full-screen, offline-ready notebook.'}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install app banner"
              className="btn btn-ghost h-8 w-8 shrink-0 rounded-full px-0 py-0"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            {platform !== 'ios' && promptEvent ? (
              <button
                type="button"
                onClick={() => void handleInstall()}
                disabled={installing}
                className="btn btn-primary px-3.5 py-2 text-[12.5px]"
              >
                <Download size={14} aria-hidden="true" />
                {installing ? 'Opening installer…' : 'Install app'}
              </button>
            ) : null}
            <button
              type="button"
              onClick={dismiss}
              className="btn btn-ghost px-3.5 py-2 text-[12.5px]"
            >
              Not now
            </button>
          </div>
        </motion.section>
      ) : null}
    </AnimatePresence>
  )
}
