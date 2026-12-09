import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { api } from '../api/client'
import type { Notification, NotificationsPage } from '../api/types'
import { Dropdown } from '../components/Dropdown'
import { useI18n } from '../i18n/context'
import { describeNotification } from './describe'

export function NotificationBell() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { t, fmt } = useI18n()
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api<NotificationsPage>('/notifications', { query: { limit: 8 } }),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] })
  const markRead = useMutation({
    mutationFn: (id: number) => api<void>(`/notifications/${id}/read`, { method: 'PATCH' }),
    onSuccess: refresh,
  })
  const markAllRead = useMutation({
    mutationFn: () => api<void>('/notifications/read-all', { method: 'PATCH' }),
    onSuccess: refresh,
  })

  const unread = data?.unread ?? 0

  const open = (notification: Notification, close: () => void) => {
    if (!notification.read) markRead.mutate(notification.id)
    close()
    navigate(`/loans/${notification.loanId}`)
  }

  return (
    <Dropdown
      className="w-80"
      trigger={() => (
        <button
          type="button"
          aria-label={t.notifications.title}
          className="relative flex size-10 items-center justify-center rounded-lg text-muted hover:bg-field hover:text-fg"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Z" strokeLinejoin="round" />
            <path d="M10 20.5a2.2 2.2 0 0 0 4 0" strokeLinecap="round" />
          </svg>
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] text-white">
              {unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-[13px]">{t.notifications.title}</span>
            {unread > 0 && (
              <button type="button" className="text-xs text-ring hover:underline" onClick={() => markAllRead.mutate()}>
                {t.notifications.markAllRead}
              </button>
            )}
          </div>
          {data?.items.length ? (
            data.items.map((notification) => {
              const { title, description } = describeNotification(t, notification)
              return (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => open(notification, close)}
                  className="flex w-full gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-hover"
                >
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.read ? 'bg-transparent' : 'bg-primary'}`}
                  />
                  <span className="flex flex-col gap-0.5">
                    <span className={`text-[13px] ${notification.read ? 'text-muted' : ''}`}>{title}</span>
                    <span className="text-xs text-subtle">{description}</span>
                    <span className="text-[11px] text-subtle">{fmt.date(notification.createdAt)}</span>
                  </span>
                </button>
              )
            })
          ) : (
            <p className="px-3 py-6 text-center text-xs text-subtle">{t.notifications.empty}</p>
          )}
        </>
      )}
    </Dropdown>
  )
}
