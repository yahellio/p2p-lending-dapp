import { createConfig, http } from 'wagmi'
import { foundry, sepolia } from 'wagmi/chains'
import { injected } from 'wagmi/connectors'
import { config } from '../config'

export const chain = config.chainId === sepolia.id ? sepolia : foundry

export const wagmiConfig = createConfig({
  chains: [chain],
  connectors: [injected()],
  transports: {
    [foundry.id]: http(config.rpcUrl),
    [sepolia.id]: http(config.rpcUrl),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
