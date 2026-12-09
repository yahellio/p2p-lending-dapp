import type { Address } from 'viem'

export interface Page<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

export interface User {
  id: string
  email: string
  displayName: string
  walletAddress: Address | null
  createdAt: string
}

export interface Session {
  accessToken: string
  user: User
}

export interface Token {
  address: Address
  symbol: string
  name: string
  decimals: number
  priceUsd: number | null
}

export interface TokenRef {
  address: Address
  symbol: string
  decimals: number
}

export type LoanStatus = 'OPEN' | 'CANCELLED' | 'ACTIVE' | 'REPAID' | 'DEFAULTED'

export type LoanEventType = 'CREATED' | 'ACCEPTED' | 'REPAID' | 'COLLATERAL_CLAIMED' | 'CANCELLED'

export interface Loan {
  id: number
  lender: Address
  borrower: Address | null
  loanToken: TokenRef
  principal: string
  collateralToken: TokenRef
  collateralAmount: string
  rateBps: number
  duration: string
  repaymentAmount: string
  deadline: string | null
  status: LoanStatus
  createdAt: string
}

export interface LoanEvent {
  id: number
  type: LoanEventType
  txHash: string
  blockNumber: number
  timestamp: string
}

export interface LoanDetails extends Loan {
  events: LoanEvent[]
}

export interface LoanRequest {
  id: number
  author: { id: string; displayName: string; walletAddress: Address | null }
  loanToken: TokenRef
  principal: string
  collateralToken: TokenRef
  collateralAmount: string
  maxRateBps: number
  durationDays: number
  comment: string | null
  createdAt: string
}

export interface LoanRequestInput {
  loanToken: Address
  principal: string
  collateralToken: Address
  collateralAmount: string
  maxRateBps: number
  durationDays: number
  comment: string
}

export type NotificationType =
  'OFFER_RECEIVED' | 'OFFER_ACCEPTED' | 'LOAN_REPAID' | 'COLLATERAL_CLAIMED' | 'DEADLINE_SOON' | 'LOAN_OVERDUE'

export interface Notification {
  id: number
  type: NotificationType
  loanId: number
  read: boolean
  createdAt: string
}

export interface NotificationsPage extends Page<Notification> {
  unread: number
}

export type SortOrder = 'asc' | 'desc'
