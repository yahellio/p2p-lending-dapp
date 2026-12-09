import { type ReactNode, useCallback, useState } from 'react'
import { Link } from 'react-router'
import { type Toast, ToastContext } from './toast'

const TOAST_LIFETIME_MS = 6000

const dots = { info: 'bg-ring', success: 'bg-success', error: 'bg-danger' }

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<(Toast & { id: number })[]>([])

  const push = useCallback((toast: Toast) => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current.slice(-3), { ...toast, id }])
    setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), TOAST_LIFETIME_MS)
  }, [])

  return (
    <ToastContext value={push}>
      {children}
      <div className="fixed right-4 bottom-4 left-4 z-50 flex flex-col items-end gap-2 sm:left-auto">
        {toasts.map((toast) => {
          const body = (
            <>
              <span className={`mt-1.5 size-2 shrink-0 rounded-full ${dots[toast.tone ?? 'info']}`} />
              <span>
                <span className="block text-[13px]">{toast.title}</span>
                {toast.description && <span className="block text-xs text-muted">{toast.description}</span>}
              </span>
            </>
          )
          const className =
            'flex w-full animate-toast-in gap-3 rounded-xl border border-line bg-raised px-4 py-3 shadow-2xl shadow-shade sm:w-80'
          return toast.to ? (
            <Link key={toast.id} to={toast.to} className={`${className} hover:border-subtle`}>
              {body}
            </Link>
          ) : (
            <div key={toast.id} className={className}>
              {body}
            </div>
          )
        })}
      </div>
    </ToastContext>
  )
}
