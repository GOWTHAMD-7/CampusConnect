export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

const AUTH_STORAGE_KEY = 'monitoring_portal_auth'

export interface AuthUser {
  token: string
  username: string
  display_name: string
  role: 'STUDENT' | 'TEACHER'
  roll_number?: string | null
  email?: string | null
  is_demo?: boolean
  auth_plan?: 'student' | 'placement'
  rolling_out_soon?: boolean
}

export function getStoredAuth(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as AuthUser
    if (!parsed?.token || !parsed?.username || !parsed?.role) return null
    return parsed
  } catch {
    return null
  }
}

export function setStoredAuth(auth: AuthUser | null): void {
  if (!auth) {
    localStorage.removeItem(AUTH_STORAGE_KEY)
  } else {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth))
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const auth = getStoredAuth()
  const headers = new Headers(options.headers || {})

  if (auth?.token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${auth.token}`)
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (!isFormData && options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`
  const timeoutMs = path.includes('/resume/') || path.includes('/interview/') ? 60000 : 20000
  const controller = options.signal ? null : new AbortController()
  const timeoutId = controller ? window.setTimeout(() => controller.abort(), timeoutMs) : null
  let response: Response
  try {
    response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal ?? controller?.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out — ensure the backend server on port 8000 is responsive.')
    }
    throw err
  } finally {
    if (timeoutId !== null) window.clearTimeout(timeoutId)
  }

  if (response.status === 401 && !path.startsWith('/api/auth/login') && !path.startsWith('/api/auth/register')) {
    setStoredAuth(null)
    if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
      window.location.href = '/login'
    }
  }

  return response
}

export async function readApiError(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json()
    return data.detail || data.message || fallback
  } catch {
    return fallback
  }
}
