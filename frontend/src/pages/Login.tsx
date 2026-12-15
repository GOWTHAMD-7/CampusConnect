import { useState, FormEvent, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'
import GoogleSignInButton from '@/components/GoogleSignInButton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'

type PlanKey = 'student' | 'placement'

const PLAN_DETAILS: Record<
  PlanKey,
  {
    eyebrow: string
    badge: string
    title: string
    price: string
    unit: string
    description: string
    features: string[]
    accentColor: string
    checkColor: string
  }
> = {
  student: {
    eyebrow: 'Individual Prep',
    badge: 'Self-Serve',
    title: 'Student Pro',
    price: '$5',
    unit: '/ month · personal prep',
    description:
      'Practice spoken Voice AI interviews and upgrade your resume independently without needing a faculty coordinator.',
    features: [
      '5-stage Voice AI Mock Interviews tailored to your resume',
      'AI Resume Coach (role-fit match, skill gaps & bullet rewrites)',
      'LinkedIn Project Launch Coach from uploaded PDFs',
      'Optional coding profile sync — start practicing right away',
    ],
    accentColor: 'text-brand-coral',
    checkColor: 'text-brand-coral',
  },
  placement: {
    eyebrow: 'College & Cohort Room',
    badge: 'Placement Cell',
    title: 'Placement Suite',
    price: '$99',
    unit: '/ month · up to 100 seats',
    description:
      'Dedicated campus cohort room for faculty and placement cells to verify student skills and shortlist faster.',
    features: [
      'Automated 4-platform tracking (GitHub, LeetCode, Codeforces, HackerRank)',
      'GitHub-verified Resume Proof Scores & Student Profiles',
      'Class Analytics leaderboards & cross-platform score trends',
      'Automated >7d inactivity alerts & 1-click CSV shortlist export',
    ],
    accentColor: 'text-brand-teal',
    checkColor: 'text-brand-teal',
  },
}

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, login, loginWithGoogle, register } = useAuth()

  const initialPlan: PlanKey =
    searchParams.get('plan') === 'placement' ? 'placement' : 'student'
  const [activePlan, setActivePlan] = useState<PlanKey>(initialPlan)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [rollNumber, setRollNumber] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [slowWakeup, setSlowWakeup] = useState(false)

  useEffect(() => {
    if (user) {
      navigate(
        user.rolling_out_soon
          ? '/teacher-coming-soon'
          : user.role === 'TEACHER'
            ? '/teacher'
            : '/student',
        { replace: true },
      )
    }
  }, [user, navigate])

  const switchPlan = (nextPlan: PlanKey) => {
    setActivePlan(nextPlan)
    if (nextPlan === 'placement') {
      setMode('login')
    }
    setError('')
    setUsername('')
    setPassword('')
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setSlowWakeup(false)
    setIsLoading(true)
    const wakeupTimer = window.setTimeout(() => setSlowWakeup(true), 2200)
    try {
      if (mode === 'login' || activePlan === 'placement') {
        const loggedIn = await login(username, password)
        navigate(loggedIn.role === 'TEACHER' ? '/teacher' : '/student')
      } else {
        const registered = await register({
          username,
          password,
          display_name: displayName,
          roll_number: rollNumber || undefined,
          email: email || undefined,
        })
        navigate(registered.role === 'TEACHER' ? '/teacher' : '/student')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      window.clearTimeout(wakeupTimer)
      setSlowWakeup(false)
      setIsLoading(false)
    }
  }

  const plan = PLAN_DETAILS[activePlan]

  const handleGoogleCredential = async (credential: string) => {
    setError('')
    setSlowWakeup(false)
    setIsLoading(true)
    const wakeupTimer = window.setTimeout(() => setSlowWakeup(true), 2200)
    try {
      const loggedIn = await loginWithGoogle(credential, activePlan)
      navigate(
        loggedIn.rolling_out_soon
          ? '/teacher-coming-soon'
          : loggedIn.role === 'TEACHER'
            ? '/teacher'
            : '/student',
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed')
    } finally {
      window.clearTimeout(wakeupTimer)
      setSlowWakeup(false)
      setIsLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 text-slate-900 selection:bg-brand-teal/20">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-36 -top-36 h-96 w-96 rounded-full bg-brand-teal/10 blur-[120px]" />
        <div className="absolute -bottom-36 -right-36 h-96 w-96 rounded-full bg-brand-coral/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-5xl space-y-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-brand-obsidian"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Overview
        </button>

        <div className="grid overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/70 lg:grid-cols-12">
          {/* Left Section: Single Active Plan Details + Switcher */}
          <div className="flex flex-col justify-between border-b border-slate-200/80 bg-gradient-to-br from-slate-50 via-white to-teal-50/50 p-7 sm:p-9 lg:col-span-6 lg:border-b-0 lg:border-r">
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <BrandLogo size={42} />
                <div>
                  <div className="text-lg font-extrabold tracking-tight text-brand-obsidian">
                    CampusConnect AI
                  </div>
                  <div className="text-xs font-medium text-slate-500">
                    Select a workspace model to continue
                  </div>
                </div>
              </div>

              {/* Switch between Student Pro and Placement Suite */}
              <div className="inline-flex w-full rounded-full border border-slate-200 bg-white p-1 shadow-xs sm:w-auto">
                {[
                  { key: 'student' as const, label: 'Student Pro', icon: GraduationCap, activeBg: 'bg-brand-obsidian' },
                  { key: 'placement' as const, label: 'Placement Suite', icon: ShieldCheck, activeBg: 'bg-brand-teal' },
                ].map((opt) => {
                  const active = activePlan === opt.key
                  const Icon = opt.icon
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => switchPlan(opt.key)}
                      className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:flex-initial ${
                        active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="loginModelPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className={`absolute inset-0 rounded-full shadow-sm ${opt.activeBg}`}
                        />
                      )}
                      <Icon className="relative z-10 h-3.5 w-3.5" />
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  )
                })}
              </div>

              {/* Single Active Plan Card Content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activePlan}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-bold uppercase tracking-wider ${plan.accentColor}`}>
                      {plan.eyebrow}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {plan.badge}
                    </span>
                  </div>

                  <h2 className="mt-2 text-2xl font-extrabold text-slate-900">{plan.title}</h2>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-3xl font-extrabold text-slate-900">{plan.price}</span>
                    <span className="text-xs font-medium text-slate-500">{plan.unit}</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{plan.description}</p>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-100 pt-4 text-xs text-slate-700">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className={`mt-0.5 h-4 w-4 shrink-0 ${plan.checkColor}`} />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
              <span>Need the other workspace?</span>
              <button
                type="button"
                onClick={() => switchPlan(activePlan === 'student' ? 'placement' : 'student')}
                className="inline-flex items-center gap-1 font-semibold text-brand-obsidian hover:underline"
              >
                Switch to {activePlan === 'student' ? 'Placement Suite' : 'Student Pro'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Right Section: Sign In Mapped to Selected Model */}
          <div className="flex flex-col justify-center p-7 sm:p-9 lg:col-span-6">
            <div className="mb-6">
              <span className={`text-xs font-bold uppercase tracking-wider ${plan.accentColor}`}>
                {activePlan === 'student' ? 'Student Access' : 'Faculty Coordinator Access'}
              </span>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-brand-obsidian">
                {activePlan === 'student'
                  ? mode === 'login'
                    ? 'Sign in to Student Pro'
                    : 'Create Student Account'
                  : 'Sign in to Placement Suite'}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {activePlan === 'student'
                  ? 'Access your Voice AI interviewer, resume coach, and coding dashboard.'
                  : 'Access student profiles, class analytics, inactivity alerts, and CSV exports.'}
              </p>
            </div>

            {activePlan === 'student' ? (
              <div className="mb-5 grid grid-cols-2 rounded-full bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login')
                    setError('')
                  }}
                  className={`rounded-full py-2 text-xs font-semibold transition ${
                    mode === 'login'
                      ? 'bg-white text-brand-obsidian shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register')
                    setError('')
                  }}
                  className={`rounded-full py-2 text-xs font-semibold transition ${
                    mode === 'register'
                      ? 'bg-white text-brand-obsidian shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Student Sign Up
                </button>
              </div>
            ) : (
              <div className="mb-5 rounded-xl border border-brand-teal/25 bg-teal-50/50 px-3.5 py-2.5 text-xs text-slate-700">
                Faculty campus rooms are rolling out soon. Sign in with Google to check early access or open{' '}
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="font-semibold text-brand-teal underline-offset-2 hover:underline"
                >
                  Placement Demo
                </button>{' '}
                for a full 10-student preview.
              </div>
            )}

            <div className="mb-4 space-y-3">
              <GoogleSignInButton onCredential={handleGoogleCredential} disabled={isLoading} />
              <div className="relative flex items-center py-1">
                <div className="grow border-t border-slate-200" />
                <span className="mx-3 shrink-0 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  or with username
                </span>
                <div className="grow border-t border-slate-200" />
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="username">
                  Username
                </label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={activePlan === 'student' ? 'e.g. student1' : 'e.g. teacher'}
                  autoComplete="username"
                  required
                />
              </div>

              {activePlan === 'student' && mode === 'register' && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-700" htmlFor="displayName">
                      Full Name
                    </label>
                    <Input
                      id="displayName"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g. Arjun Kumar"
                      autoComplete="name"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700" htmlFor="rollNumber">
                        Roll Number
                      </label>
                      <Input
                        id="rollNumber"
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        placeholder="7376231CS115"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-700" htmlFor="email">
                        Email
                      </label>
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@college.edu"
                        autoComplete="email"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700" htmlFor="password">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    minLength={6}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {slowWakeup && isLoading && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                  Waking API server &mdash; free-tier cold starts can take 10&ndash;20 seconds...
                </div>
              )}

              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <Button
                type="submit"
                disabled={isLoading}
                className={`group h-11 w-full rounded-full font-semibold text-white shadow-md transition ${
                  activePlan === 'placement'
                    ? 'bg-brand-teal hover:bg-[#0c8f8e]'
                    : 'bg-brand-obsidian hover:bg-[#141A33]'
                }`}
              >
                <span>
                  {isLoading
                    ? 'Signing in...'
                    : activePlan === 'placement'
                      ? 'Sign In to Placement Suite'
                      : mode === 'login'
                        ? 'Sign In to Student Pro'
                        : 'Create Student Account'}
                </span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
