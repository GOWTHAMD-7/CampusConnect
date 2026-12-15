import { useState, useEffect, FormEvent } from 'react'
import { ExternalLink, Link2, RefreshCw, Trash2, X } from 'lucide-react'
import { apiFetch, readApiError } from '@/api/client'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'

interface LeetCodeProfile {
  leetcode_username: string
  profile_url: string
  real_name: string | null
  ranking: number | null
  total_solved: number
  easy_solved: number
  medium_solved: number
  hard_solved: number
  current_streak: number
  max_streak: number
  total_active_days: number
  contest_rating: number | null
  contests_attended: number
  last_updated: string
}

interface GitHubProfile {
  github_username: string
  profile_url: string
  name: string | null
  bio: string | null
  public_repos: number
  followers: number
  following: number
  total_stars: number
  total_forks: number
  top_languages: string[]
  last_updated: string
}

interface HackerRankProfile {
  hackerrank_username: string
  profile_url: string
  level: number
  total_score: number
  total_badges: number
  python_score: number
  java_score: number
  problem_solving_score: number
  python_stars: number
  java_stars: number
  problem_solving_stars: number
  sql_stars: number
  last_updated: string
}

interface CodeforcesProfile {
  codeforces_username: string
  profile_url: string
  rank: string
  max_rank: string
  rating: number
  max_rating: number
  problems_solved: number
  contests_attended: number
  last_updated: string
}

type PlatformKey = 'leetcode' | 'github' | 'hackerrank' | 'codeforces'

const MODAL_META: Record<PlatformKey, { title: string; placeholder: string; hint: string }> = {
  leetcode: {
    title: 'Connect LeetCode Account',
    placeholder: 'https://leetcode.com/u/username or username',
    hint: 'Example: https://leetcode.com/u/john_doe/ or john_doe',
  },
  github: {
    title: 'Connect GitHub Account',
    placeholder: 'https://github.com/username or username',
    hint: 'Example: https://github.com/torvalds or torvalds',
  },
  hackerrank: {
    title: 'Connect HackerRank Account',
    placeholder: 'https://www.hackerrank.com/profile/username or username',
    hint: 'Example: https://www.hackerrank.com/profile/john_doe or john_doe',
  },
  codeforces: {
    title: 'Connect Codeforces Account',
    placeholder: 'https://codeforces.com/profile/handle or handle',
    hint: 'Example: https://codeforces.com/profile/tourist or tourist',
  },
}

