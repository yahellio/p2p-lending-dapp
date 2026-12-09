import { useDeferredValue, useState } from 'react'
import type { Address } from 'viem'
import { type RequestsParams, useDeleteRequest, useRequests, useTokenPrices, useTokens } from '../api/queries'
import type { LoanRequest } from '../api/types'
import { useAuth } from '../auth/context'
import { Modal } from '../components/Modal'
import { TokenPair } from '../components/TokenIcon'
import { Button, ButtonLink, Card, Empty, Input, PageHeader, Pagination, Select } from '../components/ui'
import { useI18n } from '../i18n/context'
import { shortAddress, toUsd } from '../lib/format'
import { RequestForm } from './RequestForm'

const sorts = ['createdAt', 'principal', 'maxRateBps', 'durationDays'] as const

const PAGE_SIZE = 9

type Editing = { request?: LoanRequest } | null

export function RequestsPage() {
  const { user } = useAuth()
  const { t } = useI18n()
  const { data: tokens = [] } = useTokens()
  const [filters, setFilters] = useState<RequestsParams>({
    sort: 'createdAt',
    order: 'desc',
    page: 1,
    limit: PAGE_SIZE,
  })
  const [search, setSearch] = useState('')
  const deferredSearch = useDeferredValue(search.trim())
  const { data } = useRequests({ ...filters, search: deferredSearch || undefined })
  const [editing, setEditing] = useState<Editing>(null)

  const update = (patch: RequestsParams) => setFilters({ ...filters, page: 1, ...patch })
  const canPublish = Boolean(user?.walletAddress)

  return (
    <>
      <PageHeader
        title={t.requests.title}
        subtitle={t.requests.subtitle}
        action={
          canPublish ? (
            <Button onClick={() => setEditing({})}>{t.requests.create}</Button>
          ) : (
            <ButtonLink to={user ? '/profile' : '/login?next=/requests'} variant="secondary">
              {user ? t.requests.linkToPublish : t.requests.logInToPublish}
            </ButtonLink>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          type="search"
          placeholder={t.requests.search}
          className="h-9 w-full text-[13px] sm:w-72"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setFilters({ ...filters, page: 1 })
          }}
        />
        <Select
          className="h-9 w-auto text-[13px]"
          value={filters.loanToken ?? ''}
          onChange={(event) => update({ loanToken: (event.target.value as Address) || undefined })}
        >
          <option value="">{t.requests.anyToken}</option>
          {tokens.map((token) => (
            <option key={token.address} value={token.address}>
              {token.symbol}
            </option>
          ))}
        </Select>
        <Select
          className="h-9 w-auto text-[13px]"
          value={filters.sort}
          onChange={(event) => update({ sort: event.target.value as RequestsParams['sort'] })}
        >
          {sorts.map((sort) => (
            <option key={sort} value={sort}>
              {t.requests.sortBy(t.requests.sorts[sort])}
            </option>
          ))}
        </Select>
        <Button
          variant="secondary"
          size="sm"
          className="h-9"
          onClick={() => update({ order: filters.order === 'desc' ? 'asc' : 'desc' })}
        >
          {filters.order === 'desc' ? `↓ ${t.requests.desc}` : `↑ ${t.requests.asc}`}
        </Button>
        {user && (
          <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px] text-muted">
            <input
              type="checkbox"
              className="accent-primary"
              checked={filters.authorId === user.id}
              onChange={(event) => update({ authorId: event.target.checked ? user.id : undefined })}
            />
            {t.requests.onlyMine}
          </label>
        )}
      </div>

      {data?.items.length ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {data.items.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              own={request.author.id === user?.id}
              onEdit={() => setEditing({ request })}
            />
          ))}
        </div>
      ) : (
        <Empty>{data ? t.requests.empty : t.common.loading}</Empty>
      )}
      {data && <Pagination {...data} onChange={(page) => setFilters({ ...filters, page })} />}

      <Modal
        title={editing?.request ? t.requests.edit : t.requests.create}
        open={editing !== null}
        onClose={() => setEditing(null)}
      >
        <RequestForm request={editing?.request} onDone={() => setEditing(null)} />
      </Modal>
    </>
  )
}

function RequestCard({ request, own, onEdit }: { request: LoanRequest; own: boolean; onEdit: () => void }) {
  const prices = useTokenPrices()
  const remove = useDeleteRequest()
  const { t, fmt } = useI18n()
  const { loanToken, collateralToken } = request

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-2">
        <TokenPair loan={loanToken} collateral={collateralToken} />
        <span className="text-xs text-subtle">{fmt.date(request.createdAt)}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-[13px]">
        <div>
          <p className="text-xs text-subtle">{t.requests.borrow}</p>
          <p>
            {fmt.amount(request.principal, loanToken.decimals)} {loanToken.symbol}
          </p>
          <p className="text-xs text-subtle">
            {fmt.usd(toUsd(request.principal, loanToken.decimals, prices.get(loanToken.address)))}
          </p>
        </div>
        <div>
          <p className="text-xs text-subtle">{t.common.collateral}</p>
          <p>
            {fmt.amount(request.collateralAmount, collateralToken.decimals)} {collateralToken.symbol}
          </p>
          <p className="text-xs text-subtle">
            {fmt.usd(toUsd(request.collateralAmount, collateralToken.decimals, prices.get(collateralToken.address)))}
          </p>
        </div>
        <div>
          <p className="text-xs text-subtle">{t.requests.maxRate}</p>
          <p>{fmt.rate(request.maxRateBps)}</p>
        </div>
        <div>
          <p className="text-xs text-subtle">{t.common.term}</p>
          <p>{t.common.days(request.durationDays)}</p>
        </div>
      </div>
      {request.comment && <p className="text-[13px] break-words text-muted">“{request.comment}”</p>}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="min-w-0 truncate text-xs text-muted">
          {request.author.displayName}
          {request.author.walletAddress && (
            <span className="ml-1 font-mono text-subtle">{shortAddress(request.author.walletAddress)}</span>
          )}
        </span>
        {own ? (
          <span className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit}>
              {t.requests.editAction}
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={remove.isPending}
              onClick={() => confirm(t.requests.confirmDelete) && remove.mutate(request.id)}
            >
              {t.requests.delete}
            </Button>
          </span>
        ) : (
          request.author.walletAddress && (
            <ButtonLink to={`/lend?request=${request.id}`} size="sm">
              {t.requests.offer}
            </ButtonLink>
          )
        )}
      </div>
    </Card>
  )
}
