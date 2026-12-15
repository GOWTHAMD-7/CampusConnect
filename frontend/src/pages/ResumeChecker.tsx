import { useState, useEffect, FormEvent } from 'react'
import { ExternalLink, FileCheck2, Send, ShieldCheck } from 'lucide-react'
import { apiFetch, readApiError } from '@/api/client'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/context/AuthContext'

interface RoleRecommendation {
  role: string
  match_score: number
  reasoning: string
}

interface ProjectVerification {
  project_title: string
  status: 'verified' | 'unverified' | 'mismatch'
  matched_repo: string | null
  repo_url: string | null
  reason: string
}

interface ResumeAnalysis {
  username: string
  original_filename: string
  file_size: number
  target_role: string | null
  summary: string
  key_skills: string[]
  recommended_roles: RoleRecommendation[]
  project_verifications: ProjectVerification[]
  skill_gaps: string[]
  improved_bullets: string[]
  proof_score: number
  analysis_mode: string
  uploaded_at: string
}

interface ChatMessage {
  sender: 'user' | 'bot'
  text: string
}

const VERIFY_BADGE: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' }> = {
  verified: { label: 'Verified on GitHub', variant: 'success' },
  unverified: { label: 'Unverified / Private', variant: 'warning' },
  mismatch: { label: 'Tech / Link Mismatch', variant: 'destructive' },
}

