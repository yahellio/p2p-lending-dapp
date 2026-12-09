import { type Address, formatUnits } from 'viem'
import type { Token } from '../api/types'
import { useTokenBalance } from '../chain/hooks'
import { useI18n } from '../i18n/context'
import { parseAmount, toUsd } from '../lib/format'
import { TokenIcon } from './TokenIcon'

interface AmountInputProps {
  label: string
  tokens: Token[]
  token: Token | undefined
  onToken: (address: Address) => void
  value: string
  onValue: (value: string) => void
  showBalance?: boolean
}

export function AmountInput({ label, tokens, token, onToken, value, onValue, showBalance }: AmountInputProps) {
  const { t, fmt } = useI18n()
  const { data: balance } = useTokenBalance(showBalance ? token?.address : undefined)
  const parsed = token ? parseAmount(value, token.decimals) : null
  const usd = token && parsed ? toUsd(parsed, token.decimals, token.priceUsd) : null

  return (
    <div className="rounded-xl bg-field p-4 transition-colors focus-within:bg-hover">
      <span className="text-[13px] text-muted">{label}</span>
      <div className="mt-2 flex items-center gap-3">
        <input
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(event) => onValue(event.target.value.replace(',', '.'))}
          className="w-full min-w-0 bg-transparent text-2xl font-light outline-none placeholder:text-subtle"
        />
        <label className="flex shrink-0 items-center gap-2 rounded-full bg-hover py-1.5 pr-2 pl-2">
          {token && <TokenIcon symbol={token.symbol} />}
          <select
            value={token?.address ?? ''}
            onChange={(event) => onToken(event.target.value as Address)}
            className="cursor-pointer bg-transparent text-[13px] outline-none"
          >
            {tokens.map((option) => (
              <option key={option.address} value={option.address} className="bg-raised">
                {option.symbol}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-subtle">
        <span>{fmt.usd(usd)}</span>
        {showBalance && token && balance !== undefined && (
          <span className="flex items-center gap-2">
            {t.common.balance} {fmt.amount(balance, token.decimals)}
            <button
              type="button"
              className="rounded bg-hover px-1.5 py-0.5 text-[11px] text-fg hover:bg-active"
              onClick={() => onValue(formatUnits(balance, token.decimals))}
            >
              {t.common.max}
            </button>
          </span>
        )}
      </div>
    </div>
  )
}
