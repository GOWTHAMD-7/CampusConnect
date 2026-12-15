import { useEffect, useRef, useState } from 'react'

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential?: string }) => void
            auto_select?: boolean
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black'
              size?: 'large' | 'medium' | 'small'
              shape?: 'pill' | 'rectangular'
              text?: 'signin_with' | 'signup_with' | 'continue_with'
              width?: number
              logo_alignment?: 'left' | 'center'
            },
          ) => void
        }
      }
    }
  }
}

interface GoogleSignInButtonProps {
  onCredential: (credential: string) => void
  disabled?: boolean
}

export default function GoogleSignInButton({ onCredential, disabled = false }: GoogleSignInButtonProps) {
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
  const btnContainerRef = useRef<HTMLDivElement | null>(null)
  const latestCallbackRef = useRef(onCredential)
  const [scriptUnavailable, setScriptUnavailable] = useState(false)

  useEffect(() => {
    latestCallbackRef.current = onCredential
  }, [onCredential])

  useEffect(() => {
    if (!clientId || !btnContainerRef.current) return

    let cancelled = false
    let attempts = 0

    const initButton = (): boolean => {
      const gis = window.google?.accounts?.id
      const container = btnContainerRef.current
      if (!gis || !container) return false

      container.innerHTML = ''
      const width = Math.min(Math.max(container.offsetWidth || 320, 220), 400)
      gis.initialize({
        client_id: clientId,
        callback: (resp) => {
          if (resp.credential) {
            latestCallbackRef.current(resp.credential)
          }
        },
      })
      gis.renderButton(container, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width,
        logo_alignment: 'center',
      })
      setScriptUnavailable(false)
      return true
    }

    if (initButton()) return

    const poll = window.setInterval(() => {
      if (cancelled) return
      attempts += 1
      if (initButton()) {
        window.clearInterval(poll)
      } else if (attempts >= 20) {
        window.clearInterval(poll)
        setScriptUnavailable(true)
      }
    }, 250)

    return () => {
      cancelled = true
      window.clearInterval(poll)
    }
  }, [clientId])

  if (!clientId) return null

  return (
    <div className={disabled ? 'pointer-events-none opacity-60' : ''}>
      <div ref={btnContainerRef} className="flex min-h-[42px] w-full items-center justify-center" />
      {scriptUnavailable && (
        <p className="mt-1.5 text-center text-[11px] text-slate-400">
          Google Sign-In is unavailable offline or blocked by a browser extension.
        </p>
      )}
    </div>
  )
}
