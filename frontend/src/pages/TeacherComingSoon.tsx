import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Building2, CheckCircle2, Clock, GraduationCap, LogOut } from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

export default function TeacherComingSoon() {
  const navigate = useNavigate()
  const { user, login, logout } = useAuth()
  const [launchingDemo, setLaunchingDemo] = useState(false)
  const [error, setError] = useState('')

  const handleLaunchPlacementDemo = async () => {
    setError('')
    setLaunchingDemo(true)
    try {
      await login('teacher', '123456')
      navigate('/teacher')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not launch Placement Demo')
    } finally {
      setLaunchingDemo(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 text-slate-900 selection:bg-brand-teal/20">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-36 -top-36 h-96 w-96 rounded-full bg-brand-teal/10 blur-[120px]" />
        <div className="absolute -bottom-36 -right-36 h-96 w-96 rounded-full bg-brand-coral/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-8 shadow-xl shadow-slate-900/5 sm:p-10">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-6">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <div>
              <span className="text-base font-extrabold tracking-tight text-brand-obsidian">
                CampusConnect AI
              </span>
              <p className="text-xs font-medium text-slate-500">Placement Suite Access</p>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              logout()
              navigate('/login')
            }}
            className="rounded-full text-xs text-slate-500 hover:text-slate-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>

        <div className="mt-7 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-teal/30 bg-teal-50 px-3.5 py-1 text-xs font-semibold text-brand-teal">
            <Clock className="h-3.5 w-3.5" />
            Rolling Out Soon
          </div>

          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-brand-obsidian sm:text-3xl">
              Placement Suite Campus Rooms are rolling out soon
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
              You&apos;re signed in as{' '}
              <span className="font-semibold text-slate-900">{user?.display_name}</span>
              {user?.email ? ` (${user.email})` : ''}. Self-serve college rooms, department invite
              codes, and faculty seat provisioning are currently in rollout.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Building2 className="h-3.5 w-3.5 text-brand-teal" />
              What&apos;s Included When Campus Rooms Launch
            </div>
            <ul className="mt-3.5 space-y-2 text-xs text-slate-700">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-teal" />
                Dedicated college invite code to automatically enroll your cohort
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-teal" />
                Live 4-platform tracking &amp; GitHub-verified Resume Proof audits
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-teal" />
                Automated &gt;7d inactivity alerts and 1-click placement CSV exports
              </li>
            </ul>
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="button"
              onClick={handleLaunchPlacementDemo}
              disabled={launchingDemo}
              className="h-11 rounded-full bg-brand-teal px-6 font-semibold text-white shadow-md hover:bg-[#0c8f8e]"
            >
              <span>{launchingDemo ? 'Opening Placement Demo...' : 'Explore Live Placement Demo'}</span>
              <ArrowRight className="h-4 w-4" />
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/student')}
              className="h-11 rounded-full border-slate-200 px-5 font-semibold text-slate-800 hover:bg-slate-100"
            >
              <GraduationCap className="h-4 w-4 text-brand-coral" />
              <span>Open Student Pro Workspace</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
