import type { Address } from 'viem'

const required = (name: string) => {
  const value = import.meta.env[name]
  if (!value) throw new Error(`${name} is not set, copy .env.example to .env`)
  return value as string
}

export const config = {
  apiUrl: required('VITE_API_URL'),
  chainId: Number(required('VITE_CHAIN_ID')),
  rpcUrl: required('VITE_RPC_URL'),
  contractAddress: required('VITE_CONTRACT_ADDRESS') as Address,
}
