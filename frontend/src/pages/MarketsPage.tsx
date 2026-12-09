import { useState } from 'react'
import type { Address } from 'viem'
import { type LoansParams, useLoans, useTokens } from '../api/queries'
import type { Loan, LoanStatus } from '../api/types'
import { LoanTable } from '../components/LoanTable'
import { StatusBadge } from '../components/StatusBadge'
import { TokenIcon } from '../components/TokenIcon'
import { ButtonLink, Card, PageHeader, Pagination, Segmented, Select, Stat } from '../components/ui'
import { useI18n } from '../i18n/context'
import { shortAddress } from '../lib/format'

const statuses: LoanStatus[] = ['OPEN', 'ACTIVE', 'REPAID', 'DEFAULTED', 'CANCELLED']

const PAGE_SIZE = 10

export function MarketsPage() {
  const { t, fmt } = useI18n()
  const { data: tokens = [] } = useTokens()
  const [params, setParams] = useState<LoansParams>({
    status: 'OPEN',
    sort: 'createdAt',
    order: 'desc',
    page: 1,
    limit: PAGE_SIZE,
  })
  const { data: loans } = useLoans(params)
  const openCount = useLoans({ status: 'OPEN', limit: 1 }).data?.total
  const activeCount = useLoans({ status: 'ACTIVE', limit: 1 }).data?.total
  const repaidCount = useLoans({ status: 'REPAID', limit: 1 }).data?.total

  const borrowerColumn = {
    title: t.common.borrower,
    render: (loan: Loan) =>
      loan.borrower ? (
        <span className="font-mono">{shortAddress(loan.borrower)}</span>
      ) : (
        <span className="text-muted">{t.common.anyone}</span>
      ),
  }
  const statusColumn = {
    title: t.markets.status,
    render: (loan: Loan) => <StatusBadge status={loan.status} />,
  }
  const statusOptions = statuses.map((status) => ({
    value: status,
    label: status === 'OPEN' ? t.markets.openOffers : t.statuses[status],
  }))

  const update = (patch: LoansParams) => setParams({ ...params, page: 1, ...patch })
  const tokenFilter = (key: 'loanToken' | 'collateralToken', label: string) => (
    <Select
      className="h-9 w-auto text-[13px]"
      value={params[key] ?? ''}
      onChange={(event) => update({ [key]: (event.target.value as Address) || undefined })}
    >
      <option value="">
        {label}: {t.markets.any}
      </option>
      {tokens.map((token) => (
        <option key={token.address} value={token.address}>
          {label}: {token.symbol}
        </option>
      ))}
    </Select>
  )

  return (
    <>
      <PageHeader
        title={t.markets.title}
        subtitle={t.markets.subtitle}
        action={<ButtonLink to="/lend">{t.markets.newOffer}</ButtonLink>}
      />

      <div className="mb-8 grid grid-cols-2 gap-6 md:grid-cols-4">
        <Stat label={t.markets.openOffers} value={openCount ?? '—'} />
        <Stat label={t.markets.activeLoans} value={activeCount ?? '—'} />
        <Stat label={t.markets.repaidLoans} value={repaidCount ?? '—'} />
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{t.markets.prices}</span>
          {tokens.map((token) => (
            <span key={token.address} className="flex items-center gap-2 text-[13px]">
              <TokenIcon symbol={token.symbol} size={16} />
              {token.symbol}
              <span className="ml-auto text-muted">{fmt.usd(token.priceUsd)}</span>
            </span>
          ))}
        </div>
      </div>

      <Card className="p-3 md:p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Segmented
            options={statusOptions}
            value={params.status ?? 'OPEN'}
            onChange={(status) => update({ status })}
          />
          <div className="ml-auto flex flex-wrap gap-2">
            {tokenFilter('loanToken', t.markets.loanFilter)}
            {tokenFilter('collateralToken', t.markets.collateralFilter)}
          </div>
        </div>
        <LoanTable
          loans={loans?.items ?? []}
          sort={params.sort ?? 'createdAt'}
          order={params.order ?? 'desc'}
          onSort={(sort, order) => update({ sort, order })}
          lastColumn={params.status === 'OPEN' ? borrowerColumn : statusColumn}
          empty={loans ? t.markets.empty : t.common.loading}
        />
        {loans && <Pagination {...loans} onChange={(page) => setParams({ ...params, page })} />}
      </Card>
    </>
  )
}
