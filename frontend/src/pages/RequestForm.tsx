import { type FormEvent, useState } from 'react'
import { formatUnits } from 'viem'
import { useSaveRequest, useTokens } from '../api/queries'
import type { LoanRequest } from '../api/types'
import { AmountInput } from '../components/AmountInput'
import { Button, ErrorText, Field, Input, Textarea } from '../components/ui'
import { useI18n } from '../i18n/context'
import { parseAmount } from '../lib/format'

interface RequestFormProps {
  request?: LoanRequest
  onDone: () => void
}

export function RequestForm({ request, onDone }: RequestFormProps) {
  const { data: tokens = [] } = useTokens()
  const save = useSaveRequest()
  const { t, errorText } = useI18n()
  const [form, setForm] = useState({
    loanToken: request?.loanToken.address ?? tokens[0]?.address,
    principal: request ? formatUnits(BigInt(request.principal), request.loanToken.decimals) : '',
    collateralToken: request?.collateralToken.address ?? tokens[1]?.address,
    collateralAmount: request ? formatUnits(BigInt(request.collateralAmount), request.collateralToken.decimals) : '',
    rate: request ? String(request.maxRateBps / 100) : '12',
    days: request ? String(request.durationDays) : '30',
    comment: request?.comment ?? '',
  })
  const [problem, setProblem] = useState<'bothAmounts' | 'sameToken' | null>(null)
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })

  const loanToken = tokens.find((token) => token.address === form.loanToken)
  const collateralToken = tokens.find((token) => token.address === form.collateralToken)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const principal = loanToken && parseAmount(form.principal, loanToken.decimals)
    const collateralAmount = collateralToken && parseAmount(form.collateralAmount, collateralToken.decimals)
    if (!loanToken || !collateralToken || !principal || !collateralAmount) return setProblem('bothAmounts')
    if (loanToken.address === collateralToken.address) return setProblem('sameToken')
    setProblem(null)
    save.mutate(
      {
        id: request?.id,
        input: {
          loanToken: loanToken.address,
          principal: principal.toString(),
          collateralToken: collateralToken.address,
          collateralAmount: collateralAmount.toString(),
          maxRateBps: Math.round(Number(form.rate) * 100),
          durationDays: Number(form.days),
          comment: form.comment,
        },
      },
      { onSuccess: onDone },
    )
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <AmountInput
        label={t.requests.form.borrow}
        tokens={tokens}
        token={loanToken}
        onToken={(address) => set({ loanToken: address })}
        value={form.principal}
        onValue={(principal) => set({ principal })}
      />
      <AmountInput
        label={t.requests.form.collateral}
        tokens={tokens}
        token={collateralToken}
        onToken={(address) => set({ collateralToken: address })}
        value={form.collateralAmount}
        onValue={(collateralAmount) => set({ collateralAmount })}
        showBalance
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.requests.form.maxRate}>
          <Input
            type="number"
            min="0"
            max="655.35"
            step="0.01"
            required
            value={form.rate}
            onChange={(event) => set({ rate: event.target.value })}
          />
        </Field>
        <Field label={t.requests.form.term}>
          <Input
            type="number"
            min="1"
            max="3650"
            step="1"
            required
            value={form.days}
            onChange={(event) => set({ days: event.target.value })}
          />
        </Field>
      </div>
      <Field label={t.requests.form.comment} hint={`${form.comment.length}/500`}>
        <Textarea
          maxLength={500}
          placeholder={t.requests.form.commentPlaceholder}
          value={form.comment}
          onChange={(event) => set({ comment: event.target.value })}
        />
      </Field>
      <ErrorText>{problem ? t.requests.form[problem] : save.error && errorText(save.error)}</ErrorText>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={save.isPending}>
          {request ? t.requests.form.save : t.requests.form.publish}
        </Button>
      </div>
    </form>
  )
}
