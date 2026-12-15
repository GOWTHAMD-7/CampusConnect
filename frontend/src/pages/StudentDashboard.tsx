import { useNavigate } from 'react-router-dom'
import { ArrowRight, Code2, FileCheck2, Mic, Upload } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'

const CARDS = [
  {
    path: '/social-media',
    icon: Code2,
    badge: '4 Platforms',
    color: 'text-brand-teal bg-brand-teal/10 border-brand-teal/20',
    title: 'Online Coding Platforms',
    desc: 'Connect and sync GitHub, LeetCode, Codeforces, and HackerRank stats.',
  },
  {
    path: '/resume-bot',
    icon: FileCheck2,
    badge: 'GitHub Proof',
    color: 'text-brand-coral bg-brand-coral/10 border-brand-coral/20',
    title: 'Resume & Role-Fit Bot',
    desc: 'Upload your PDF resume for role matching and automated GitHub repo audit.',
  },
  {
    path: '/voice-interview',
    icon: Mic,
    badge: 'Voice AI',
    color: 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20',
    title: 'AI Voice Mock Interview',
    desc: 'Practice spoken technical interviews tailored to your resume and coding stats.',
  },
  {
    path: '/content-upload',
    icon: Upload,
    badge: 'Gemini AI',
    color: 'text-amber-600 bg-amber-500/10 border-amber-500/20',
    title: 'Project Upload & AI Coach',
    desc: 'Submit projects and generate high-impact LinkedIn launch suggestions.',
  },
]

export default function StudentDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  return (
    <AppShell
      title={`Welcome, ${user?.display_name || user?.username}`}
      subtitle="Manage your coding profiles, verify your resume, and practice voice interviews."
    >
      <div className="space-y-6">
        <Card className="border-none bg-gradient-to-r from-[#0F1429] via-[#151D3B] to-[#0E262C] text-white shadow-lg">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="teal" className="border-brand-teal/40 bg-brand-teal/20 text-teal-200">
                Student Readiness Hub
              </Badge>
              {user?.roll_number && (
                <span className="text-xs font-semibold text-slate-300">Roll: {user.roll_number}</span>
              )}
            </div>
            <CardTitle className="pt-2 text-2xl text-white">
              Build verifiable proof for placements
            </CardTitle>
            <CardDescription className="max-w-2xl text-slate-300">
              Sync your coding profiles, audit your resume against live GitHub repos, and sharpen
              your answers with the Voice AI Interviewer.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          {CARDS.map((c) => {
            const Icon = c.icon
            return (
              <Card
                key={c.path}
                onClick={() => navigate(c.path)}
                className="group cursor-pointer transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${c.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <Badge variant="secondary">{c.badge}</Badge>
                  </div>
                  <CardTitle className="pt-3 text-lg">{c.title}</CardTitle>
                  <CardDescription>{c.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-primary group-hover:underline">
                    Open tool <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
