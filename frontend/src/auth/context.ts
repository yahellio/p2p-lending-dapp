import { createContext, useContext } from 'react'
import type { Session, User } from '../api/types'

export interface AuthValue {
  token: string | null
  user: User | null
  isLoading: boolean
  signIn: (session: Session) => void
  signOut: () => void
  updateUser: (user: User) => void
}

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
