import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useConnection } from 'wagmi'
import type { Loan, TokenRef } from '../api/types'
import { p2pLendingAbi } from '../chain/abi'
import { useChainNow, useTokenBalance, useTransaction } from '../chain/hooks'
import { useToast } from '../components/toast'
import { Button, Card, ErrorText, Row } from '../components/ui'
import { WalletButton } from '../components/WalletButton'
import { config } from '../config'
import { useI18n } from '../i18n/context'
import { sameAddress, shortAddress } from '../lib/format'

const lending = { address: config.contractAddress, abi: p2pLendingAbi } as const

type LendingAction = 'acceptLoan' | 'repay' | 'claimCollateralOnDefault' | 'cancelLoanOffer'

const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px] text-muted">{children}</p>

const useTokenAmount = () => {
  const { fmt } = useI18n()
  return (value: string | bigint, token: TokenRef) => `${fmt.amount(value, token.decimals)} ${token.symbol}`
}

export function LoanActions({ loan }: { loan: Loan }) {
  const { t, fmt, errorText } = useI18n()
  const amount = useTokenAmount()
  const { address } = useConnection()
  const now = useChainNow()
  const tx = useTransaction()
  const toast = useToast()
  const isLender = sameAddress(address, loan.lender)
  const isBorrower = sameAddress(address, loan.borrower)
  const deadline = Number(loan.deadline ?? 0)
  const expired = loan.deadline !== null && now >= deadline
  const error = tx.error && errorText(tx.error)

  const run = (functionName: LendingAction, approve?: { token: TokenRef; amount: string }) =>
    tx.mutate(
      {
        approve: approve && { token: approve.token.address, amount: BigInt(approve.amount) },
        send: (writeContract) => writeContract({ ...lending, functionName, args: [BigInt(loan.id)] }),
      },
      { onSuccess: () => toast({ title: t.actions.done[functionName], tone: 'success' }) },
    )

  const actionButton = (label: string, functionName: LendingAction, variant: 'primary' | 'danger' = 'primary') => (
    <Button variant={variant} size="lg" className="w-full" disabled={tx.isPending} onClick={() => run(functionName)}>
      {tx.isPending ? t.common.confirmInWallet : label}
    </Button>
  )

  if (loan.status === 'CANCELLED') {
    return (
      <Panel title={t.actions.cancelledTitle}>
        <Note>{t.actions.cancelledNote}</Note>
      </Panel>
    )
  }
  if (loan.status === 'REPAID') {
    return (
      <Panel title={t.actions.repaidTitle}>
        <Note>{t.actions.repaidNote}</Note>
      </Panel>
    )
  }
  if (loan.status === 'DEFAULTED') {
    return (
      <Panel title={t.actions.defaultedTitle}>
        <Note>{t.actions.defaultedNote}</Note>
      </Panel>
    )
  }
  if (!address) {
    return (
      <Panel title={t.actions.title} action={<WalletButton />}>
        <Note>{t.actions.connectNote}</Note>
      </Panel>
    )
  }

  if (loan.status === 'OPEN') {
    if (isLender) {
      return (
        <Panel
          title={t.actions.yourOffer}
          error={error}
          action={actionButton(t.actions.cancelOffer, 'cancelLoanOffer', 'danger')}
        >
          <Note>{t.actions.yourOfferNote}</Note>
        </Panel>
      )
    }
    if (loan.borrower && !isBorrower) {
      return (
        <Panel title={t.actions.reserved}>
          <Note>{t.actions.reservedNote(shortAddress(loan.borrower))}</Note>
        </Panel>
      )
    }
    return (
      <SpendPanel
        title={t.actions.accept}
        token={loan.collateralToken}
        need={loan.collateralAmount}
        busy={tx.isPending}
        error={error}
        onConfirm={() => run('acceptLoan', { token: loan.collateralToken, amount: loan.collateralAmount })}
      >
        <Row label={t.actions.youDeposit}>{amount(loan.collateralAmount, loan.collateralToken)}</Row>
        <Row label={t.actions.youReceive}>{amount(loan.principal, loan.loanToken)}</Row>
        <Row label={t.actions.youRepay}>{amount(loan.repaymentAmount, loan.loanToken)}</Row>
      </SpendPanel>
    )
  }

  const timeLeft = (
    <Row label={expired ? t.loan.deadline : t.actions.timeLeft}>
      <span className={expired ? 'text-danger' : ''}>{expired ? t.actions.passed : fmt.countdown(deadline - now)}</span>
    </Row>
  )

  if (isBorrower && !expired) {
    return (
      <SpendPanel
        title={t.actions.repay}
        token={loan.loanToken}
        need={loan.repaymentAmount}
        busy={tx.isPending}
        error={error}
        onConfirm={() => run('repay', { token: loan.loanToken, amount: loan.repaymentAmount })}
      >
        {timeLeft}
        <Row label={t.actions.youPay}>{amount(loan.repaymentAmount, loan.loanToken)}</Row>
        <Row label={t.actions.youGetBack}>{amount(loan.collateralAmount, loan.collateralToken)}</Row>
      </SpendPanel>
    )
  }

  if (isLender && expired) {
    return (
      <Panel title={t.actions.claim} error={error} action={actionButton(t.actions.claim, 'claimCollateralOnDefault')}>
        {timeLeft}
        <Row label={t.actions.youReceive}>{amount(loan.collateralAmount, loan.collateralToken)}</Row>
      </Panel>
    )
  }

  return (
    <Panel title={t.actions.activeTitle}>
      {timeLeft}
      <Note>{isLender ? t.actions.lenderWaiting : isBorrower ? t.actions.borrowerLate : t.actions.othersLoan}</Note>
    </Panel>
  )
}

interface PanelProps {
  title: string
  children: ReactNode
  action?: ReactNode
  error?: string | null
}

function Panel({ title, children, action, error }: PanelProps) {
  return (
    <Card className="lg:sticky lg:top-24">
      <h2 className="mb-3 text-[15px]">{title}</h2>
      <div className="mb-4">{children}</div>
      {action}
      {error && (
        <div className="mt-3">
          <ErrorText>{error}</ErrorText>
        </div>
      )}
    </Card>
  )
}

interface SpendPanelProps {
  title: string
  token: TokenRef
  need: string
  busy: boolean
  error: string | null
  onConfirm: () => void
  children: ReactNode
}

function SpendPanel({ title, token, need, busy, error, onConfirm, children }: SpendPanelProps) {
  const { t } = useI18n()
  const amount = useTokenAmount()
  const { data: balance } = useTokenBalance(token.address)
  const enough = balance !== undefined && balance >= BigInt(need)

  return (
    <Panel
      title={title}
      error={error}
      action={
        <Button size="lg" className="w-full" disabled={busy || !enough} onClick={onConfirm}>
          {busy ? t.common.confirmInWallet : enough ? title : t.actions.notEnough(token.symbol)}
        </Button>
      }
    >
      {children}
      <Row label={t.actions.yourBalance}>
        <span className={enough ? '' : 'text-danger'}>{balance === undefined ? '—' : amount(balance, token)}</span>
      </Row>
      <p className="mt-3 text-xs text-subtle">
        {enough || balance === undefined ? (
          t.actions.twoConfirmations(token.symbol)
        ) : (
          <>
            {t.actions.getTestTokens(token.symbol)}{' '}
            <Link to="/portfolio" className="text-ring hover:underline">
              {t.actions.faucetLink}
            </Link>
            .
          </>
        )}
      </p>
    </Panel>
  )
}
