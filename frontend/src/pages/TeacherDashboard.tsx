import { useNavigate } from 'react-router-dom'
import { ArrowRight, Award, BarChart3, Bell } from 'lucide-react'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/context/AuthContext'

const TEACHER_CARDS = [
  {
    path: '/student-achievements',
    icon: Award,
    badge: 'Profiles + PDFs',
    color: 'text-brand-teal bg-brand-teal/10 border-brand-teal/20',
    title: 'Student Profiles',
    desc: 'Filter students by skills or roles, inspect coding stats, resumes, and interview scores.',
  },
  {
    path: '/student-segmentation',
    icon: BarChart3,
    badge: 'Live Stats',
    color: 'text-brand-coral bg-brand-coral/10 border-brand-coral/20',
    title: 'Class Analytics',
    desc: 'View live coding leaderboards and explore uploaded student dataset insights.',
  },
  {
    path: '/alert-management',
    icon: Bell,
    badge: 'Auto-Scan',
    color: 'text-amber-600 bg-amber-500/10 border-amber-500/20',
    title: 'Alert Management',
    desc: 'Scan for inactive or unlinked students and resolve interventions.',
  },
]

export default function TeacherDashboard() {
  const navigate = useNavigate()
  const { user } = useAuth()

  return (
    <AppShell
      title={`Welcome, ${user?.display_name || 'Faculty Coordinator'}`}
      subtitle="Monitor cohort coding performance, placement readiness, and student alerts."
    >
      <div className="space-y-6">
        <Card className="border-none bg-gradient-to-r from-[#0F1429] via-[#151D3B] to-[#0E262C] text-white shadow-lg">
          <CardHeader>
            <Badge variant="coral" className="w-fit border-brand-coral/40 bg-brand-coral/20 text-red-200">
              Faculty &amp; Placement Cell
            </Badge>
            <CardTitle className="pt-2 text-2xl text-white">
              Real-time student readiness at a glance
            </CardTitle>
            <CardDescription className="max-w-2xl text-slate-300">
              Review connected coding profiles, inspect verified resumes &amp; mock interview
              scorecards, and manage inactivity alerts across your cohort.
            </CardDescription>
          </CardHeader>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          {TEACHER_CARDS.map((c) => {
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
                    Open module <ArrowRight className="h-3.5 w-3.5" />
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