export default function ResumeChecker() {
  const { user } = useAuth()
  const [resumeFile, setResumeFile] = useState<File | null>(null)
  const [targetRole, setTargetRole] = useState('')
  const [analysis, setAnalysis] = useState<ResumeAnalysis | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [chatInput, setChatInput] = useState('')
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [isChatting, setIsChatting] = useState(false)

  useEffect(() => {
    const loadExisting = async () => {
      try {
        setIsLoading(true)
        const res = await apiFetch('/api/resume/my')
        if (res.ok) setAnalysis(await res.json())
      } catch {
        // ignore if none uploaded yet
      } finally {
        setIsLoading(false)
      }
    }
    loadExisting()
  }, [])

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault()
    if (!resumeFile) {
      setError('Please select a PDF resume first.')
      return
    }
    setIsUploading(true)
    setError(null)
    try {
      const formData = new FormData()
      formData.append('file', resumeFile)
      if (targetRole.trim()) formData.append('target_role', targetRole.trim())

      const res = await apiFetch('/api/resume/upload', { method: 'POST', body: formData })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to analyze resume'))

      const data = (await res.json()) as ResumeAnalysis
      setAnalysis(data)
      setResumeFile(null)
      setChatMessages([
        {
          sender: 'bot',
          text: `Analyzed "${data.original_filename}" (Proof Score: ${data.proof_score}/100). Ask me how to tailor bullets, close gaps, or prep for ${data.recommended_roles[0]?.role || 'your target role'}.`,
        },
      ])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setIsUploading(false)
    }
  }

  const handleViewPdf = async () => {
    if (!user?.username) return
    try {
      const res = await apiFetch(`/api/resume/${user.username}/file`)
      if (!res.ok) throw new Error(await readApiError(res, 'Could not open PDF'))
      const blob = await res.blob()
      window.open(URL.createObjectURL(blob), '_blank', 'noopener,noreferrer')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open PDF')
    }
  }

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault()
    const question = chatInput.trim()
    if (!question || isChatting) return

    setChatMessages((prev) => [...prev, { sender: 'user', text: question }])
    setChatInput('')
    setIsChatting(true)

    try {
      const res = await apiFetch('/api/resume/chat', {
        method: 'POST',
        body: JSON.stringify({ question, target_role: targetRole.trim() || undefined }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Chat request failed'))
      const data = await res.json()
      setChatMessages((prev) => [...prev, { sender: 'bot', text: data.answer }])
    } catch (err) {
      setChatMessages((prev) => [
        ...prev,
        { sender: 'bot', text: err instanceof Error ? err.message : 'Error responding' },
      ])
    } finally {
      setIsChatting(false)
    }
  }

  return (
    <AppShell
      title="Resume Checker & Role-Fit Bot"
      subtitle="Cross-verifies your PDF resume against GitHub, LeetCode, HackerRank & Codeforces."
      actions={
        analysis ? (
          <Button variant="outline" size="sm" onClick={handleViewPdf}>
            <ExternalLink className="h-4 w-4" />
            View PDF
          </Button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        {user?.is_demo && (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            Demo Sandbox &mdash; Uploading a PDF runs live verification and role-fit analysis in this session without overwriting the seeded portfolio.
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck2 className="h-5 w-5 text-brand-teal" />
              Upload Latest Resume (PDF, max 5 MB)
            </CardTitle>
            <CardDescription>
              Saved to your profile so faculty mentors can inspect your key knowledge, role fit, and PDF.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".pdf"
                onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                className="text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-foreground hover:file:bg-secondary/80"
              />
              <Input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Optional target role (e.g. Backend Engineer)"
                className="flex-1 min-w-[220px]"
              />
              <Button type="submit" variant="coral" disabled={isUploading || !resumeFile}>
                {isUploading ? 'Analyzing & Verifying...' : analysis ? 'Replace & Re-Analyze' : 'Analyze Resume'}
              </Button>
            </form>

            {error && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="py-12 text-center text-sm text-muted-foreground">Loading saved resume analysis...</div>
        ) : analysis ? (
          <>
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Profile Summary</CardTitle>
                    <Badge variant="teal">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Proof Score: {analysis.proof_score}/100
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">{analysis.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    File: <span className="font-semibold text-foreground">{analysis.original_filename}</span> &bull;{' '}
                    Updated {new Date(analysis.uploaded_at).toLocaleString()}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.key_skills.map((skill, idx) => (
                      <Badge key={idx} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Top Suitable Roles</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analysis.recommended_roles.map((r, idx) => (
                    <div key={idx} className="rounded-lg border border-border bg-secondary/40 p-3">
                      <div className="flex items-center justify-between text-sm font-bold">
                        <span>{r.role}</span>
                        <span className="text-brand-teal">{r.match_score}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div className="h-full rounded-full bg-brand-teal" style={{ width: `${r.match_score}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">{r.reasoning}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle>GitHub Project Verification (Advisory Audit)</CardTitle>
                <CardDescription>
                  Verifies public repo links and connected GitHub projects without blocking private/internship work.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {analysis.project_verifications.map((pv, idx) => {
                  const meta = VERIFY_BADGE[pv.status] || VERIFY_BADGE.unverified
                  return (
                    <div key={idx} className="rounded-xl border border-border bg-secondary/30 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm">{pv.project_title}</strong>
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">{pv.reason}</p>
                      {pv.repo_url && (
                        <a
                          href={pv.repo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-teal hover:underline"
                        >
                          {pv.matched_repo || pv.repo_url}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )
                })}
              </CardContent>
            </Card>

            <div className="grid gap-5 md:grid-cols-2">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Gaps &amp; Mismatches</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                    {analysis.skill_gaps.map((g, idx) => (
                      <li key={idx}>{g}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Suggested Bullet Upgrades</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                    {analysis.improved_bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Ask the Resume Coach Bot</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {chatMessages.length > 0 && (
                  <div className="flex max-h-64 flex-col gap-2.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-3">
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm ${
                          msg.sender === 'user'
                            ? 'self-end bg-primary text-primary-foreground'
                            : 'self-start border border-border bg-card text-foreground'
                        }`}
                      >
                        {msg.text}
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={handleSendChat} className="flex gap-2">
                  <Input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="e.g., Rewrite my top project bullet for a Backend Intern role..."
                  />
                  <Button type="submit" variant="teal" disabled={isChatting || !chatInput.trim()}>
                    <Send className="h-4 w-4" />
                    {isChatting ? 'Thinking...' : 'Ask'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </AppShell>
  )
}
