import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { Address } from 'viem'
import { api } from './client'
import type { Loan, LoanDetails, LoanRequest, LoanRequestInput, LoanStatus, Page, SortOrder, Token } from './types'

const LIVE_REFRESH_MS = 5000

export const useTokens = () =>
  useQuery({ queryKey: ['tokens'], queryFn: () => api<Token[]>('/tokens'), staleTime: 60_000 })

export const useTokenPrices = () => {
  const { data: tokens = [] } = useTokens()
  return new Map(tokens.map((token) => [token.address, token.priceUsd]))
}

export type LoansParams = {
  status?: LoanStatus
  loanToken?: Address
  collateralToken?: Address
  address?: Address
  sort?: 'createdAt' | 'principal' | 'rateBps' | 'duration' | 'deadline'
  order?: SortOrder
  page?: number
  limit?: number
}

export const useLoans = (params: LoansParams, enabled = true) =>
  useQuery({
    queryKey: ['loans', 'list', params],
    queryFn: () => api<Page<Loan>>('/loans', { query: params }),
    placeholderData: keepPreviousData,
    refetchInterval: LIVE_REFRESH_MS,
    enabled,
  })

export const useLoan = (id: number) =>
  useQuery({
    queryKey: ['loans', 'one', id],
    queryFn: () => api<LoanDetails>(`/loans/${id}`),
    refetchInterval: LIVE_REFRESH_MS,
    retry: false,
  })

export type RequestsParams = {
  loanToken?: Address
  collateralToken?: Address
  authorId?: string
  search?: string
  sort?: 'createdAt' | 'principal' | 'maxRateBps' | 'durationDays'
  order?: SortOrder
  page?: number
  limit?: number
}

export const useRequests = (params: RequestsParams) =>
  useQuery({
    queryKey: ['requests', 'list', params],
    queryFn: () => api<Page<LoanRequest>>('/requests', { query: params }),
    placeholderData: keepPreviousData,
  })

export const useRequest = (id: number | null) =>
  useQuery({
    queryKey: ['requests', 'one', id],
    queryFn: () => api<LoanRequest>(`/requests/${id}`),
    enabled: id !== null,
  })

export function useSaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: LoanRequestInput }) =>
      id === undefined
        ? api<LoanRequest>('/requests', { method: 'POST', body: input })
        : api<LoanRequest>(`/requests/${id}`, { method: 'PATCH', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['requests'] }),
  })
}

export function useDeleteRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api<void>(`/requests/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['requests'] }),
  })
}
