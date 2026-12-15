import { useState, useEffect, FormEvent } from 'react'
import { FileText, Sparkles, Upload } from 'lucide-react'
import { apiFetch, readApiError } from '@/api/client'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

interface SavedSubmission {
  id: number
  title: string
  upload_method: string
  pdf_filename?: string | null
  created_at: string
}

interface AISuggestions {
  caption: string
  hashtags: string[]
  taggingSuggestions: {
    companies: string[]
    ministries: string[]
    influencers: string[]
  }
  reachTips: string[]
  mediaRecommendations: {
    images: string[]
    videos: string[]
  }
  postingStrategy: string
}

export default function ContentUpload() {
  const [uploadMethod, setUploadMethod] = useState<'text' | 'pdf'>('text')
  const [projectTitle, setProjectTitle] = useState('')
  const [projectDescription, setProjectDescription] = useState('')
  const [projectPDF, setProjectPDF] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestions | null>(null)
  const [isGeneratingAI, setIsGeneratingAI] = useState(false)
  const [submissions, setSubmissions] = useState<SavedSubmission[]>([])

  const loadMySubmissions = async () => {
    try {
      const res = await apiFetch('/api/submissions/my')
      if (res.ok) setSubmissions(await res.json())
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    loadMySubmissions()
  }, [])

  const generateAISuggestions = async () => {
    if (uploadMethod === 'text' && (!projectTitle.trim() || !projectDescription.trim())) {
      alert('Please enter project title and description first')
      return
    }
    if (uploadMethod === 'pdf' && !projectPDF) {
      alert('Please upload a PDF file first')
      return
    }

    setIsGeneratingAI(true)
    setAiSuggestions(null)
    try {
      let response: Response
      if (uploadMethod === 'text') {
        response = await apiFetch('/api/ai/generate-linkedin-suggestions', {
          method: 'POST',
          body: JSON.stringify({
            project_title: projectTitle,
            project_description: projectDescription,
          }),
        })
      } else {
        const formData = new FormData()
        if (projectPDF) formData.append('file', projectPDF)
        response = await apiFetch('/api/ai/generate-linkedin-suggestions-from-pdf', {
          method: 'POST',
          body: formData,
        })
      }

      if (!response.ok) throw new Error(await readApiError(response, 'Failed to generate AI suggestions'))
      const data = await response.json()
      setAiSuggestions({
        caption: data.caption,
        hashtags: data.hashtags,
        taggingSuggestions: data.tagging_suggestions,
        reachTips: data.reach_tips,
        mediaRecommendations: data.media_recommendations,
        postingStrategy: data.posting_strategy,
      })
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to generate AI suggestions')
    } finally {
      setIsGeneratingAI(false)
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (uploadMethod === 'text' && (!projectTitle.trim() || !projectDescription.trim())) {
      alert('Please enter project title and description')
      return
    }
    if (uploadMethod === 'pdf' && !projectPDF) {
      alert('Please upload a project PDF')
      return
    }

    setIsSubmitting(true)
    setSubmitStatus('idle')
    try {
      const derivedTitle =
        uploadMethod === 'text'
          ? projectTitle.trim()
          : projectPDF?.name.replace(/\.pdf$/i, '') || 'PDF Project Submission'

      const res = await apiFetch('/api/submissions', {
        method: 'POST',
        body: JSON.stringify({
          title: derivedTitle,
          description: uploadMethod === 'text' ? projectDescription.trim() : null,
          upload_method: uploadMethod,
          pdf_filename: projectPDF?.name || null,
          ai_caption: aiSuggestions?.caption || null,
          ai_posting_strategy: aiSuggestions?.postingStrategy || null,
        }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to save submission'))

      setSubmitStatus('success')
      await loadMySubmissions()
      setTimeout(() => {
        setProjectTitle('')
        setProjectDescription('')
        setProjectPDF(null)
        setAiSuggestions(null)
        setSubmitStatus('idle')
      }, 2000)
    } catch {
      setSubmitStatus('error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AppShell
      title="Project Upload & LinkedIn AI Coach"
      subtitle="Submit project details or a PDF to persist your work and generate LinkedIn launch strategies."
    >
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Submit Project</CardTitle>
            <CardDescription>Choose text entry or PDF extraction, then generate AI suggestions before saving.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setUploadMethod('text')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                    uploadMethod === 'text' ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary/50'
                  }`}
                >
                  <FileText className="h-5 w-5 text-brand-teal" />
                  <div>
                    <div className="text-sm font-bold">Enter as Text</div>
                    <div className="text-xs text-muted-foreground">Type title and description</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setUploadMethod('pdf')}
                  className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
                    uploadMethod === 'pdf' ? 'border-primary bg-primary/5' : 'border-border hover:bg-secondary/50'
                  }`}
                >
                  <Upload className="h-5 w-5 text-brand-coral" />
                  <div>
                    <div className="text-sm font-bold">Upload PDF</div>
                    <div className="text-xs text-muted-foreground">Extract details from project PDF</div>
                  </div>
                </button>
              </div>

              {uploadMethod === 'text' ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Project Title</label>
                    <Input
                      value={projectTitle}
                      onChange={(e) => setProjectTitle(e.target.value)}
                      placeholder="Enter project title"
                      maxLength={100}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Project Description</label>
                    <Textarea
                      rows={6}
                      value={projectDescription}
                      onChange={(e) => setProjectDescription(e.target.value)}
                      placeholder="Describe technologies, architecture, and measurable outcomes..."
                      maxLength={2000}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-secondary/30 p-6 text-center space-y-2">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) => setProjectPDF(e.target.files?.[0] || null)}
                    className="text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-primary-foreground"
                  />
                  {projectPDF && (
                    <p className="text-xs font-semibold text-foreground">Selected: {projectPDF.name}</p>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="teal" onClick={generateAISuggestions} disabled={isGeneratingAI}>
                  <Sparkles className="h-4 w-4" />
                  {isGeneratingAI ? 'Generating AI Strategy...' : 'Generate LinkedIn AI Tips'}
                </Button>
                <Button type="submit" variant="coral" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Submission'}
                </Button>
              </div>

              {submitStatus === 'success' && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-700">
                  Project saved to your profile!
                </div>
              )}
              {submitStatus === 'error' && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-medium text-red-600">
                  Upload failed. Please try again.
                </div>
              )}
            </form>
          </CardContent>
        </Card>

        {aiSuggestions && (
          <Card>
            <CardHeader>
              <CardTitle>AI LinkedIn Launch Strategy</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-xl border border-border bg-secondary/40 p-4">
                <div className="mb-1 text-xs font-bold uppercase text-muted-foreground">Recommended Caption</div>
                <p className="whitespace-pre-wrap text-sm">{aiSuggestions.caption}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {aiSuggestions.hashtags.map((tag, i) => (
                  <Badge key={i} variant="teal">
                    {tag.startsWith('#') ? tag : `#${tag}`}
                  </Badge>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-border p-4">
                  <h4 className="mb-2 text-sm font-bold">Reach Tips</h4>
                  <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                    {aiSuggestions.reachTips.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-border p-4">
                  <h4 className="mb-2 text-sm font-bold">Posting Strategy</h4>
                  <p className="text-xs leading-relaxed text-muted-foreground">{aiSuggestions.postingStrategy}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {submissions.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Recent Submissions ({submissions.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {submissions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 px-4 py-3"
                >
                  <div>
                    <div className="text-sm font-bold">{item.title}</div>
                    <div className="text-xs text-muted-foreground">
                      Method: {item.upload_method.toUpperCase()}
                      {item.pdf_filename ? ` (${item.pdf_filename})` : ''}
                    </div>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Saved'}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  )
}
