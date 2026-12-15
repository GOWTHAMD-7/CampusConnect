import { createContext, useContext, useState, ReactNode } from 'react'
import { AuthUser, apiFetch, getStoredAuth, readApiError, setStoredAuth } from '../api/client'

interface RegisterPayload {
  username: string
  password: string
  display_name: string
  roll_number?: string
  email?: string
}

interface AuthContextValue {
  user: AuthUser | null
  login: (username: string, password: string) => Promise<AuthUser>
  loginWithGoogle: (credential: string, plan: 'student' | 'placement') => Promise<AuthUser>
  register: (payload: RegisterPayload) => Promise<AuthUser>
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredAuth())

  const login = async (username: string, password: string): Promise<AuthUser> => {
    const response = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    if (!response.ok) {
      throw new Error(await readApiError(response, 'Invalid username or password'))
    }
    const authUser = (await response.json()) as AuthUser
    setStoredAuth(authUser)
    setUser(authUser)
    return authUser
  }

  const loginWithGoogle = async (
    credential: string,
    plan: 'student' | 'placement',
  ): Promise<AuthUser> => {
    const response = await apiFetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential, plan }),
    })
    if (!response.ok) {
      throw new Error(await readApiError(response, 'Google sign-in failed'))
    }
    const authUser = (await response.json()) as AuthUser
    setStoredAuth(authUser)
    setUser(authUser)
    return authUser
  }

  const register = async (payload: RegisterPayload): Promise<AuthUser> => {
    const response = await apiFetch('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      throw new Error(await readApiError(response, 'Registration failed'))
    }
    const authUser = (await response.json()) as AuthUser
    setStoredAuth(authUser)
    setUser(authUser)
    return authUser
  }

  const logout = () => {
    setStoredAuth(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, login, loginWithGoogle, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
