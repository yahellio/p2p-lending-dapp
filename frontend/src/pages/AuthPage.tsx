import { useMutation } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { api } from '../api/client'
import type { Session } from '../api/types'
import { useAuth } from '../auth/context'
import { Button, Card, ErrorText, Field, Input } from '../components/ui'
import { useI18n } from '../i18n/context'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next') ?? '/'
  const [form, setForm] = useState({ email: '', password: '', displayName: '' })
  const isRegister = mode === 'register'
  const { t, errorText } = useI18n()

  const submit = useMutation({
    mutationFn: () =>
      api<Session>(`/auth/${mode}`, {
        method: 'POST',
        body: isRegister ? form : { email: form.email, password: form.password },
      }),
    onSuccess: (session) => {
      signIn(session)
      navigate(next, { replace: true })
    },
  })

  if (user) return <Navigate to={next} replace />

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit.mutate()
  }
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm({ ...form, [key]: event.target.value })
  const otherMode = `${isRegister ? '/login' : '/register'}${params.size ? `?${params}` : ''}`

  return (
    <div className="mx-auto mt-6 max-w-md md:mt-16">
      <h1 className="mb-2 text-3xl font-light tracking-tight">
        {isRegister ? t.auth.registerTitle : t.auth.loginTitle}
      </h1>
      <p className="mb-8 text-[15px] text-muted">{isRegister ? t.auth.registerSubtitle : t.auth.loginSubtitle}</p>
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {isRegister && (
            <Field label={t.auth.displayName}>
              <Input value={form.displayName} onChange={set('displayName')} required minLength={2} maxLength={40} />
            </Field>
          )}
          <Field label={t.auth.email}>
            <Input type="email" value={form.email} onChange={set('email')} required autoComplete="email" />
          </Field>
          <Field label={t.auth.password} hint={isRegister ? t.auth.passwordHint : undefined}>
            <Input
              type="password"
              value={form.password}
              onChange={set('password')}
              required
              minLength={isRegister ? 8 : 1}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </Field>
          <ErrorText>{submit.error && errorText(submit.error)}</ErrorText>
          <Button type="submit" size="lg" disabled={submit.isPending}>
            {isRegister ? t.auth.register : t.auth.logIn}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-[13px] text-muted">
        {isRegister ? t.auth.haveAccount : t.auth.newHere}{' '}
        <Link to={otherMode} className="text-ring hover:underline">
          {isRegister ? t.auth.logIn : t.auth.createAccount}
        </Link>
      </p>
    </div>
  )
}
