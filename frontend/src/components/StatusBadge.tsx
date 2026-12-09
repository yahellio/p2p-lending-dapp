import type { LoanStatus } from '../api/types'
import { useI18n } from '../i18n/context'

const styles: Record<LoanStatus, string> = {
  OPEN: 'bg-primary/15 text-ring',
  ACTIVE: 'bg-warning/10 text-warning',
  REPAID: 'bg-success/10 text-success',
  DEFAULTED: 'bg-danger/10 text-danger',
  CANCELLED: 'bg-field text-subtle',
}

export function StatusBadge({ status }: { status: LoanStatus }) {
  const { t } = useI18n()
  return (
    <span className={`inline-flex h-6 items-center rounded-md px-2 text-xs ${styles[status]}`}>
      {t.statuses[status]}
    </span>
  )
}
