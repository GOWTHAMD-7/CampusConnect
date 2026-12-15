import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Award,
  BarChart3,
  Bell,
  Check,
  Code2,
  FileCheck2,
  GitBranch,
  Mic,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'

const MARQUEE_PLATFORMS = [
  {
    name: 'GitHub',
    icon: (
      <svg className="h-6 w-6 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
      </svg>
    ),
  },
  {
    name: 'LeetCode',
    icon: (
      <svg className="h-6 w-6 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0zm-2.866 12.815a1.38 1.38 0 0 0-1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38-1.382 1.38 1.38 0 0 0-1.38-1.382z" />
      </svg>
    ),
  },
  {
    name: 'Codeforces',
    icon: (
      <svg className="h-6 w-6 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="9" width="4.5" height="12" rx="1.2" />
        <rect x="9.75" y="3" width="4.5" height="18" rx="1.2" />
        <rect x="17.5" y="6.5" width="4.5" height="14.5" rx="1.2" />
      </svg>
    ),
  },
  {
    name: 'HackerRank',
    icon: (
      <svg className="h-6 w-6 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 0c1.285 0 9.75 4.886 10.392 6 .645 1.115.645 10.885 0 12S13.287 24 12 24s-9.75-4.885-10.395-6c-.641-1.115-.641-10.885 0-12C2.25 4.886 10.715 0 12 0zm2.295 6.799c-.141 0-.258.115-.258.258v3.875H9.963V6.908h.701c.141 0 .254-.115.254-.258 0-.094-.049-.176-.123-.221L9.223 4.92c-.049-.063-.141-.109-.226-.109-.084 0-.16.045-.207.107L7.11 6.43c-.072.045-.12.126-.12.218 0 .143.114.258.255.258h.704l.008 10.035c0 .145.111.258.254.258h4.021a.257.257 0 00.254-.258V10.79h4.073v6.164h-.7a.257.257 0 00-.255.257c0 .094.049.178.121.223l1.574 1.512c.047.062.141.107.225.107.084 0 .16-.045.209-.109l1.678-1.51c.072-.047.12-.127.12-.219 0-.143-.113-.258-.254-.258h-.703l-.007-10.035a.255.255 0 00-.254-.258h-4.024l-.008-.002z" />
      </svg>
    ),
  },
  {
    name: 'AI Interview',
    icon: <Mic className="h-6 w-6 shrink-0 stroke-[2.2]" aria-hidden="true" />,
  },
]

const ADVANTAGES = [
  {
    icon: Code2,
    accent: 'text-brand-teal bg-brand-teal/10 border-brand-teal/25',
    title: 'Zero Self-Reported Guesswork',
    desc: 'Replaces manual Google Forms and static screenshots with live, synced metrics across GitHub, LeetCode, Codeforces, and HackerRank.',
  },
  {
    icon: FileCheck2,
    accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    title: 'Proof-Backed Resumes, Not Keywords',
    desc: 'Cross-checks claimed resume projects against actual GitHub repositories so verified builders stand out immediately.',
  },
  {
    icon: Mic,
    accent: 'text-brand-coral bg-brand-coral/10 border-brand-coral/25',
    title: 'Practice Real Spoken Interviews Anytime',
    desc: 'Runs 5-stage Voice AI interviews tailored to your own resume and coding background, scoring technical depth and clarity.',
  },
  {
    icon: Bell,
    accent: 'text-amber-700 bg-amber-50 border-amber-200',
    title: 'Catch Inactivity Before Placements',
    desc: 'Automated scans flag inactive or unlinked coders early and clear alerts automatically once coding activity resumes.',
  },
  {
    icon: Award,
    accent: 'text-sky-700 bg-sky-50 border-sky-200',
    title: 'Instant Skill & Role Shortlisting',
    desc: 'Filters the entire batch by verified skills, role match score, interview history, and live rankings in seconds.',
  },
  {
    icon: ShieldCheck,
    accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
    title: 'One Live Resume Hub',
    desc: 'Keeps every student’s latest resume PDF and AI-extracted key knowledge synced in one place for instant faculty review.',
  },
]

