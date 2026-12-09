import { useParams } from 'react-router'
import { useLoan, useTokenPrices } from '../api/queries'
import { chain } from '../chain/wagmi'
import { StatusBadge } from '../components/StatusBadge'
import { TokenPair } from '../components/TokenIcon'
import { Card, Empty, Row, Stat } from '../components/ui'
import { useI18n } from '../i18n/context'
import { loanToValue, shortAddress, toUsd } from '../lib/format'
import { LoanActions } from './LoanActions'

const explorer = chain.blockExplorers?.default.url

export function LoanPage() {
  const id = Number(useParams().id)
  const { data: loan, error } = useLoan(id)
  const prices = useTokenPrices()
  const { t, fmt } = useI18n()

  if (!loan) {
    return <Empty>{error ? t.loan.notFound : t.common.loading}</Empty>
  }

  const { loanToken, collateralToken } = loan
  const loanUsd = toUsd(loan.principal, loanToken.decimals, prices.get(loanToken.address))
  const collateralUsd = toUsd(loan.collateralAmount, collateralToken.decimals, prices.get(collateralToken.address))
  const interest = BigInt(loan.repaymentAmount) - BigInt(loan.principal)

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center gap-3">
        <span className="text-2xl font-light md:text-3xl">
          <TokenPair loan={loanToken} collateral={collateralToken} size={28} />
        </span>
        <StatusBadge status={loan.status} />
        <span className="text-[13px] text-subtle">{t.common.loanNumber(loan.id)}</span>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-4">
          <Card>
            <div className="grid grid-cols-2 gap-6 xl:grid-cols-4">
              <Stat
                label={t.common.amount}
                value={`${fmt.amount(loan.principal, loanToken.decimals)} ${loanToken.symbol}`}
                sub={fmt.usd(loanUsd)}
              />
              <Stat
                label={t.common.collateral}
                value={`${fmt.amount(loan.collateralAmount, collateralToken.decimals)} ${collateralToken.symbol}`}
                sub={fmt.usd(collateralUsd)}
              />
              <Stat label={t.loan.rateApr} value={fmt.rate(loan.rateBps)} />
              <Stat label={t.common.term} value={fmt.days(loan.duration)} />
            </div>
          </Card>

          <Card>
            <h2 className="mb-2 text-[15px]">{t.loan.terms}</h2>
            <Row label={t.loan.repayment}>
              {fmt.amount(loan.repaymentAmount, loanToken.decimals)} {loanToken.symbol}
            </Row>
            <Row label={t.loan.interest}>
              {fmt.amount(interest, loanToken.decimals)} {loanToken.symbol}
            </Row>
            <Row label={t.loan.ltv}>{fmt.percent(loanToValue(loanUsd, collateralUsd))}</Row>
            <Row label={t.common.lender}>
              <span className="font-mono">{shortAddress(loan.lender)}</span>
            </Row>
            <Row label={t.common.borrower}>
              {loan.borrower ? (
                <span className="font-mono">{shortAddress(loan.borrower)}</span>
              ) : (
                t.loan.anyoneCanAccept
              )}
            </Row>
            {loan.deadline && <Row label={t.loan.deadline}>{fmt.date(Number(loan.deadline))}</Row>}
          </Card>

          <Card>
            <h2 className="mb-3 text-[15px]">{t.loan.history}</h2>
            <ol className="flex flex-col">
              {loan.events.map((event) => (
                <li
                  key={event.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 text-[13px] first:border-0"
                >
                  <span>{t.loan.events[event.type]}</span>
                  <span className="flex gap-3 text-subtle">
                    {fmt.date(event.timestamp)}
                    {explorer ? (
                      <a
                        href={`${explorer}/tx/${event.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-ring hover:underline"
                      >
                        {shortAddress(event.txHash)}
                      </a>
                    ) : (
                      <span className="font-mono">{shortAddress(event.txHash)}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <LoanActions loan={loan} />
      </div>
    </>
  )
}
