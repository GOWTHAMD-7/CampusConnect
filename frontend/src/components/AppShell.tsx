import { ReactNode, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Award,
  BarChart3,
  Bell,
  Code2,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  Mic,
  Upload,
  X,
} from 'lucide-react'
import BrandLogo from '@/components/BrandLogo'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface AppShellProps {
  title: string
  subtitle?: string
  actions?: ReactNode
  children: ReactNode
}

export default function AppShell({ title, subtitle, actions, children }: AppShellProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)

  const navItems =
    user?.role === 'TEACHER'
      ? [
          { label: 'Overview', path: '/teacher', icon: LayoutDashboard },
          { label: 'Student Profiles', path: '/student-achievements', icon: Award },
          { label: 'Class Analytics', path: '/student-segmentation', icon: BarChart3 },
          { label: 'Alert Management', path: '/alert-management', icon: Bell },
        ]
      : [
          { label: 'Overview', path: '/student', icon: LayoutDashboard },
          { label: 'Coding Platforms', path: '/social-media', icon: Code2 },
          { label: 'Resume & Role Bot', path: '/resume-bot', icon: FileCheck2 },
          { label: 'Voice AI Interview', path: '/voice-interview', icon: Mic },
          { label: 'Project AI Coach', path: '/content-upload', icon: Upload },
        ]

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-secondary"
        >
          <BrandLogo size={34} />
          <div>
            <div className="text-base font-extrabold tracking-tight text-foreground">CampusConnect AI</div>
            <div className="text-[11px] font-medium text-muted-foreground">
              {user?.role === 'TEACHER' ? 'Faculty Workspace' : 'Student Workspace'}
            </div>
          </div>
        </button>

        <nav>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active = location.pathname === item.path
              return (
                <li key={item.path} className={cn(!active && 'wavy-menu-item')}>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false)
                      navigate(item.path)
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className={cn(!active && 'wavy-menu-link')}>{item.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
      </div>

      <div className="space-y-3 border-t border-border pt-4">
        <div className="rounded-lg bg-secondary/70 px-3 py-2.5">
          <div className="truncate text-xs font-bold text-foreground">{user?.display_name}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            @{user?.username} {user?.roll_number ? `• ${user.roll_number}` : ''}
          </div>
        </div>
        <Button variant="outline" size="sm" className="w-full justify-start" onClick={handleLogout}>
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-border bg-card sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 bg-card h-full border-r border-border shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-muted-foreground hover:bg-secondary"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-border p-2 text-muted-foreground hover:bg-secondary lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg sm:text-xl font-bold tracking-tight">{title}</h1>
                {subtitle && <p className="truncate text-xs sm:text-sm text-muted-foreground">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  )
}