export default function Showcase() {
  const navigate = useNavigate()
  const { user, login, logout } = useAuth()
  const [loadingDemo, setLoadingDemo] = useState<'student' | 'teacher' | null>(null)
  const [slowWakeup, setSlowWakeup] = useState(false)
  const [demoError, setDemoError] = useState<string | null>(null)
  const [activeCardIndex, setActiveCardIndex] = useState(0)
  const [deckPaused, setDeckPaused] = useState(false)
  const [featureRole, setFeatureRole] = useState<'student' | 'teacher'>('student')
  const [featureSwitched, setFeatureSwitched] = useState(false)

  useEffect(() => {
    if (deckPaused) return
    const timer = window.setInterval(() => {
      setActiveCardIndex((prev) => (prev + 1) % 3)
    }, 4500)
    return () => window.clearInterval(timer)
  }, [deckPaused])

  const handleDemoLogin = async (role: 'student' | 'teacher') => {
    setDemoError(null)
    setSlowWakeup(false)
    setLoadingDemo(role)
    const wakeupTimer = window.setTimeout(() => setSlowWakeup(true), 2200)
    try {
      const [u, p] = role === 'teacher' ? ['teacher', '123456'] : ['student1', '123456']
      const loggedIn = await login(u, p)
      navigate(loggedIn.role === 'TEACHER' ? '/teacher' : '/student')
    } catch (err) {
      setDemoError(
        err instanceof Error
          ? `${err.message} (Ensure FastAPI is running on port 8000, or use Sign In.)`
          : 'Backend unreachable — start FastAPI on port 8000 to launch live demo.'
      )
    } finally {
      window.clearTimeout(wakeupTimer)
      setSlowWakeup(false)
      setLoadingDemo(null)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 selection:bg-brand-teal/20">
      {/* Soft Light Ambient Accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-96 w-96 rounded-full bg-brand-teal/10 blur-[120px]" />
        <div className="absolute -right-40 top-20 h-96 w-96 rounded-full bg-brand-coral/10 blur-[120px]" />
      </div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left"
          >
            <BrandLogo size={38} />
            <span className="text-xl sm:text-xl font-extrabold tracking-tight text-brand-obsidian">
              CampusConnect AI
            </span>
          </button>

          <nav className="hidden md:block">
            <ul className="flex items-center gap-7 text-sm font-medium text-slate-600">
              <li className="wavy-menu-item">
                <a href="#features" className="wavy-menu-link inline-block hover:text-brand-coral">
                  Features
                </a>
              </li>
              <li className="wavy-menu-item">
                <a href="#impact" className="wavy-menu-link inline-block hover:text-brand-coral">
                  Advantages
                </a>
              </li>
              <li className="wavy-menu-item">
                <a href="#plans" className="wavy-menu-link inline-block hover:text-brand-coral">
                  Plans
                </a>
              </li>
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  onClick={() => logout()}
                >
                  Sign Out
                </Button>
                <Button
                  variant="outline"
                  className="group rounded-full border-slate-200 bg-white px-4 font-semibold text-slate-900 shadow-sm transition-all hover:border-brand-teal/60 hover:bg-teal-50/40"
                  onClick={() =>
                    navigate(
                      user.rolling_out_soon
                        ? '/teacher-coming-soon'
                        : user.role === 'TEACHER'
                          ? '/teacher'
                          : '/student',
                    )
                  }
                >
                  <span className="h-2 w-2 rounded-full bg-brand-teal ring-4 ring-brand-teal/15" />
                  <span>Open {user.role === 'TEACHER' ? 'Teacher' : 'Student'} Workspace</span>
                  <ArrowRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-teal" />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                className="group relative overflow-hidden rounded-full border border-black bg-transparent px-5 font-semibold text-black shadow-none transition-colors duration-300 hover:bg-transparent hover:text-white"
                onClick={() => navigate('/login')}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 origin-left scale-x-0 rounded-full bg-brand-obsidian transition-transform duration-300 ease-out group-hover:scale-x-100"
                />
                <span className="relative z-10">Get Started</span>
                <ArrowRight className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="relative z-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Split Hero */}
          <section className="grid items-center gap-10 py-14 lg:grid-cols-12 lg:py-20">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white p-1 pr-4 shadow-sm">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-obsidian px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-coral" />
                Live
              </span>
              <span className="text-xs font-semibold tracking-tight text-slate-700">
                AI Placement &amp; Coding Intelligence
              </span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight text-brand-obsidian sm:text-5xl lg:leading-[1.1]">
              Track Code. Verify Resumes.{' '}
              <span className="bg-gradient-to-r from-brand-coral to-brand-teal bg-clip-text text-transparent">
                Win Placements.
              </span>
            </h1>

            <p className="max-w-xl text-base text-slate-600">
              Engineered a comprehensive student assessment platform featuring real-time coding analytics, automated resume-to-repository validation, and conversational AI-powered interview simulations.
            </p>

            {slowWakeup && loadingDemo !== null && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800">
                Waking API server &mdash; free-tier cold starts can take 10&ndash;20 seconds...
              </div>
            )}

            {demoError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
                {demoError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Button
                size="lg"
                disabled={loadingDemo !== null}
                onClick={() => handleDemoLogin('student')}
                className="group h-12 rounded-full bg-brand-obsidian pl-6 pr-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-obsidian/20 transition-all hover:-translate-y-0.5 hover:bg-[#141A33] hover:shadow-xl"
              >
                <span>{loadingDemo === 'student' ? 'Signing in...' : 'Launch Student Demo'}</span>
                <span className="ml-1 flex h-7 w-7 items-center justify-center rounded-full bg-brand-coral text-white transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </Button>

              <Button
                size="lg"
                variant="outline"
                disabled={loadingDemo !== null}
                onClick={() => handleDemoLogin('teacher')}
                className="group h-12 rounded-full border-slate-300 bg-white px-6 text-sm font-semibold text-slate-800 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-teal hover:bg-teal-50/40 hover:text-brand-obsidian"
              >
                <span className="h-2 w-2 rounded-full bg-brand-teal ring-4 ring-brand-teal/15" />
                <span>{loadingDemo === 'teacher' ? 'Signing in...' : 'Launch Teacher Demo'}</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-teal" />
              </Button>
            </div>
          </motion.div>

          {/* Interactive Stacked Card Deck */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08 }}
            className="lg:col-span-6"
            onMouseEnter={() => setDeckPaused(true)}
            onMouseLeave={() => setDeckPaused(false)}
          >
            <div className="mb-5 flex justify-center">
              <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-full border border-slate-200/90 bg-white/95 p-1.5 shadow-md shadow-slate-200/60 backdrop-blur">
                {[
                  { idx: 0, label: '01 Resume Audit' },
                  { idx: 1, label: '02 Voice AI' },
                  { idx: 2, label: '03 Coding Sync' },
                ].map((item) => {
                  const active = activeCardIndex === item.idx
                  return (
                    <button
                      key={item.idx}
                      type="button"
                      onClick={() => setActiveCardIndex(item.idx)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="deckNavPill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-brand-obsidian shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        {active && (
                          <span className="h-1.5 w-1.5 rounded-full bg-brand-coral" />
                        )}
                        {item.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="relative h-[395px] sm:h-[370px] pr-4 sm:pr-7 pb-10">
              {[0, 1, 2].map((cardIdx) => {
                const offset = (cardIdx - activeCardIndex + 3) % 3
                const isFront = offset === 0
                const stackPose =
                  offset === 0
                    ? { zIndex: 30, y: 0, x: 0, scale: 1, rotate: 0, opacity: 1 }
                    : offset === 1
                      ? { zIndex: 20, y: 20, x: 14, scale: 0.955, rotate: 2.2, opacity: 1 }
                      : { zIndex: 10, y: 38, x: 26, scale: 0.91, rotate: 4.2, opacity: 1 }

                return (
                  <motion.div
                    key={cardIdx}
                    animate={stackPose}
                    transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                    onClick={() =>
                      setActiveCardIndex((prev) => (isFront ? (prev + 1) % 3 : cardIdx))
                    }
                    className={`absolute inset-x-0 top-0 mr-4 sm:mr-7 flex min-h-[308px] cursor-pointer select-none flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-xl ${
                      cardIdx === 1
                        ? 'border border-slate-800 bg-brand-obsidian text-white shadow-brand-obsidian/25'
                        : cardIdx === 2
                          ? 'border border-teal-200 bg-gradient-to-br from-white via-white to-teal-50 text-slate-900 shadow-slate-200/80'
                          : 'border border-slate-200 bg-white text-slate-900 shadow-slate-200/80'
                    }`}
                  >
                    {cardIdx === 0 && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-teal">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Resume Proof Audit
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                            86% Role Fit
                          </span>
                        </div>

                        <div className="my-4 flex items-center gap-4">
                          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                              <circle
                                cx="32"
                                cy="32"
                                r="26"
                                fill="none"
                                stroke="#E2E8F0"
                                strokeWidth="6"
                              />
                              <circle
                                cx="32"
                                cy="32"
                                r="26"
                                fill="none"
                                stroke="#0EA5A4"
                                strokeWidth="6"
                                strokeLinecap="round"
                                strokeDasharray="163.36"
                                strokeDashoffset="19.6"
                              />
                            </svg>
                            <span className="absolute text-base font-extrabold text-slate-900">
                              88
                            </span>
                          </div>
                          <div>
                            <div className="text-lg font-extrabold tracking-tight text-slate-900">
                              Backend Engineer
                            </div>
                            <p className="text-xs text-slate-500">
                              Verified against live GitHub commits &amp; dependencies
                            </p>
                          </div>
                        </div>

                        <div className="divide-y divide-slate-100 border-t border-slate-100 text-xs">
                          <div className="flex items-center justify-between py-2.5">
                            <div className="flex items-center gap-2 font-medium text-slate-800">
                              <GitBranch className="h-3.5 w-3.5 text-emerald-600" />
                              <span>arjun/portal</span>
                              <span className="text-slate-400">&bull; FastAPI</span>
                            </div>
                            <span className="font-semibold text-emerald-600">Verified</span>
                          </div>
                          <div className="flex items-center justify-between py-2.5">
                            <div className="flex items-center gap-2 font-medium text-slate-800">
                              <GitBranch className="h-3.5 w-3.5 text-emerald-600" />
                              <span>arjun/task-queue</span>
                              <span className="text-slate-400">&bull; Redis</span>
                            </div>
                            <span className="font-semibold text-emerald-600">Verified</span>
                          </div>
                          <div className="flex items-center justify-between pt-2.5">
                            <div className="flex items-center gap-2 font-medium text-slate-800">
                              <span className="h-2 w-2 rounded-full bg-amber-400" />
                              <span>FinTech Internship API</span>
                              <span className="text-slate-400">&bull; NDA</span>
                            </div>
                            <span className="font-semibold text-amber-600">Advisory</span>
                          </div>
                        </div>
                      </>
                    )}

                    {cardIdx === 1 && (
                      <>
                        <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-brand-coral/20 blur-2xl" />
                        <div className="relative flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-teal">
                            <Mic className="h-3.5 w-3.5" />
                            Voice AI Interview &bull; 2/5
                          </span>
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-coral">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-brand-coral" />
                            Listening
                          </span>
                        </div>

                        <div className="relative my-4 space-y-4">
                          <div className="flex h-8 items-center gap-1.5">
                            {[12, 24, 16, 30, 20, 28, 14, 26, 32, 18, 24, 14, 22, 16, 26, 12].map(
                              (h, i) => (
                                <motion.span
                                  key={i}
                                  animate={{ height: [6, h, 8] }}
                                  transition={{
                                    duration: 1.05,
                                    repeat: Infinity,
                                    delay: i * 0.06,
                                    ease: 'easeInOut',
                                  }}
                                  className={`w-1.5 rounded-full ${
                                    i % 2 === 0 ? 'bg-brand-coral' : 'bg-brand-teal'
                                  }`}
                                />
                              )
                            )}
                          </div>
                          <p className="text-sm font-medium leading-relaxed text-slate-100">
                            &ldquo;On your FastAPI portal, how did you prevent GitHub rate-limit
                            exhaustion during hourly syncs?&rdquo;
                          </p>
                        </div>

                        <div className="relative grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-3.5">
                          <div className="pr-3">
                            <div className="text-[11px] text-slate-400">Overall</div>
                            <div className="text-lg font-extrabold text-white">84%</div>
                          </div>
                          <div className="px-3">
                            <div className="text-[11px] text-slate-400">Technical</div>
                            <div className="text-lg font-extrabold text-brand-teal">86%</div>
                          </div>
                          <div className="pl-3">
                            <div className="text-[11px] text-slate-400">Clarity</div>
                            <div className="text-lg font-extrabold text-brand-coral">82%</div>
                          </div>
                        </div>
                      </>
                    )}

                    {cardIdx === 2 && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-brand-teal">
                            <Code2 className="h-3.5 w-3.5" />
                            Coding Telemetry
                          </span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                            +18 solved / wk
                          </span>
                        </div>

                        <div className="my-3">
                          <div className="flex items-baseline gap-2.5">
                            <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                              210
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              LeetCode Solved &bull; 14-day streak
                            </span>
                          </div>
                          <svg
                            viewBox="0 0 280 72"
                            className="mt-2 h-16 w-full overflow-visible"
                            preserveAspectRatio="none"
                          >
                            <defs>
                              <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#0EA5A4" stopOpacity="0.28" />
                                <stop offset="100%" stopColor="#0EA5A4" stopOpacity="0.0" />
                              </linearGradient>
                            </defs>
                            <path
                              d="M0 58 C35 54, 50 42, 84 44 C118 46, 136 28, 170 30 C205 32, 232 14, 280 8 L280 72 L0 72 Z"
                              fill="url(#sparkFill)"
                            />
                            <path
                              d="M0 58 C35 54, 50 42, 84 44 C118 46, 136 28, 170 30 C205 32, 232 14, 280 8"
                              fill="none"
                              stroke="#0EA5A4"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                            <circle cx="280" cy="8" r="4" fill="#FF5D5D" />
                          </svg>
                        </div>

                        <div className="grid grid-cols-4 divide-x divide-slate-200/80 border-t border-slate-200/80 pt-3.5 text-center">
                          <div>
                            <div className="text-[11px] text-slate-500">GitHub</div>
                            <div className="text-sm font-extrabold text-slate-900">18 Repos</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">LeetCode</div>
                            <div className="text-sm font-extrabold text-amber-600">1742</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Codeforces</div>
                            <div className="text-sm font-extrabold text-sky-600">1480</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">HackerRank</div>
                            <div className="text-sm font-extrabold text-emerald-600">5&#9733; Py</div>
                          </div>
                        </div>
                      </>
                    )}
                  </motion.div>
                )
              })}
            </div>
          </motion.div>
        </section>
        </div>

        {/* Full-Bleed Left-to-Right Platform Marquee */}
        <section
          aria-label="Supported platforms and AI interview"
          className="w-full overflow-hidden border-y border-slate-200/90 bg-white/80 py-5"
        >
          <div className="animate-marquee-ltr flex w-max items-center text-black">
            {[0, 1, 2, 3].map((copyIdx) => (
              <div key={copyIdx} className="flex shrink-0 items-center">
                {MARQUEE_PLATFORMS.map((item) => (
                  <div key={`${copyIdx}-${item.name}`} className="flex items-center">
                    <div className="flex items-center gap-3 px-7 text-black">
                      {item.icon}
                      <span className="whitespace-nowrap text-xl font-extrabold uppercase tracking-wider text-black sm:text-2xl">
                        {item.name}
                      </span>
                    </div>
                    <svg
                      className="h-4 w-4 shrink-0 fill-black text-black"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M12 1.75l3.09 6.26L22 9.01l-5 4.87 1.18 6.88L12 17.5l-6.18 3.26L7 13.88 2 9.01l6.91-1L12 1.75z" />
                    </svg>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Staggered Bento Grid Reveal */}
          <section id="features" className="scroll-mt-20 py-16">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              className="mb-8 flex flex-wrap items-end justify-between gap-4"
            >
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  Two Workspaces. One Platform.
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Built for students preparing for placements and faculty tracking cohort readiness.
                </p>
              </div>

              <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 shadow-sm">
                {[
                  { key: 'student' as const, label: 'For Students', activeClass: 'bg-brand-coral' },
                  { key: 'teacher' as const, label: 'For Faculty & Placement', activeClass: 'bg-brand-teal' },
                ].map((tab) => {
                  const active = featureRole === tab.key
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => {
                        setFeatureSwitched(true)
                        setFeatureRole(tab.key)
                      }}
                      className={`relative rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="featureRolePill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className={`absolute inset-0 rounded-full shadow-sm ${tab.activeClass}`}
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </motion.div>

            <AnimatePresence mode="wait">
              {featureRole === 'student' ? (
                <motion.div
                  key="bento-student"
                  initial="hidden"
                  whileInView="visible"
                  animate={featureSwitched ? 'visible' : undefined}
                  exit="exit"
                  viewport={{ once: true, amount: 0.15 }}
                  variants={{
                    hidden: {},
                    visible: { transition: { staggerChildren: 0.08 } },
                    exit: { opacity: 0, transition: { duration: 0.15 } },
                  }}
                  className="grid gap-4 lg:grid-cols-12"
                >
                  {/* Tile 1: Wide Obsidian — Resume Bot */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-7 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-brand-obsidian p-6 text-white shadow-lg"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-coral/20 text-brand-coral">
                          <FileCheck2 className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-teal">
                            3-Tier Repo Audit
                          </span>
                          <h3 className="text-lg font-bold text-white">GitHub-Verified Resume Bot</h3>
                        </div>
                      </div>
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                        Proof 88/100
                      </span>
                    </div>

                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                      Extracts resume PDF claims, scores top career fits, and cross-checks listed projects against live GitHub repositories.
                    </p>

                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                        <span className="font-medium text-slate-200">arjun/portal (FastAPI)</span>
                        <span className="font-semibold text-emerald-400">Verified</span>
                      </div>
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
                        <span className="font-medium text-slate-200">arjun/worker (Redis)</span>
                        <span className="font-semibold text-emerald-400">Verified</span>
                      </div>
                    </div>
                  </motion.div>

                  {/* Tile 2: Narrow White — 4-Platform Sync */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-teal/25 bg-brand-teal/10 text-brand-teal">
                          <Code2 className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-brand-teal">
                          Hourly Sync
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">4-Platform Live Sync</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        GitHub, LeetCode, Codeforces &amp; HackerRank tracked automatically with TTL caching.
                      </p>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-2 text-xs">
                      {[
                        ['GitHub', '18 Repos'],
                        ['LeetCode', '210 Solved'],
                        ['Codeforces', '1480 ELO'],
                        ['HackerRank', '5★ Python'],
                      ].map(([plat, stat]) => (
                        <div key={plat} className="rounded-lg bg-slate-50 px-3 py-2">
                          <span className="text-slate-500">{plat}</span>
                          <div className="font-bold text-slate-900">{stat}</div>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Tile 3: Narrow Teal Tint — Voice AI Interview */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white to-teal-50/70 p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                          <Mic className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-xs">
                          Web Speech API
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">Voice AI Mock Interview</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Spoken Q&amp;A grounded in your resume with adaptive follow-ups and scorecards.
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between rounded-xl border border-teal-200/70 bg-white px-4 py-3">
                      <div className="flex h-5 items-center gap-1">
                        {[8, 16, 12, 20, 14, 18, 10, 16].map((h, idx) => (
                          <span
                            key={idx}
                            style={{ height: `${h}px` }}
                            className={`w-1 rounded-full ${idx % 2 === 0 ? 'bg-brand-coral' : 'bg-brand-teal'}`}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-bold text-slate-800">Technical 86 &bull; Clarity 82</span>
                    </div>
                  </motion.div>

                  {/* Tile 4: Wide White — LinkedIn Project Coach */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                          <Upload className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                          Gemini AI Coach
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">LinkedIn Project Launch Coach</h3>
                      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                        Turns uploaded project PDFs into recruiter-ready LinkedIn post hooks, architecture takeaways, and hashtag strategy.
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800">
                        1. Upload Project PDF
                      </span>
                      <span className="text-slate-400">&rarr;</span>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 font-semibold text-slate-800">
                        2. Extract Key Impact
                      </span>
                      <span className="text-slate-400">&rarr;</span>
                      <span className="rounded-full border border-brand-coral/30 bg-brand-coral/10 px-3 py-1.5 font-semibold text-brand-coral">
                        3. Publish Launch Strategy
                      </span>
                    </div>
                  </motion.div>
                </motion.div>
              ) : (
                <motion.div
                  key="bento-teacher"
                  initial="hidden"
                  whileInView="visible"
                  animate={featureSwitched ? 'visible' : undefined}
                  exit="exit"
                  viewport={{ once: true, amount: 0.15 }}
                  variants={{
                    hidden: {},
                    visible: { transition: { staggerChildren: 0.08 } },
                    exit: { opacity: 0, transition: { duration: 0.15 } },
                  }}
                  className="grid gap-4 lg:grid-cols-12"
                >
                  {/* Tile 1: Wide Obsidian — Cohort Analytics */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-800 bg-brand-obsidian p-6 text-white shadow-lg"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-teal/20 text-brand-teal">
                          <BarChart3 className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-brand-coral">
                            PostgreSQL Live
                          </span>
                          <h3 className="text-lg font-bold text-white">Class Analytics &amp; Rankings</h3>
                        </div>
                      </div>
                      <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-teal">
                        Live Leaderboard
                      </span>
                    </div>

                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                      Aggregates student scores across all four coding platforms with engagement trends and rank sorting.
                    </p>

                    <div className="mt-5 space-y-2 text-xs">
                      {[
                        ['Arjun Kumar • 7376231CS115', '91', 'w-11/12 bg-brand-teal'],
                        ['Divya S • 7376231IT042', '84', 'w-4/5 bg-brand-coral'],
                      ].map(([label, score, bar]) => (
                        <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
                          <div className="mb-1.5 flex justify-between font-medium text-slate-200">
                            <span>{label}</span>
                            <span className="font-bold text-white">{score}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/10">
                            <div className={`h-full rounded-full ${bar}`} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Tile 2: Narrow Soft Coral — Automated Alerts */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white to-rose-50/70 p-6 shadow-sm transition hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-brand-coral/25 bg-brand-coral/10 text-brand-coral">
                          <Bell className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-coral shadow-xs">
                          Smart Scan
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">Automated Inactivity Alerts</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Flags unlinked or &gt;7-day inactive students and auto-resolves alerts upon profile sync.
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">&gt;7d Inactive</span>
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">Unlinked Repo</span>
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-700">Auto-Resolve</span>
                    </div>
                  </motion.div>

                  {/* Tile 3: Narrow White — Placement Dossier */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                          <Award className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                          Skill Search
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">Student Profiles &amp; Resumes</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        Filter students by skill or recommended role, inspect AI key knowledge, and open resume PDFs.
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap gap-1.5 text-xs">
                      {['FastAPI', 'React', 'PostgreSQL', 'Resume PDF'].map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </motion.div>

                  {/* Tile 4: Wide White — Shortlist & CSV Export */}
                  <motion.div
                    variants={{
                      hidden: { opacity: 0, y: 26, scale: 0.97 },
                      visible: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: 'easeOut' } },
                    }}
                    className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300 hover:shadow-md"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                          <Sparkles className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                          Cohort Export
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">1-Click Placement CSV Export</h3>
                      <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                        Rank students by cross-platform readiness and export verified GitHub Proof Scores, DSA totals, and mock interview metrics.
                      </p>
                    </div>

                    <div className="mt-5 space-y-2">
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div className="w-[48%] bg-brand-teal" />
                        <div className="w-[34%] bg-brand-coral" />
                        <div className="w-[18%] bg-brand-obsidian" />
                      </div>
                      <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-slate-600">
                        <span>Job-Ready 48%</span>
                        <span>Active Prep 34%</span>
                        <span>Needs Review 18%</span>
                      </div>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

        {/* Key Advantages (Light 6-Card Grid) */}
        <section id="impact" className="scroll-mt-20 border-t border-slate-200/80 py-14">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4 }}
            className="mb-8 max-w-2xl"
          >
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Why CampusConnect AI
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Six practical advantages that replace guesswork across student prep and faculty placement tracking.
            </p>
          </motion.div>

          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.12 }}
            variants={{
              hidden: {},
              visible: { transition: { staggerChildren: 0.06 } },
            }}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {ADVANTAGES.map((item, idx) => {
              const Icon = item.icon
              return (
                <motion.div
                  key={item.title}
                  variants={{
                    hidden: { opacity: 0, y: 18 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.35, ease: 'easeOut' },
                    },
                  }}
                  className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-xs font-extrabold tracking-widest text-slate-300">
                      0{idx + 1}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
                </motion.div>
              )
            })}
          </motion.div>
        </section>

        {/* Simple Pricing & Live Demo Plans */}
        <section id="plans" className="scroll-mt-20 border-t border-slate-200/80 py-14">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Simple Plans. Instant Live Demos.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Designed for both solo student preparation and dedicated college placement rooms.
            </p>
          </div>

          <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-2">
            {/* Student Pro Tier */}
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-brand-coral/30 border-2 bg-white p-7 shadow-sm transition-all duration-300 hover:border-brand-coral/50 hover:shadow-xl hover:shadow-rose-500/10"
            >
              {/* Hover Top Accent Beam & Corner Graphic */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-coral to-amber-400 transition-transform duration-300 group-hover:scale-x-100" />
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-coral/15 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
              <div className="pointer-events-none absolute right-6 top-16 flex h-10 items-end gap-1 opacity-0 transition-all duration-300 translate-y-2 group-hover:translate-y-0 group-hover:opacity-25">
                {[14, 28, 20, 36, 18, 30, 12].map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}px` }}
                    className="w-1.5 rounded-full bg-brand-coral"
                  />
                ))}
              </div>
              <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-rose-100/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-coral">
                    Individual Prep
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 transition-colors group-hover:bg-rose-50 group-hover:text-brand-coral">
                    Self-Serve
                  </span>
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-slate-900">Student Pro</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-slate-900">$5</span>
                  <span className="text-xs font-medium text-slate-500">/ month · personal prep</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Built for solo job seekers—practice spoken AI interviews and upgrade your resume without needing a teacher.
                </p>

                <ul className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-xs text-slate-700">
                  {[
                    '5-stage Voice AI Mock Interviews tailored to your resume',
                    'AI Resume Coach (role-fit match, skill gaps & bullet rewrites)',
                    'LinkedIn Project Launch Coach from uploaded PDFs',
                    'Optional coding profile sync — start practicing right away',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-coral transition-transform duration-200 group-hover:scale-110" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative z-10 mt-7 space-y-2">
                <Button
                  disabled={loadingDemo !== null}
                  onClick={() => handleDemoLogin('student')}
                  className="h-11 w-full rounded-full border border-brand-coral bg-teal-50/40 font-semibold text-brand-obsidian shadow-sm transition-all hover:bg-brand-coral hover:text-white"
                >
                  <span>{loadingDemo === 'student' ? 'Signing in...' : 'Try Student Demo'}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
                <p className="text-center text-[11px] text-slate-500">
                  Interactive sandbox preview with limited demo changes
                </p>
              </div>
            </motion.div>

            {/* Placement & Faculty Room Tier */}
            <motion.div
              whileHover={{ y: -6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-brand-teal/40 bg-white p-7 shadow-md transition-all duration-300 hover:border-brand-teal hover:shadow-xl hover:shadow-teal-500/15"
            >
              {/* Hover Top Accent Beam & Corner Graphic */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-brand-teal to-emerald-400 transition-transform duration-300 group-hover:scale-x-100" />
              <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-brand-teal/15 opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
              <div className="pointer-events-none absolute right-6 top-16 flex h-10 items-end gap-1.5 opacity-0 transition-all duration-300 translate-y-2 group-hover:translate-y-0 group-hover:opacity-25">
                {[16, 26, 20, 36].map((h, i) => (
                  <span
                    key={i}
                    style={{ height: `${h}px` }}
                    className="w-2 rounded-t-sm bg-brand-teal"
                  />
                ))}
              </div>
              <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-teal-100/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-brand-teal">
                    College &amp; Management
                  </span>
                  <span className="rounded-full bg-brand-teal/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-teal transition-colors group-hover:bg-brand-teal group-hover:text-white">
                    Placement Cell
                  </span>
                </div>
                <h3 className="mt-2 text-xl font-extrabold text-slate-900">Placement Suite</h3>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-slate-900">$99</span>
                  <span className="text-xs font-medium text-slate-500">/ month · up to 100 seats</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Dedicated cohort room for faculty and placement cells to verify skills and shortlist candidates fast.
                </p>

                <ul className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-xs text-slate-700">
                  {[
                    'Automated 4-platform tracking (GitHub, LeetCode, Codeforces, HackerRank)',
                    'GitHub-verified Resume Proof Scores & Student Profiles',
                    'Class Analytics leaderboards & cross-platform score trends',
                    'Automated >7d inactivity alerts & 1-click CSV shortlist export',
                  ].map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal transition-transform duration-200 group-hover:scale-110" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative z-10 mt-7 space-y-2">
                <Button
                  variant="outline"
                  disabled={loadingDemo !== null}
                  onClick={() => handleDemoLogin('teacher')}
                  className="h-11 w-full rounded-full border-brand-teal bg-teal-50/40 font-semibold text-brand-obsidian shadow-sm transition-all hover:bg-brand-teal hover:text-white"
                >
                  <span>{loadingDemo === 'teacher' ? 'Signing in...' : 'Try Placement Demo'}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </Button>
                <p className="text-center text-[11px] text-slate-500">
                  Explore the full faculty &amp; placement room workspace
                </p>
              </div>
            </motion.div>
          </div>
        </section>
        </div>
      </main>
    </div>
  )
}