export default function SocialMedia() {
  const { user } = useAuth()
  const username = user?.username || 'student'

  const [leetcodeProfile, setLeetcodeProfile] = useState<LeetCodeProfile | null>(null)
  const [githubProfile, setGithubProfile] = useState<GitHubProfile | null>(null)
  const [hackerrankProfile, setHackerrankProfile] = useState<HackerRankProfile | null>(null)
  const [codeforcesProfile, setCodeforcesProfile] = useState<CodeforcesProfile | null>(null)

  const [loadingMap, setLoadingMap] = useState<Record<PlatformKey, boolean>>({
    leetcode: true,
    github: true,
    hackerrank: true,
    codeforces: true,
  })
  const [expanded, setExpanded] = useState<Record<PlatformKey, boolean>>({
    leetcode: false,
    github: false,
    hackerrank: false,
    codeforces: false,
  })

  const [activeModal, setActiveModal] = useState<PlatformKey | null>(null)
  const [modalUrl, setModalUrl] = useState('')
  const [modalError, setModalError] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [cacheNotice, setCacheNotice] = useState<string | null>(null)

  const fetchOne = async (platform: PlatformKey) => {
    try {
      setLoadingMap((p) => ({ ...p, [platform]: true }))
      const res = await apiFetch(`/api/${platform}/profile/${username}`)
      const data = res.ok ? await res.json() : null
      if (platform === 'leetcode') setLeetcodeProfile(data)
      if (platform === 'github') setGithubProfile(data)
      if (platform === 'hackerrank') setHackerrankProfile(data)
      if (platform === 'codeforces') setCodeforcesProfile(data)
    } catch {
      // ignore
    } finally {
      setLoadingMap((p) => ({ ...p, [platform]: false }))
    }
  }

  useEffect(() => {
    fetchOne('leetcode')
    fetchOne('github')
    fetchOne('hackerrank')
    fetchOne('codeforces')
  }, [])

  const handleConnectSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeModal || !modalUrl.trim()) return
    setIsBusy(true)
    setModalError('')
    try {
      const res = await apiFetch(`/api/${activeModal}/connect`, {
        method: 'POST',
        body: JSON.stringify({ username, profile_url: modalUrl.trim() }),
      })
      if (!res.ok) {
        throw new Error(await readApiError(res, `Failed to connect ${activeModal}`))
      }
      const data = await res.json()
      if (activeModal === 'leetcode') setLeetcodeProfile(data)
      if (activeModal === 'github') setGithubProfile(data)
      if (activeModal === 'hackerrank') setHackerrankProfile(data)
      if (activeModal === 'codeforces') setCodeforcesProfile(data)
      setActiveModal(null)
      setModalUrl('')
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Connection failed')
    } finally {
      setIsBusy(false)
    }
  }

  const getProfileUrl = (platform: PlatformKey): string | undefined => {
    if (platform === 'leetcode') return leetcodeProfile?.profile_url
    if (platform === 'github') return githubProfile?.profile_url
    if (platform === 'hackerrank') return hackerrankProfile?.profile_url
    return codeforcesProfile?.profile_url
  }

  const handleRefresh = async (platform: PlatformKey, label: string) => {
    setIsBusy(true)
    setCacheNotice(null)
    try {
      if (user?.is_demo) {
        const currentUrl = getProfileUrl(platform)
        if (!currentUrl) {
          setCacheNotice(`${label}: Connect a profile URL first to preview live stats.`)
          return
        }
        const res = await apiFetch(`/api/${platform}/connect`, {
          method: 'POST',
          body: JSON.stringify({ username, profile_url: currentUrl }),
        })
        if (res.ok) {
          const data = await res.json()
          if (platform === 'leetcode') setLeetcodeProfile(data)
          if (platform === 'github') setGithubProfile(data)
          if (platform === 'hackerrank') setHackerrankProfile(data)
          if (platform === 'codeforces') setCodeforcesProfile(data)
          setCacheNotice(`${label}: Live preview refreshed in this browser session (resets on reload).`)
        } else {
          setCacheNotice(await readApiError(res, `Failed to refresh ${label}`))
        }
        return
      }

      const res = await apiFetch(`/api/${platform}/update/${username}`, { method: 'PUT' })
      if (res.ok) {
        const result = await res.json()
        if (result.cached) {
          setCacheNotice(`${label}: ${result.message}`)
        }
        await fetchOne(platform)
      }
    } catch {
      setCacheNotice(`Failed to refresh ${label}`)
    } finally {
      setIsBusy(false)
    }
  }

  const handleDisconnect = async (platform: PlatformKey, label: string) => {
    if (!confirm(`Disconnect your ${label} account?`)) return
    try {
      const res = await apiFetch(`/api/${platform}/disconnect/${username}`, { method: 'DELETE' })
      if (res.ok) {
        if (platform === 'leetcode') setLeetcodeProfile(null)
        if (platform === 'github') setGithubProfile(null)
        if (platform === 'hackerrank') setHackerrankProfile(null)
        if (platform === 'codeforces') setCodeforcesProfile(null)
      }
    } catch {
      alert(`Failed to disconnect ${label}`)
    }
  }

  const openModal = (platform: PlatformKey) => {
    setActiveModal(platform)
    setModalUrl('')
    setModalError('')
  }

  const toggleExpand = (platform: PlatformKey) => {
    setExpanded((p) => ({ ...p, [platform]: !p[platform] }))
  }

  return (
    <AppShell
      title="Online Coding Platforms"
      subtitle="Link your handles to track live stats, verify resume repos, and avoid rate limits."
    >
      <div className="space-y-5">
        {user?.is_demo && (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            Demo Sandbox &mdash; Disconnect any seeded handle or paste your own profile URL to preview live scraping. Changes stay in this browser session and reset on page refresh.
          </div>
        )}

        {cacheNotice && (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-brand-teal/40 bg-brand-teal/10 px-4 py-3 text-sm font-medium text-foreground">
            <span>{cacheNotice}</span>
            <button type="button" onClick={() => setCacheNotice(null)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {/* LeetCode */}
          <PlatformCard
            title="LeetCode"
            badgeText={leetcodeProfile ? `@${leetcodeProfile.leetcode_username}` : 'Not Connected'}
            badgeColor={leetcodeProfile ? 'success' : 'secondary'}
            iconBg="bg-amber-500 text-white"
            iconText="LC"
            description="Track problem counts by difficulty, active streaks, and contest ratings."
            loading={loadingMap.leetcode}
            connected={Boolean(leetcodeProfile)}
            expanded={expanded.leetcode}
            onToggleExpand={() => toggleExpand('leetcode')}
            onConnect={() => openModal('leetcode')}
            onRefresh={() => handleRefresh('leetcode', 'LeetCode')}
            onDisconnect={() => handleDisconnect('leetcode', 'LeetCode')}
            busy={isBusy}
            profileUrl={leetcodeProfile?.profile_url}
            lastUpdated={leetcodeProfile?.last_updated}
            primaryStats={
              leetcodeProfile
                ? [
                    { label: 'Total Solved', value: leetcodeProfile.total_solved },
                    { label: 'Ranking', value: leetcodeProfile.ranking?.toLocaleString() || 'N/A' },
                  ]
                : [
                    { label: 'Total Solved', value: '-' },
                    { label: 'Ranking', value: '-' },
                  ]
            }
            detailStats={
              leetcodeProfile
                ? [
                    { label: 'Easy', value: leetcodeProfile.easy_solved },
                    { label: 'Medium', value: leetcodeProfile.medium_solved },
                    { label: 'Hard', value: leetcodeProfile.hard_solved },
                    { label: 'Current Streak', value: `${leetcodeProfile.current_streak}d` },
                    { label: 'Max Streak', value: `${leetcodeProfile.max_streak}d` },
                    { label: 'Contest Rating', value: leetcodeProfile.contest_rating ?? 'N/A' },
                  ]
                : []
            }
          />

          {/* GitHub */}
          <PlatformCard
            title="GitHub"
            badgeText={githubProfile ? `@${githubProfile.github_username}` : 'Not Connected'}
            badgeColor={githubProfile ? 'success' : 'secondary'}
            iconBg="bg-slate-900 text-white"
            iconText="GH"
            description="Sync public repos, stars, forks, and top languages for automated resume audit."
            loading={loadingMap.github}
            connected={Boolean(githubProfile)}
            expanded={expanded.github}
            onToggleExpand={() => toggleExpand('github')}
            onConnect={() => openModal('github')}
            onRefresh={() => handleRefresh('github', 'GitHub')}
            onDisconnect={() => handleDisconnect('github', 'GitHub')}
            busy={isBusy}
            profileUrl={githubProfile?.profile_url}
            lastUpdated={githubProfile?.last_updated}
            primaryStats={
              githubProfile
                ? [
                    { label: 'Public Repos', value: githubProfile.public_repos },
                    { label: 'Total Stars', value: githubProfile.total_stars },
                  ]
                : [
                    { label: 'Public Repos', value: '-' },
                    { label: 'Total Stars', value: '-' },
                  ]
            }
            detailStats={
              githubProfile
                ? [
                    { label: 'Total Forks', value: githubProfile.total_forks },
                    { label: 'Followers', value: githubProfile.followers },
                    { label: 'Following', value: githubProfile.following },
                    { label: 'Top Languages', value: githubProfile.top_languages.join(', ') || 'N/A' },
                  ]
                : []
            }
          />

          {/* HackerRank */}
          <PlatformCard
            title="HackerRank"
            badgeText={hackerrankProfile ? `@${hackerrankProfile.hackerrank_username}` : 'Not Connected'}
            badgeColor={hackerrankProfile ? 'success' : 'secondary'}
            iconBg="bg-emerald-600 text-white"
            iconText="HR"
            description="Showcase domain scores, skill stars (Python, Java, SQL), and badges."
            loading={loadingMap.hackerrank}
            connected={Boolean(hackerrankProfile)}
            expanded={expanded.hackerrank}
            onToggleExpand={() => toggleExpand('hackerrank')}
            onConnect={() => openModal('hackerrank')}
            onRefresh={() => handleRefresh('hackerrank', 'HackerRank')}
            onDisconnect={() => handleDisconnect('hackerrank', 'HackerRank')}
            busy={isBusy}
            profileUrl={hackerrankProfile?.profile_url}
            lastUpdated={hackerrankProfile?.last_updated}
            primaryStats={
              hackerrankProfile
                ? [
                    { label: 'Total Score', value: hackerrankProfile.total_score.toFixed(0) },
                    { label: 'Badges', value: hackerrankProfile.total_badges },
                  ]
                : [
                    { label: 'Total Score', value: '-' },
                    { label: 'Badges', value: '-' },
                  ]
            }
            detailStats={
              hackerrankProfile
                ? [
                    { label: 'Level', value: hackerrankProfile.level },
                    { label: 'Python Stars', value: hackerrankProfile.python_stars },
                    { label: 'Java Stars', value: hackerrankProfile.java_stars },
                    { label: 'Problem Solving', value: hackerrankProfile.problem_solving_stars },
                    { label: 'SQL Stars', value: hackerrankProfile.sql_stars },
                  ]
                : []
            }
          />

          {/* Codeforces */}
          <PlatformCard
            title="Codeforces"
            badgeText={codeforcesProfile ? `@${codeforcesProfile.codeforces_username}` : 'Not Connected'}
            badgeColor={codeforcesProfile ? 'success' : 'secondary'}
            iconBg="bg-sky-600 text-white"
            iconText="CF"
            description="Display competitive programming rating, rank, contests attended, and solved count."
            loading={loadingMap.codeforces}
            connected={Boolean(codeforcesProfile)}
            expanded={expanded.codeforces}
            onToggleExpand={() => toggleExpand('codeforces')}
            onConnect={() => openModal('codeforces')}
            onRefresh={() => handleRefresh('codeforces', 'Codeforces')}
            onDisconnect={() => handleDisconnect('codeforces', 'Codeforces')}
            busy={isBusy}
            profileUrl={codeforcesProfile?.profile_url}
            lastUpdated={codeforcesProfile?.last_updated}
            primaryStats={
              codeforcesProfile
                ? [
                    { label: 'Rating', value: codeforcesProfile.rating },
                    { label: 'Rank', value: codeforcesProfile.rank },
                  ]
                : [
                    { label: 'Rating', value: '-' },
                    { label: 'Solved', value: '-' },
                  ]
            }
            detailStats={
              codeforcesProfile
                ? [
                    { label: 'Max Rating', value: codeforcesProfile.max_rating },
                    { label: 'Max Rank', value: codeforcesProfile.max_rank },
                    { label: 'Problems Solved', value: codeforcesProfile.problems_solved },
                    { label: 'Contests', value: codeforcesProfile.contests_attended },
                  ]
                : []
            }
          />
        </div>
      </div>

      {/* Shared Connect Modal */}
      {activeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setActiveModal(null)}
        >
          <Card className="w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle>{MODAL_META[activeModal].title}</CardTitle>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConnectSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Profile URL or Handle</label>
                  <Input
                    value={modalUrl}
                    onChange={(e) => setModalUrl(e.target.value)}
                    placeholder={MODAL_META[activeModal].placeholder}
                    disabled={isBusy}
                    required
                  />
                  <p className="text-xs text-muted-foreground">{MODAL_META[activeModal].hint}</p>
                </div>

                {modalError && (
                  <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
                    {modalError}
                  </div>
                )}

                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setActiveModal(null)} disabled={isBusy}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isBusy || !modalUrl.trim()}>
                    {isBusy ? 'Connecting...' : 'Connect Account'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  )
}

interface PlatformCardProps {
  title: string
  badgeText: string
  badgeColor: 'success' | 'secondary'
  iconBg: string
  iconText: string
  description: string
  loading: boolean
  connected: boolean
  expanded: boolean
  onToggleExpand: () => void
  onConnect: () => void
  onRefresh: () => void
  onDisconnect: () => void
  busy: boolean
  profileUrl?: string
  lastUpdated?: string
  primaryStats: Array<{ label: string; value: string | number }>
  detailStats: Array<{ label: string; value: string | number }>
}

function PlatformCard({
  title,
  badgeText,
  badgeColor,
  iconBg,
  iconText,
  description,
  loading,
  connected,
  expanded,
  onToggleExpand,
  onConnect,
  onRefresh,
  onDisconnect,
  busy,
  profileUrl,
  lastUpdated,
  primaryStats,
  detailStats,
}: PlatformCardProps) {
  return (
    <Card className="flex flex-col justify-between">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-11 w-11 items-center justify-center rounded-xl text-sm font-extrabold ${iconBg}`}>
              {iconText}
            </div>
            <div>
              <CardTitle>{title}</CardTitle>
              <Badge variant={badgeColor} className="mt-1">
                {badgeText}
              </Badge>
            </div>
          </div>
          {connected && profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
            >
              Profile <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
        <CardDescription className="pt-2">{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {loading ? (
          <div className="py-6 text-center text-sm text-muted-foreground">Loading profile...</div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              {primaryStats.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-border bg-secondary/50 p-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {stat.label}
                  </div>
                  <div className="mt-1 text-xl font-extrabold capitalize text-foreground">{stat.value}</div>
                </div>
              ))}
            </div>

            {connected ? (
              <>
                {expanded && detailStats.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    {detailStats.map((d) => (
                      <div key={d.label} className="flex justify-between gap-2">
                        <span className="text-muted-foreground">{d.label}:</span>
                        <span className="font-bold text-foreground capitalize">{d.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={onToggleExpand}>
                    {expanded ? 'Hide Details' : 'More Details'}
                  </Button>
                  <Button type="button" size="sm" variant="teal" onClick={onRefresh} disabled={busy}>
                    <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                  <Button type="button" size="sm" variant="destructive" onClick={onDisconnect}>
                    <Trash2 className="h-3.5 w-3.5" />
                    Disconnect
                  </Button>
                </div>

                {lastUpdated && (
                  <p className="text-[11px] text-muted-foreground">
                    Last synced: {new Date(lastUpdated).toLocaleString()}
                  </p>
                )}
              </>
            ) : (
              <Button type="button" className="w-full" onClick={onConnect}>
                <Link2 className="h-4 w-4" />
                Connect {title}
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
