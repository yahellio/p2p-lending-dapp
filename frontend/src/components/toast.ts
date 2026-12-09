import { createContext, useContext } from 'react'

export interface Toast {
  title: string
  description?: string
  tone?: 'info' | 'success' | 'error'
  to?: string
}

export const ToastContext = createContext<((toast: Toast) => void) | null>(null)

export function useToast() {
  const push = useContext(ToastContext)
  if (!push) throw new Error('useToast must be used inside Toaster')
  return push
}
