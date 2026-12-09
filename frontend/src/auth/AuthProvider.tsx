import { useQuery, useQueryClient } from '@tanstack/react-query'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { api, ApiError, getToken, setToken } from '../api/client'
import type { Session, User } from '../api/types'
import { AuthContext } from './context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [token, setTokenState] = useState(getToken)

  const signOut = useCallback(() => {
    setToken(null)
    setTokenState(null)
    queryClient.removeQueries({ queryKey: ['me'] })
    queryClient.removeQueries({ queryKey: ['notifications'] })
  }, [queryClient])

  const me = useQuery({
    queryKey: ['me', token],
    queryFn: () =>
      api<User>('/users/me').catch((error) => {
        if (error instanceof ApiError && error.status === 401) signOut()
        throw error
      }),
    enabled: token !== null,
    retry: false,
  })

  const signIn = useCallback(
    ({ accessToken, user }: Session) => {
      setToken(accessToken)
      queryClient.setQueryData(['me', accessToken], user)
      setTokenState(accessToken)
    },
    [queryClient],
  )

  const updateUser = useCallback((user: User) => queryClient.setQueryData(['me', token], user), [queryClient, token])

  const value = useMemo(
    () => ({
      token,
      user: token ? (me.data ?? null) : null,
      isLoading: token !== null && me.isPending,
      signIn,
      signOut,
      updateUser,
    }),
    [token, me.data, me.isPending, signIn, signOut, updateUser],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}
