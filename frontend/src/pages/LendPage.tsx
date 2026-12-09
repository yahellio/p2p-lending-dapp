import { type FormEvent, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { type Address, formatUnits, isAddress, parseEventLogs, zeroAddress } from 'viem'
import { useConnection } from 'wagmi'
import { useRequest, useTokens } from '../api/queries'
import type { LoanRequest, Token } from '../api/types'
import { p2pLendingAbi } from '../chain/abi'
import { useTokenBalance, useTransaction } from '../chain/hooks'
import { AmountInput } from '../components/AmountInput'
import { useToast } from '../components/toast'
import { Button, Card, Empty, ErrorText, Field, Input, PageHeader, Row } from '../components/ui'
import { WalletButton } from '../components/WalletButton'
import { config } from '../config'
import { useI18n } from '../i18n/context'
import { calculateRepayment, DAY, loanToValue, parseAmount, sameAddress, shortAddress, toUsd } from '../lib/format'

interface OfferForm {
  loanToken: Address
  principal: string
  collateralToken: Address
  collateralAmount: string
  rate: string
  days: string
  borrower: string
}

const fromRequest = (request: LoanRequest): OfferForm => ({
  loanToken: request.loanToken.address,
  principal: formatUnits(BigInt(request.principal), request.loanToken.decimals),
  collateralToken: request.collateralToken.address,
  collateralAmount: formatUnits(BigInt(request.collateralAmount), request.collateralToken.decimals),
  rate: String(request.maxRateBps / 100),
  days: String(request.durationDays),
  borrower: request.author.walletAddress ?? '',
})

const emptyForm = (tokens: Token[]): OfferForm => ({
  loanToken: tokens[0].address,
  principal: '',
  collateralToken: (tokens[1] ?? tokens[0]).address,
  collateralAmount: '',
  rate: '10',
  days: '30',
  borrower: '',
})

export function LendPage() {
  const [params] = useSearchParams()
  const requestId = params.get('request')
  const { t } = useI18n()
  const { data: tokens } = useTokens()
  const { data: request, error } = useRequest(requestId ? Number(requestId) : null)

  if (error) return <Empty>{t.lend.requestNotFound}</Empty>
  if (!tokens?.length || (requestId && !request)) return <Empty>{t.common.loading}</Empty>

  return (
    <>
      <PageHeader
        title={t.lend.title}
        subtitle={request ? t.lend.answering(request.author.displayName) : t.lend.subtitle}
      />
      <OfferEditor tokens={tokens} initial={request ? fromRequest(request) : emptyForm(tokens)} />
    </>
  )
}

function OfferEditor({ tokens, initial }: { tokens: Token[]; initial: OfferForm }) {
  const [form, setForm] = useState(initial)
  const { t, fmt, errorText } = useI18n()
  const problems = t.lend.problems
  const { address } = useConnection()
  const navigate = useNavigate()
  const toast = useToast()
  const tx = useTransaction()

  const loanToken = tokens.find((token) => token.address === form.loanToken)
  const collateralToken = tokens.find((token) => token.address === form.collateralToken)
  const { data: balance } = useTokenBalance(loanToken?.address)
  const set = (patch: Partial<OfferForm>) => setForm({ ...form, ...patch })

  const principal = loanToken ? parseAmount(form.principal, loanToken.decimals) : null
  const collateral = collateralToken ? parseAmount(form.collateralAmount, collateralToken.decimals) : null
  const rateBps = Math.round(Number(form.rate) * 100)
  const days = Number(form.days)
  const borrower = form.borrower.trim()

  const problem = !principal
    ? problems.amount
    : !collateral
      ? problems.collateral
      : form.loanToken === form.collateralToken
        ? problems.sameToken
        : !(form.rate !== '' && rateBps >= 0 && rateBps <= 65_535)
          ? problems.rate
          : !(Number.isInteger(days) && days >= 1 && days <= 3650)
            ? problems.term
            : borrower && !isAddress(borrower)
              ? problems.borrower
              : sameAddress(borrower, address)
                ? problems.self
                : balance !== undefined && principal > balance
                  ? problems.balance(loanToken?.symbol ?? '')
                  : null

  const duration = BigInt(Number.isInteger(days) ? days * DAY : 0)
  const repayment = principal ? calculateRepayment(principal, rateBps, duration) : null
  const loanUsd = principal && loanToken ? toUsd(principal, loanToken.decimals, loanToken.priceUsd) : null
  const collateralUsd =
    collateral && collateralToken ? toUsd(collateral, collateralToken.decimals, collateralToken.priceUsd) : null
  const ltv = loanToValue(loanUsd, collateralUsd)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (problem || !principal || !collateral) return
    tx.mutate(
      {
        approve: { token: form.loanToken, amount: principal },
        send: (writeContract) =>
          writeContract({
            address: config.contractAddress,
            abi: p2pLendingAbi,
            functionName: 'createLoanOffer',
            args: [
              form.loanToken,
              principal,
              form.collateralToken,
              collateral,
              rateBps,
              duration,
              (borrower || zeroAddress) as Address,
            ],
          }),
      },
      {
        onSuccess: (receipt) => {
          const [created] = parseEventLogs({ abi: p2pLendingAbi, logs: receipt.logs, eventName: 'LoanOfferCreated' })
          toast({ title: t.lend.created, description: t.lend.createdInfo, tone: 'success' })
          navigate(`/loans/${created.args.loanId}`)
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-4 lg:grid-cols-[1fr_380px]">
      <Card className="flex flex-col gap-3">
        <AmountInput
          label={t.lend.youLend}
          tokens={tokens}
          token={loanToken}
          onToken={(loanTokenAddress) => set({ loanToken: loanTokenAddress })}
          value={form.principal}
          onValue={(principalValue) => set({ principal: principalValue })}
          showBalance
        />
        <AmountInput
          label={t.lend.collateral}
          tokens={tokens}
          token={collateralToken}
          onToken={(collateralTokenAddress) => set({ collateralToken: collateralTokenAddress })}
          value={form.collateralAmount}
          onValue={(collateralValue) => set({ collateralAmount: collateralValue })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t.lend.rate}>
            <Input
              type="number"
              min="0"
              max="655.35"
              step="0.01"
              value={form.rate}
              onChange={(event) => set({ rate: event.target.value })}
            />
          </Field>
          <Field label={t.lend.term}>
            <Input
              type="number"
              min="1"
              max="3650"
              step="1"
              value={form.days}
              onChange={(event) => set({ days: event.target.value })}
            />
          </Field>
        </div>
        <Field label={t.lend.borrowerAddress} hint={t.common.optional}>
          <Input
            placeholder={t.loan.anyoneCanAccept}
            className="font-mono text-[13px]"
            value={form.borrower}
            onChange={(event) => set({ borrower: event.target.value })}
          />
        </Field>
      </Card>

      <Card className="lg:sticky lg:top-24">
        <h2 className="mb-3 text-[15px]">{t.lend.summary}</h2>
        <Row label={t.lend.borrowerRepays}>
          {repayment && loanToken ? `${fmt.amount(repayment, loanToken.decimals)} ${loanToken.symbol}` : '—'}
        </Row>
        <Row label={t.lend.yourInterest}>
          {repayment && principal && loanToken
            ? `${fmt.amount(repayment - principal, loanToken.decimals)} ${loanToken.symbol}`
            : '—'}
        </Row>
        <Row label={t.loan.ltv}>
          <span className={ltv !== null && ltv > 0.8 ? 'text-warning' : ''}>{fmt.percent(ltv)}</span>
        </Row>
        <Row label={t.lend.whoCanAccept}>
          {borrower && isAddress(borrower) ? shortAddress(borrower) : t.common.anyone}
        </Row>
        <p className="mt-3 mb-4 text-xs text-subtle">{t.lend.disclaimer}</p>
        {address ? (
          <Button type="submit" size="lg" className="w-full" disabled={Boolean(problem) || tx.isPending}>
            {tx.isPending ? t.common.confirmInWallet : (problem ?? t.lend.create)}
          </Button>
        ) : (
          <WalletButton />
        )}
        {tx.error && (
          <div className="mt-3">
            <ErrorText>{errorText(tx.error)}</ErrorText>
          </div>
        )}
      </Card>
    </form>
  )
}
