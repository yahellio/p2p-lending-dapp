import { formatUnits, parseUnits } from 'viem'
import type { Dictionary } from '../i18n/en'

export const DAY = 86_400
const YEAR = 365n * BigInt(DAY)
const BPS = 10_000n

export const toNumber = (value: string | bigint, decimals: number) => Number(formatUnits(BigInt(value), decimals))

export const parseAmount = (input: string, decimals: number) => {
  try {
    const value = parseUnits(input.trim(), decimals)
    return value > 0n ? value : null
  } catch {
    return null
  }
}

export const toUsd = (value: string | bigint, decimals: number, price: number | null | undefined) =>
  price == null ? null : toNumber(value, decimals) * price

export const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

export const sameAddress = (a?: string | null, b?: string | null) =>
  Boolean(a && b && a.toLowerCase() === b.toLowerCase())

export const calculateRepayment = (principal: bigint, rateBps: number, durationSeconds: bigint) =>
  principal + (principal * BigInt(rateBps) * durationSeconds) / (BPS * YEAR)

export const loanToValue = (loanUsd: number | null, collateralUsd: number | null) =>
  loanUsd == null || !collateralUsd ? null : loanUsd / collateralUsd

export function createFormatters({ locale, common }: Dictionary) {
  const number = (value: number, maximumFractionDigits: number) =>
    value.toLocaleString(locale, { maximumFractionDigits })

  const percent = (value: number | null) =>
    value == null
      ? '—'
      : value.toLocaleString(locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return {
    number,
    percent,
    amount: (value: string | bigint, decimals: number) => {
      const amount = toNumber(value, decimals)
      return number(amount, amount !== 0 && amount < 1 ? 6 : 4)
    },
    usd: (value: number | null) =>
      value == null
        ? '—'
        : value.toLocaleString(locale, {
            style: 'currency',
            currency: 'USD',
            notation: value >= 1_000_000 ? 'compact' : 'standard',
            maximumFractionDigits: 2,
          }),
    rate: (bps: number) => percent(bps / 10_000),
    days: (seconds: number | string) => common.days(Number((Number(seconds) / DAY).toFixed(1))),
    countdown: (seconds: number) => {
      const { day, hour, minute } = common.countdown
      const days = Math.floor(seconds / DAY)
      const hours = Math.floor((seconds % DAY) / 3600)
      const minutes = Math.max(Math.floor((seconds % 3600) / 60), 1)
      if (days > 0) return `${days}${day} ${hours}${hour}`
      if (hours > 0) return `${hours}${hour} ${minutes}${minute}`
      return `${minutes}${minute}`
    },
    date: (value: string | number) =>
      new Date(typeof value === 'number' ? value * 1000 : value).toLocaleString(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
  }
}

export type Formatters = ReturnType<typeof createFormatters>
