import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { io } from 'socket.io-client'
import type { Notification } from '../api/types'
import { useAuth } from '../auth/context'
import { useToast } from '../components/toast'
import { config } from '../config'
import { useI18n } from '../i18n/context'
import { describeNotification } from './describe'

export function NotificationsListener() {
  const { token } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const { t } = useI18n()

  useEffect(() => {
    if (!token) return
    const socket = io(config.apiUrl, { auth: { token } })
    socket.on('notification', (notification: Notification) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      queryClient.invalidateQueries({ queryKey: ['loans'] })
      toast({ ...describeNotification(t, notification), to: `/loans/${notification.loanId}` })
    })
    return () => {
      socket.disconnect()
    }
  }, [token, queryClient, toast, t])

  return null
}
