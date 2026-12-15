import { useState, useEffect, useRef, FormEvent } from 'react'
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react'
import { apiFetch, readApiError } from '@/api/client'
import AppShell from '@/components/AppShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'

interface TranscriptEntry {
  question_no: number
  stage: string
  question: string
  answer: string
  score: number
  feedback: string
}

interface MockInterview {
  id: number
  username: string
  target_role: string
  difficulty: string
  total_questions: number
  current_question_index: number
  status: 'in_progress' | 'completed'
  current_stage: string | null
  current_question: string | null
  transcript: TranscriptEntry[]
  overall_score: number
  technical_score: number
  communication_score: number
  strengths: string[]
  improvements: string[]
  summary: string | null
  analysis_mode: string
  created_at: string
  completed_at: string | null
}

type SpeechRecognitionCtor = new () => {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((event: any) => void) | null
  onerror: ((event: any) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as Record<string, unknown>
  return (win.SpeechRecognition || win.webkitSpeechRecognition || null) as SpeechRecognitionCtor | null
}

export default function VoiceInterview() {
  const { user } = useAuth()
  const [targetRole, setTargetRole] = useState('')
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium')
  const [totalQuestions, setTotalQuestions] = useState(5)

  const [activeInterview, setActiveInterview] = useState<MockInterview | null>(null)
  const [history, setHistory] = useState<MockInterview[]>([])
  const [answerText, setAnswerText] = useState('')
  const [isStarting, setIsStarting] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [voiceEnabled, setVoiceEnabled] = useState(true)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const speechSupported = typeof window !== 'undefined' && getSpeechRecognitionCtor() !== null
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

  const recognitionRef = useRef<InstanceType<SpeechRecognitionCtor> | null>(null)
  const committedTranscriptRef = useRef('')

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [histRes, resumeRes] = await Promise.allSettled([
          apiFetch('/api/interview/my'),
          apiFetch('/api/resume/my'),
        ])
        if (histRes.status === 'fulfilled' && histRes.value.ok) setHistory(await histRes.value.json())
        if (resumeRes.status === 'fulfilled' && resumeRes.value.ok) {
          const r = await resumeRes.value.json()
          const topRole = r?.recommended_roles?.[0]?.role
          if (topRole) setTargetRole(topRole)
        }
      } catch {
        // ignore
      }
    }
    loadInitial()
    return () => {
      stopSpeaking()
      stopListening()
    }
  }, [])

  const speakText = (text: string) => {
    if (!ttsSupported || !voiceEnabled || !text) return
    try {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.onstart = () => setIsSpeaking(true)
      utterance.onend = () => setIsSpeaking(false)
      utterance.onerror = () => setIsSpeaking(false)
      window.speechSynthesis.speak(utterance)
    } catch {
      setIsSpeaking(false)
    }
  }

  const stopSpeaking = () => {
    if (ttsSupported) window.speechSynthesis.cancel()
    setIsSpeaking(false)
  }

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setError('Speech recognition is not supported in this browser. Please type your answer below.')
      return
    }
    stopSpeaking()
    setError(null)
    try {
      const recognition = new Ctor()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'en-US'
      committedTranscriptRef.current = answerText ? answerText.trim() + ' ' : ''

      recognition.onresult = (event: any) => {
        let finalChunk = ''
        let interimChunk = ''
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript
          if (event.results[i].isFinal) finalChunk += transcript + ' '
          else interimChunk += transcript
        }
        if (finalChunk) committedTranscriptRef.current += finalChunk
        setAnswerText((committedTranscriptRef.current + interimChunk).trimStart())
      }
      recognition.onerror = (ev: any) => {
        if (ev?.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
          setError(`Microphone error: ${ev.error}. You can continue typing your answer.`)
        }
        setIsListening(false)
      }
      recognition.onend = () => setIsListening(false)

      recognitionRef.current = recognition
      recognition.start()
      setIsListening(true)
    } catch {
      setError('Could not start microphone. Check browser permissions or type your answer.')
      setIsListening(false)
    }
  }

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
      recognitionRef.current = null
    }
    setIsListening(false)
  }

  const handleStartInterview = async (e: FormEvent) => {
    e.preventDefault()
    setIsStarting(true)
    setError(null)
    stopSpeaking()
    stopListening()
    try {
      const res = await apiFetch('/api/interview/start', {
        method: 'POST',
        body: JSON.stringify({
          target_role: targetRole.trim() || null,
          difficulty,
          total_questions: totalQuestions,
        }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to start mock interview'))
      const data = (await res.json()) as MockInterview
      setActiveInterview(data)
      setAnswerText('')
      if (data.current_question) speakText(data.current_question)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start interview')
    } finally {
      setIsStarting(false)
    }
  }

  const handleSubmitAnswer = async (e: FormEvent) => {
    e.preventDefault()
    if (!activeInterview || !answerText.trim()) return
    stopListening()
    stopSpeaking()
    setIsSubmitting(true)
    setError(null)
    try {
      const res = await apiFetch(`/api/interview/${activeInterview.id}/answer`, {
        method: 'POST',
        body: JSON.stringify({ answer: answerText.trim() }),
      })
      if (!res.ok) throw new Error(await readApiError(res, 'Failed to submit answer'))
      const updated = (await res.json()) as MockInterview
      setActiveInterview(updated)
      setAnswerText('')

      if (updated.status === 'in_progress' && updated.current_question) {
        speakText(updated.current_question)
      } else if (updated.status === 'completed') {
        if (user?.is_demo) {
          setHistory((prev) => [updated, ...prev.filter((item) => item.id !== updated.id)])
        } else {
          const histRes = await apiFetch('/api/interview/my')
          if (histRes.ok) setHistory(await histRes.json())
        }
        if (updated.summary) speakText(`Interview complete. Your overall score is ${updated.overall_score} out of 100.`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit answer')
    } finally {
      setIsSubmitting(false)
    }
  }

  const lastEntry = activeInterview?.transcript?.length
    ? activeInterview.transcript[activeInterview.transcript.length - 1]
    : null

  return (
    <AppShell
      title="AI Voice Mock Interview"
      subtitle="Spoken technical practice grounded in your Resume & GitHub / LeetCode / Codeforces stats."
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            if (voiceEnabled) stopSpeaking()
            setVoiceEnabled(!voiceEnabled)
          }}
        >
          {voiceEnabled ? <Volume2 className="h-4 w-4 text-brand-teal" /> : <VolumeX className="h-4 w-4" />}
          {voiceEnabled ? 'Voice Audio ON' : 'Voice Audio OFF'}
        </Button>
      }
    >
      <div className="space-y-6">
        {user?.is_demo && (
          <div className="rounded-xl border border-amber-300/60 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900">
            Demo Sandbox &mdash; Live AI interviews run interactively in this browser session and reset to seeded history on page refresh.
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {!activeInterview && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Start a Voice Mock Interview</CardTitle>
                <CardDescription>
                  The interviewer reads questions aloud and adapts follow-ups to your answers.{' '}
                  {speechSupported
                    ? 'Microphone dictation is ready (plus keyboard editing anytime).'
                    : 'Voice dictation is unavailable in this browser — type your answers below.'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleStartInterview} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Target Role</label>
                    <Input
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      placeholder="e.g. Backend Engineer"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Difficulty</label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as 'easy' | 'medium' | 'hard')}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="easy">Easy (Foundational)</option>
                      <option value="medium">Medium (SDE Intern / Junior)</option>
                      <option value="hard">Hard (Architecture &amp; DSA)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">Questions</label>
                    <select
                      value={totalQuestions}
                      onChange={(e) => setTotalQuestions(Number(e.target.value))}
                      className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value={3}>3 Questions (Quick Drill)</option>
                      <option value={5}>5 Questions (Full Mock)</option>
                    </select>
                  </div>
                  <Button type="submit" variant="coral" disabled={isStarting}>
                    <Mic className="h-4 w-4" />
                    {isStarting ? 'Preparing...' : 'Start Interview'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {history.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle>Past Interview Scorecards ({history.length})</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveInterview(item)}
                      className="flex w-full items-center justify-between rounded-xl border border-border bg-secondary/40 px-4 py-3 text-left transition hover:bg-secondary"
                    >
                      <div>
                        <div className="text-sm font-bold">{item.target_role}</div>
                        <div className="text-xs text-muted-foreground">
                          {item.difficulty.toUpperCase()} &bull; {item.total_questions} questions &bull;{' '}
                          {new Date(item.created_at).toLocaleString()}
                        </div>
                      </div>
                      <Badge variant={item.status === 'completed' ? 'teal' : 'warning'}>
                        {item.status === 'completed' ? `${item.overall_score}/100` : 'Resume In Progress'}
                      </Badge>
                    </button>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}

        {activeInterview && activeInterview.status === 'in_progress' && (
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="teal">
                  Question {activeInterview.current_question_index} of {activeInterview.total_questions} &bull;{' '}
                  {activeInterview.current_stage}
                </Badge>
                <div className="flex gap-2">
                  {ttsSupported && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => (isSpeaking ? stopSpeaking() : speakText(activeInterview.current_question || ''))}
                    >
                      {isSpeaking ? 'Stop Voice' : 'Replay Question'}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      stopSpeaking()
                      stopListening()
                      setActiveInterview(null)
                    }}
                  >
                    Exit
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-5">
              {lastEntry && (
                <div className="rounded-xl border border-brand-teal/30 bg-brand-teal/10 p-3.5 text-sm">
                  <strong>Previous Feedback ({lastEntry.score}/10):</strong> {lastEntry.feedback}
                </div>
              )}

              <div className="rounded-xl border border-border bg-secondary/50 p-5">
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  AI Interviewer {isSpeaking ? '• Speaking...' : ''}
                </div>
                <p className="text-lg font-semibold leading-relaxed text-foreground">
                  {activeInterview.current_question}
                </p>
              </div>

              <form onSubmit={handleSubmitAnswer} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold">Your Spoken / Typed Answer</label>
                  {speechSupported && (
                    <Button
                      type="button"
                      size="sm"
                      variant={isListening ? 'destructive' : 'teal'}
                      onClick={isListening ? stopListening : startListening}
                    >
                      {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                      {isListening ? 'Stop Mic Recording' : 'Speak Answer (Mic)'}
                    </Button>
                  )}
                </div>

                <Textarea
                  rows={5}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder={
                    isListening
                      ? 'Listening... speak clearly into your microphone...'
                      : 'Click "Speak Answer (Mic)" or type your response here...'
                  }
                  className={isListening ? 'border-red-500 ring-2 ring-red-500/30' : ''}
                />

                <div className="flex justify-end">
                  <Button type="submit" variant="coral" disabled={isSubmitting || !answerText.trim()}>
                    {isSubmitting
                      ? 'Evaluating...'
                      : activeInterview.current_question_index >= activeInterview.total_questions
                        ? 'Finish & Get Scorecard'
                        : 'Submit & Next Question'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {activeInterview && activeInterview.status === 'completed' && (
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
              <div>
                <CardTitle>Scorecard &mdash; {activeInterview.target_role}</CardTitle>
                <CardDescription className="mt-1">{activeInterview.summary}</CardDescription>
              </div>
              <Button
                type="button"
                variant="coral"
                onClick={() => {
                  stopSpeaking()
                  setActiveInterview(null)
                }}
              >
                New Mock Interview
              </Button>
            </CardHeader>

            <CardContent className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-brand-teal/30 bg-brand-teal/10 p-4">
                  <div className="text-xs font-bold uppercase text-brand-teal">Overall Score</div>
                  <div className="mt-1 text-3xl font-extrabold">{activeInterview.overall_score}/100</div>
                </div>
                <div className="rounded-xl border border-border bg-secondary/50 p-4">
                  <div className="text-xs font-bold uppercase text-muted-foreground">Technical Depth</div>
                  <div className="mt-1 text-3xl font-extrabold">{activeInterview.technical_score}/100</div>
                </div>
                <div className="rounded-xl border border-border bg-secondary/50 p-4">
                  <div className="text-xs font-bold uppercase text-muted-foreground">Communication</div>
                  <div className="mt-1 text-3xl font-extrabold">{activeInterview.communication_score}/100</div>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                  <h4 className="mb-2 text-sm font-bold text-emerald-700">Strengths</h4>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-emerald-800">
                    {activeInterview.strengths.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
                  <h4 className="mb-2 text-sm font-bold text-amber-800">Areas to Improve</h4>
                  <ul className="list-disc space-y-1.5 pl-5 text-sm text-amber-900">
                    {activeInterview.improvements.map((imp, idx) => (
                      <li key={idx}>{imp}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-bold">Question-by-Question Review</h3>
                {activeInterview.transcript.map((entry) => (
                  <div key={entry.question_no} className="rounded-xl border border-border bg-card p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">
                        Q{entry.question_no} ({entry.stage})
                      </span>
                      <Badge variant="teal">Score: {entry.score}/10</Badge>
                    </div>
                    <p className="text-sm font-semibold">{entry.question}</p>
                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground">Your Answer:</strong> {entry.answer}
                    </p>
                    <p className="text-xs text-brand-teal">
                      <strong>Feedback:</strong> {entry.feedback}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  )
}
