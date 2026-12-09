import type { TokenRef } from '../api/types'

const GOLDEN_ANGLE = 137.508

const hueOf = (symbol: string) =>
  Math.round(([...symbol].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0) * GOLDEN_ANGLE) % 360)

const letterOf = (symbol: string) =>
  symbol
    .replace(/^t/, '')
    .replace(/^W(?=[A-Z]{3})/, '')
    .charAt(0) || '?'

export function TokenIcon({ symbol, size = 20 }: { symbol: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-black/75"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        backgroundColor: `hsl(${hueOf(symbol)} 65% 68%)`,
      }}
    >
      {letterOf(symbol)}
    </span>
  )
}

export function TokenPair({ loan, collateral, size }: { loan: TokenRef; collateral: TokenRef; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex -space-x-1.5">
        <TokenIcon symbol={loan.symbol} size={size} />
        <span className="rounded-full ring-2 ring-bg">
          <TokenIcon symbol={collateral.symbol} size={size} />
        </span>
      </span>
      <span>
        {loan.symbol} <span className="text-subtle">/</span> {collateral.symbol}
      </span>
    </span>
  )
}
