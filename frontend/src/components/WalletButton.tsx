import { useConnect, useConnection, useDisconnect, useSwitchChain } from 'wagmi'
import { chain } from '../chain/wagmi'
import { useI18n } from '../i18n/context'
import { shortAddress } from '../lib/format'
import { Dropdown, MenuItem } from './Dropdown'
import { useToast } from './toast'
import { Button } from './ui'

export function WalletButton() {
  const { address, chainId, isConnected } = useConnection()
  const { connect, connectors, isPending } = useConnect()
  const { disconnect } = useDisconnect()
  const { switchChain } = useSwitchChain()
  const toast = useToast()
  const { t, errorText } = useI18n()

  if (!isConnected || !address) {
    return (
      <Button
        disabled={isPending}
        onClick={() =>
          connect(
            { connector: connectors[0] },
            {
              onError: (error) =>
                toast({ title: t.wallet.connectFailed, description: errorText(error), tone: 'error' }),
            },
          )
        }
      >
        {t.wallet.connect}
      </Button>
    )
  }

  if (chainId !== chain.id) {
    return (
      <Button variant="danger" onClick={() => switchChain({ chainId: chain.id })}>
        {t.wallet.switchTo(chain.name)}
      </Button>
    )
  }

  return (
    <Dropdown
      className="w-48"
      trigger={() => (
        <Button variant="secondary">
          <span className="size-2 rounded-full bg-success" />
          {shortAddress(address)}
        </Button>
      )}
    >
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              navigator.clipboard.writeText(address)
              close()
            }}
          >
            {t.wallet.copy}
          </MenuItem>
          <MenuItem onClick={() => disconnect()}>{t.wallet.disconnect}</MenuItem>
        </>
      )}
    </Dropdown>
  )
}
