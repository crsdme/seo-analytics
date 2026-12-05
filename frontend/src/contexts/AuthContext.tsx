import { createContext, useContext, type ReactNode } from 'react'
import type { AuthUserDTO } from '@seo/shared'
import { useMe } from '../api/hooks/auth'

type AuthContextValue = {
  user: AuthUserDTO | null | undefined
  isLoading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, isError } = useMe()
  const user = isError ? null : data
  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth outside AuthProvider')
  return ctx
}
