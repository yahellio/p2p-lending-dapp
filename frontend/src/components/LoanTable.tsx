import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { type LoansParams, useTokenPrices } from '../api/queries'
import type { Loan, SortOrder } from '../api/types'
import { loanToValue, toUsd } from '../lib/format'
import { TokenPair } from './TokenIcon'
import { Empty } from './ui'
import { useI18n } from '../i18n/context'

type SortKey = NonNullable<LoansParams['sort']>

interface LoanTableProps {
  loans: Loan[]
  sort: SortKey
  order: SortOrder
  onSort: (sort: SortKey, order: SortOrder) => void
  lastColumn: { title: string; render: (loan: Loan) => ReactNode }
  empty: ReactNode
}

const grid = '@3xl:grid @3xl:grid-cols-[1.6fr_1.2fr_1.2fr_0.7fr_0.7fr_0.8fr_1fr] @3xl:items-center @3xl:gap-4'

export function LoanTable({ loans, sort, order, onSort, lastColumn, empty }: LoanTableProps) {
  const prices = useTokenPrices()
  const { t, fmt } = useI18n()

  const header = (title: string, key?: SortKey) =>
    key ? (
      <button
        type="button"
        onClick={() => onSort(key, sort === key && order === 'desc' ? 'asc' : 'desc')}
        className={`flex items-center gap-1 text-left hover:text-fg ${sort === key ? 'text-fg' : ''}`}
      >
        {title}
        <span className="text-[10px]">{sort === key ? (order === 'desc' ? '↓' : '↑') : ''}</span>
      </button>
    ) : (
      <span>{title}</span>
    )

  if (loans.length === 0) return <Empty>{empty}</Empty>

  return (
    <div className="@container">
      <div className={`hidden border-b border-line px-4 pb-3 text-xs text-muted ${grid}`}>
        {header(t.markets.market)}
        {header(t.common.amount, 'principal')}
        {header(t.common.collateral)}
        {header('LTV')}
        {header(t.common.rate, 'rateBps')}
        {header(t.common.term, 'duration')}
        {header(lastColumn.title)}
      </div>
      <ul className="flex flex-col gap-2 pt-2 @3xl:gap-0">
        {loans.map((loan) => {
          const loanUsd = toUsd(loan.principal, loan.loanToken.decimals, prices.get(loan.loanToken.address))
          const collateralUsd = toUsd(
            loan.collateralAmount,
            loan.collateralToken.decimals,
            prices.get(loan.collateralToken.address),
          )
          return (
            <li key={loan.id}>
              <Link
                to={`/loans/${loan.id}`}
                className={`grid grid-cols-2 gap-3 rounded-xl border border-line bg-card p-4 text-[13px] transition-colors hover:bg-field @3xl:rounded-lg @3xl:border-0 @3xl:bg-transparent @3xl:px-4 @3xl:py-3.5 ${grid}`}
              >
                <span className="col-span-2 flex items-center justify-between @3xl:col-span-1">
                  <TokenPair loan={loan.loanToken} collateral={loan.collateralToken} />
                  <span className="text-xs text-subtle @3xl:hidden">#{loan.id}</span>
                </span>
                <Cell label={t.common.amount} sub={fmt.usd(loanUsd)}>
                  {fmt.amount(loan.principal, loan.loanToken.decimals)} {loan.loanToken.symbol}
                </Cell>
                <Cell label={t.common.collateral} sub={fmt.usd(collateralUsd)}>
                  {fmt.amount(loan.collateralAmount, loan.collateralToken.decimals)} {loan.collateralToken.symbol}
                </Cell>
                <Cell label="LTV">{fmt.percent(loanToValue(loanUsd, collateralUsd))}</Cell>
                <Cell label={t.common.rate}>{fmt.rate(loan.rateBps)}</Cell>
                <Cell label={t.common.term}>{fmt.days(loan.duration)}</Cell>
                <Cell label={lastColumn.title}>{lastColumn.render(loan)}</Cell>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Cell({ label, sub, children }: { label: string; sub?: string; children: ReactNode }) {
  return (
    <span className="flex flex-col gap-0.5">
      <span className="text-xs text-subtle @3xl:hidden">{label}</span>
      <span>{children}</span>
      {sub && <span className="text-xs text-subtle">{sub}</span>}
    </span>
  )
}
