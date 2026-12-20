import { LoaderCircle } from 'lucide-react'

export function PageLoader({ label = 'Opening your logbook…' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24 text-ink-mute">
      <LoaderCircle size={26} className="animate-spin text-sage-strong" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  )
}
