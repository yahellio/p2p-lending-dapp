import { type ReactNode, useEffect, useRef, useState } from 'react'

interface DropdownProps {
  trigger: (open: boolean) => ReactNode
  children: (close: () => void) => ReactNode
  className?: string
  align?: 'left' | 'right'
}

export function Dropdown({ trigger, children, className = 'w-56', align = 'right' }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const closeOnOutside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <div onClick={() => setOpen(!open)}>{trigger(open)}</div>
      {open && (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} z-30 mt-2 max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-raised p-1.5 shadow-2xl shadow-shade ${className}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}

export function MenuItem({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[13px] text-muted hover:bg-hover hover:text-fg"
    >
      {children}
    </button>
  )
}
