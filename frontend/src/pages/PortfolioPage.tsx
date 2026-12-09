import { useState } from 'react'
import { type Address, parseUnits } from 'viem'
import { useConnection } from 'wagmi'
import { type LoansParams, useLoans, useTokens } from '../api/queries'
import type { Loan, LoanStatus, Token } from '../api/types'
import { testTokenAbi } from '../chain/abi'
import { useTokenBalance, useTransaction } from '../chain/hooks'
import { LoanTable } from '../components/LoanTable'
import { StatusBadge } from '../components/StatusBadge'
import { useToast } from '../components/toast'
import { TokenIcon } from '../components/TokenIcon'
import { Button, Card, Empty, ErrorText, PageHeader, Pagination, Segmented, Stat } from '../components/ui'
import { WalletButton } from '../components/WalletButton'
import { useI18n } from '../i18n/context'
import { sameAddress } from '../lib/format'

const FAUCET_USD = 10_000

const statuses: LoanStatus[] = ['OPEN', 'ACTIVE', 'REPAID', 'DEFAULTED']

export function PortfolioPage() {
  const { address } = useConnection()
  const { t } = useI18n()

  return (
    <>
      <PageHeader title={t.portfolio.title} subtitle={t.portfolio.subtitle} />
      {address ? (
        <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
          <MyLoans address={address} />
          <Faucet address={address} />
        </div>
      ) : (
        <Card className="flex flex-col items-center gap-4 py-12 text-center">
          <p className="text-muted">{t.portfolio.connect}</p>
          <WalletButton />
        </Card>
      )}
    </>
  )
}

function MyLoans({ address }: { address: Address }) {
  const { t } = useI18n()
  const [status, setStatus] = useState<LoanStatus | 'ALL'>('ALL')
  const [params, setParams] = useState<LoansParams>({ sort: 'createdAt', order: 'desc', page: 1, limit: 10 })
  const { data: loans } = useLoans({ ...params, address, status: status === 'ALL' ? undefined : status })
  const activeLoans = useLoans({ address, status: 'ACTIVE', limit: 100 }).data?.items ?? []
  const lent = activeLoans.filter((loan) => sameAddress(loan.lender, address)).length

  const roleColumn = {
    title: t.portfolio.roleStatus,
    render: (loan: Loan) => (
      <span className="flex items-center gap-2">
        <span className="text-muted">{sameAddress(loan.lender, address) ? t.common.lender : t.common.borrower}</span>
        <StatusBadge status={loan.status} />
      </span>
    ),
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-6">
        <Stat label={t.portfolio.activeAsLender} value={lent} />
        <Stat label={t.portfolio.activeAsBorrower} value={activeLoans.length - lent} />
      </div>
      <Card className="p-3 md:p-4">
        <div className="mb-3">
          <Segmented
            options={[
              { value: 'ALL' as const, label: t.portfolio.all },
              ...statuses.map((value) => ({ value, label: t.statuses[value] })),
            ]}
            value={status}
            onChange={(value) => {
              setStatus(value)
              setParams({ ...params, page: 1 })
            }}
          />
        </div>
        <LoanTable
          loans={loans?.items ?? []}
          sort={params.sort ?? 'createdAt'}
          order={params.order ?? 'desc'}
          onSort={(sort, order) => setParams({ ...params, sort, order, page: 1 })}
          lastColumn={roleColumn}
          empty={loans ? t.portfolio.empty : t.common.loading}
        />
        {loans && <Pagination {...loans} onChange={(page) => setParams({ ...params, page })} />}
      </Card>
    </div>
  )
}

function Faucet({ address }: { address: Address }) {
  const { data: tokens = [] } = useTokens()
  const { t, fmt } = useI18n()

  return (
    <Card>
      <h2 className="mb-1 text-[15px]">{t.portfolio.faucet}</h2>
      <p className="mb-4 text-[13px] text-muted">{t.portfolio.faucetInfo(fmt.usd(FAUCET_USD))}</p>
      {tokens.length ? (
        <div className="flex flex-col gap-2">
          {tokens.map((token) => (
            <FaucetRow key={token.address} token={token} address={address} />
          ))}
        </div>
      ) : (
        <Empty>{t.common.loading}</Empty>
      )}
    </Card>
  )
}

function FaucetRow({ token, address }: { token: Token; address: Address }) {
  const { data: balance } = useTokenBalance(token.address)
  const tx = useTransaction()
  const toast = useToast()
  const { t, fmt, errorText } = useI18n()
  const units = token.priceUsd ? Number((FAUCET_USD / token.priceUsd).toPrecision(2)) : 1000

  const mint = () =>
    tx.mutate(
      {
        send: (writeContract) =>
          writeContract({
            address: token.address,
            abi: testTokenAbi,
            functionName: 'mint',
            args: [address, parseUnits(String(units), token.decimals)],
          }),
      },
      { onSuccess: () => toast({ title: t.portfolio.received(fmt.number(units, 6), token.symbol), tone: 'success' }) },
    )

  return (
    <div className="rounded-lg bg-field px-3 py-2.5">
      <div className="flex items-center gap-3">
        <TokenIcon symbol={token.symbol} size={24} />
        <span className="flex flex-col text-[13px]">
          {token.symbol}
          <span className="text-xs text-subtle">
            {balance === undefined ? '—' : fmt.amount(balance, token.decimals)}
          </span>
        </span>
        <Button variant="secondary" size="sm" className="ml-auto" disabled={tx.isPending} onClick={mint}>
          {tx.isPending ? t.portfolio.minting : t.portfolio.get(fmt.number(units, 6))}
        </Button>
      </div>
      {tx.error && (
        <div className="mt-2">
          <ErrorText>{errorText(tx.error)}</ErrorText>
        </div>
      )}
    </div>
  )
}
