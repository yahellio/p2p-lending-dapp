import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { useConnection, useSignMessage } from 'wagmi'
import { api } from '../api/client'
import type { User } from '../api/types'
import { useAuth } from '../auth/context'
import { useToast } from '../components/toast'
import { Button, Card, ErrorText, Field, Input, PageHeader, Row } from '../components/ui'
import { WalletButton } from '../components/WalletButton'
import { useI18n } from '../i18n/context'
import { sameAddress, shortAddress } from '../lib/format'

export function ProfilePage() {
  const { user } = useAuth()
  return user && <Profile user={user} />
}

function Profile({ user }: { user: User }) {
  const { updateUser } = useAuth()
  const { t, fmt, errorText } = useI18n()
  const toast = useToast()
  const { address } = useConnection()
  const { signMessageAsync } = useSignMessage()
  const [displayName, setDisplayName] = useState(user.displayName)

  const rename = useMutation({
    mutationFn: () => api<User>('/users/me', { method: 'PATCH', body: { displayName } }),
    onSuccess: (updated) => {
      updateUser(updated)
      toast({ title: t.profile.saved, tone: 'success' })
    },
  })

  const linkWallet = useMutation({
    mutationFn: async () => {
      const { message } = await api<{ message: string }>('/users/me/wallet/nonce', { method: 'POST' })
      const signature = await signMessageAsync({ message })
      return api<User>('/users/me/wallet', { method: 'PUT', body: { address, signature } })
    },
    onSuccess: (updated) => {
      updateUser(updated)
      toast({ title: t.profile.linked, description: t.profile.linkedInfo, tone: 'success' })
    },
  })

  const unlinkWallet = useMutation({
    mutationFn: () => api<void>('/users/me/wallet', { method: 'DELETE' }),
    onSuccess: () => updateUser({ ...user, walletAddress: null }),
  })

  const onRename = (event: FormEvent) => {
    event.preventDefault()
    rename.mutate()
  }

  const linked = user.walletAddress

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title={t.profile.title} subtitle={t.profile.memberSince(fmt.date(user.createdAt))} />
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="mb-4 text-[15px]">{t.profile.account}</h2>
          <form onSubmit={onRename} className="flex flex-col gap-4">
            <Row label={t.auth.email}>{user.email}</Row>
            <Field label={t.auth.displayName}>
              <div className="flex gap-2">
                <Input
                  className="min-w-0 flex-1"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  minLength={2}
                  maxLength={40}
                  required
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="lg"
                  disabled={rename.isPending || displayName === user.displayName}
                >
                  {t.profile.save}
                </Button>
              </div>
            </Field>
            <ErrorText>{rename.error && errorText(rename.error)}</ErrorText>
          </form>
        </Card>

        <Card>
          <h2 className="mb-1 text-[15px]">{t.profile.wallet}</h2>
          <p className="mb-4 text-[13px] text-muted">{t.profile.walletInfo}</p>
          {linked ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-field px-4 py-3">
              <span className="flex items-center gap-2 font-mono text-[13px]">
                <span className="size-2 rounded-full bg-success" />
                {linked}
              </span>
              <Button variant="ghost" size="sm" onClick={() => unlinkWallet.mutate()} disabled={unlinkWallet.isPending}>
                {t.profile.unlink}
              </Button>
            </div>
          ) : address ? (
            <Button size="lg" className="w-full" onClick={() => linkWallet.mutate()} disabled={linkWallet.isPending}>
              {t.profile.signAndLink(shortAddress(address))}
            </Button>
          ) : (
            <div className="flex items-center justify-between rounded-lg bg-field px-4 py-3 text-[13px] text-muted">
              {t.profile.connectToLink}
              <WalletButton />
            </div>
          )}
          {linked && address && !sameAddress(linked, address) && (
            <p className="mt-3 text-xs text-warning">{t.profile.differentWallet(shortAddress(address))}</p>
          )}
          <div className="mt-3">
            <ErrorText>{linkWallet.error && errorText(linkWallet.error)}</ErrorText>
          </div>
        </Card>
      </div>
    </div>
  )
}
