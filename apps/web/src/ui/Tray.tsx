import { X } from 'lucide-react'
import type { ReactNode } from 'react'
export function Tray({
  title,
  children,
  close,
  extra = '',
}: {
  title: string
  children: ReactNode
  close: () => void
  extra?: string
}) {
  return (
    <section className={'tray ' + extra} data-testid="shop">
      <header>
        <h2>{title}</h2>
        <button aria-label="Zamknij panel" onClick={close}>
          <X size={24} />
        </button>
      </header>
      {children}
    </section>
  )
}
