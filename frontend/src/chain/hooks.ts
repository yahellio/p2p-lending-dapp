import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { type Address, erc20Abi, type Hash } from 'viem'
import {
  type UseWriteContractReturnType,
  useBlock,
  useConfig,
  useConnection,
  useReadContract,
  useWriteContract,
} from 'wagmi'
import { readContract, waitForTransactionReceipt } from 'wagmi/actions'
import { config } from '../config'
import type { wagmiConfig } from './wagmi'

export function useChainNow() {
  const [clock, setClock] = useState(() => Math.floor(Date.now() / 1000))
  const { data: block } = useBlock({ watch: true })

  useEffect(() => {
    const timer = setInterval(() => setClock(Math.floor(Date.now() / 1000)), 1000)
    return () => clearInterval(timer)
  }, [])

  return Math.max(clock, Number(block?.timestamp ?? 0))
}

export function useTokenBalance(token: Address | undefined) {
  const { address } = useConnection()
  return useReadContract({
    address: token,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: address && [address],
    query: { enabled: Boolean(token && address) },
  })
}

interface Approval {
  token: Address
  amount: bigint
}

type WriteContract = UseWriteContractReturnType<typeof wagmiConfig>['writeContractAsync']

interface TransactionRequest {
  approve?: Approval
  send: (writeContract: WriteContract) => Promise<Hash>
}

export function useTransaction() {
  const wagmiConfig = useConfig()
  const queryClient = useQueryClient()
  const { address } = useConnection()
  const { writeContractAsync } = useWriteContract()

  const confirm = async (hash: Hash) => {
    const receipt = await waitForTransactionReceipt(wagmiConfig, { hash })
    if (receipt.status === 'reverted') throw new Error('Transaction reverted')
    return receipt
  }

  return useMutation({
    mutationFn: async ({ approve, send }: TransactionRequest) => {
      if (!address) throw new Error('Connect a wallet first')
      if (approve) {
        const allowance = await readContract(wagmiConfig, {
          address: approve.token,
          abi: erc20Abi,
          functionName: 'allowance',
          args: [address, config.contractAddress],
        })
        if (allowance < approve.amount) {
          await confirm(
            await writeContractAsync({
              address: approve.token,
              abi: erc20Abi,
              functionName: 'approve',
              args: [config.contractAddress, approve.amount],
            }),
          )
        }
      }
      return confirm(await send(writeContractAsync))
    },
    onSettled: () => queryClient.invalidateQueries(),
  })
}
