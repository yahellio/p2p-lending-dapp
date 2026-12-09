import type { Notification } from '../api/types'
import type { Dictionary } from '../i18n/en'

export const describeNotification = (t: Dictionary, { type, loanId }: Notification) => {
  const [title, description] = t.notifications.types[type]
  return { title: `${title} · ${t.common.loanNumber(loanId)}`, description }
}
