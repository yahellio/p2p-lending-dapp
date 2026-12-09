import { type ReactNode, useEffect, useRef } from 'react'
import { useI18n } from '../i18n/context'

interface ModalProps {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
}

export function Modal({ title, open, onClose, children }: ModalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { t } = useI18n()

  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-5 text-fg backdrop:bg-shade backdrop:backdrop-blur-sm"
    >
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-light">{title}</h2>
        <button
          type="button"
          aria-label={t.common.close}
          onClick={onClose}
          className="rounded-lg px-2 text-xl text-muted hover:text-fg"
        >
          ×
        </button>
      </div>
      {open && children}
    </dialog>
  )
}
