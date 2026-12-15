import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  Code2,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  Loader2,
  Mic,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { apiFetch, readApiError } from '@/api/client';
import { cn } from '@/lib/utils';

interface StudentSummary {
  username: string;
  display_name: string;
  roll_number: string;
  email: string;
  leetcode_connected: boolean;
  github_connected: boolean;
  hackerrank_connected: boolean;
  codeforces_connected: boolean;
  leetcode_solved: number;
  github_repos: number;
  github_stars: number;
  hackerrank_score: number;
  codeforces_rating: number;
  codeforces_solved: number;
  has_resume: boolean;
  resume_proof_score: number;
  top_recommended_role: string | null;
  key_skills: string[];
  interviews_completed: number;
  avg_interview_score: number;
  last_activity: string;
}

interface LeetCodeProfileData {
  total_solved: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  current_streak: number;
  max_streak: number;
  total_active_days: number;
  contest_rating?: number;
  profile_url: string;
  last_updated: string;
}

interface GitHubProfileData {
  public_repos: number;
  total_stars: number;
  total_forks: number;
  followers: number;
  following: number;
  public_gists: number;
  top_languages: string[];
  profile_url: string;
  last_updated: string;
}

interface HackerRankProfileData {
  total_score: number;
  level: string | number;
  total_badges: number;
  python_score: number;
  python_stars: number;
  java_score: number;
  java_stars: number;
  problem_solving_score: number;
  problem_solving_stars: number;
  sql_stars: number;
  profile_url: string;
  last_updated: string;
}

interface CodeforcesProfileData {
  rating: number;
  max_rating: number;
  rank: string;
  problems_solved: number;
  contests_attended: number;
  profile_url: string;
  last_updated: string;
}

interface ResumeVerification {
  project_title: string;
  status: string;
  matched_repo?: string | null;
  repo_url?: string | null;
  reason: string;
}

interface StudentResumeData {
  original_filename: string;
  target_role?: string | null;
  summary: string;
  key_skills: string[];
  recommended_roles: { role: string; match_score: number; reasoning: string }[];
  project_verifications: ResumeVerification[];
  proof_score: number;
  uploaded_at: string;
}

interface InterviewSummary {
  id: number;
  target_role: string;
  difficulty: string;
  status: string;
  overall_score: number;
  summary?: string | null;
}

interface SelectedStudentDetail {
  summary: StudentSummary;
  leetcode: LeetCodeProfileData | null;
  github: GitHubProfileData | null;
  hackerrank: HackerRankProfileData | null;
  codeforces: CodeforcesProfileData | null;
  resume: StudentResumeData | null;
  interviews: InterviewSummary[];
}

type FilterKey = 'all' | 'active' | 'resume' | 'codeforces';

function formatDate(iso?: string) {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

export default function StudentAchievements() {
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBy, setFilterBy] = useState<FilterKey>('all');

  const [selectedStudent, setSelectedStudent] = useState<SelectedStudentDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [pdfOpening, setPdfOpening] = useState(false);

  useEffect(() => {
    void loadStudents();
  }, []);

  const loadStudents = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiFetch('/api/students');
      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to fetch student roster'));
      }
      const data: StudentSummary[] = await response.json();
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch students');
    } finally {
      setLoading(false);
    }
  };

  const openStudentModal = async (student: StudentSummary) => {
    setDetailLoading(true);
    setShowMore(false);
    setSelectedStudent({
      summary: student,
      leetcode: null,
      github: null,
      hackerrank: null,
      codeforces: null,
      resume: null,
      interviews: [],
    });

    const safeJson = async <T,>(url: string): Promise<T | null> => {
      try {
        const res = await apiFetch(url);
        if (!res.ok) return null;
        return (await res.json()) as T;
      } catch {
        return null;
      }
    };

    const [leetcode, github, hackerrank, codeforces, resume, interviews] = await Promise.all([
      student.leetcode_connected
        ? safeJson<LeetCodeProfileData>(`/api/leetcode/profile/${student.username}`)
        : Promise.resolve(null),
      student.github_connected
        ? safeJson<GitHubProfileData>(`/api/github/profile/${student.username}`)
        : Promise.resolve(null),
      student.hackerrank_connected
        ? safeJson<HackerRankProfileData>(`/api/hackerrank/profile/${student.username}`)
        : Promise.resolve(null),
      student.codeforces_connected
        ? safeJson<CodeforcesProfileData>(`/api/codeforces/profile/${student.username}`)
        : Promise.resolve(null),
      student.has_resume
        ? safeJson<StudentResumeData>(`/api/resume/${student.username}`)
        : Promise.resolve(null),
      safeJson<InterviewSummary[]>(`/api/interview/student/${student.username}`),
    ]);

    setSelectedStudent({
      summary: student,
      leetcode,
      github,
      hackerrank,
      codeforces,
      resume,
      interviews: Array.isArray(interviews) ? interviews : [],
    });
    setDetailLoading(false);
  };

  const handleViewPdf = async (username: string) => {
    setPdfOpening(true);
    try {
      const response = await apiFetch(`/api/resume/${username}/file`);
      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to download resume PDF'));
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open PDF');
    } finally {
      setPdfOpening(false);
    }
  };

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students.filter((s) => {
      const matchesSearch =
        !q ||
        s.display_name.toLowerCase().includes(q) ||
        s.username.toLowerCase().includes(q) ||
        s.roll_number.toLowerCase().includes(q) ||
        (s.top_recommended_role || '').toLowerCase().includes(q) ||
        s.key_skills.some((k) => k.toLowerCase().includes(q));

      if (!matchesSearch) return false;
      if (filterBy === 'active') {
        return (
          s.leetcode_connected ||
          s.github_connected ||
          s.hackerrank_connected ||
          s.codeforces_connected
        );
      }
      if (filterBy === 'resume') return s.has_resume;
      if (filterBy === 'codeforces') return s.codeforces_connected;
      return true;
    });
  }, [students, searchQuery, filterBy]);

  const connectedCount = students.filter(
    (s) =>
      s.leetcode_connected || s.github_connected || s.hackerrank_connected || s.codeforces_connected,
  ).length;
  const resumeCount = students.filter((s) => s.has_resume).length;
  const totalSolved = students.reduce((acc, s) => acc + (s.leetcode_solved || 0), 0);

  const exportFilteredCsv = () => {
    const csvCell = (raw: string | number | boolean | null | undefined) => {
      const text = String(raw ?? '');
      const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };

    const headers = [
      'Username',
      'Display Name',
      'Roll Number',
      'Email',
      'LeetCode Solved',
      'GitHub Repos',
      'GitHub Stars',
      'HackerRank Score',
      'Codeforces Rating',
      'Codeforces Solved',
      'Has Resume',
      'Proof Score',
      'Top Recommended Role',
      'Key Skills',
      'Interviews Completed',
      'Avg Interview Score',
      'Last Activity',
    ];

    const rows = filteredStudents.map((s) => [
      s.username,
      s.display_name,
      s.roll_number,
      s.email,
      s.leetcode_solved,
      s.github_repos,
      s.github_stars,
      s.hackerrank_score.toFixed(1),
      s.codeforces_rating,
      s.codeforces_solved,
      s.has_resume ? 'Yes' : 'No',
      s.resume_proof_score,
      s.top_recommended_role || '',
      s.key_skills.join('; '),
      s.interviews_completed,
      s.avg_interview_score,
      s.last_activity,
    ]);

    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `student-shortlist-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell
      title="Student Profiles"
      subtitle="Browse coding profiles, verified resumes, and mock interview scores."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exportFilteredCsv}
            disabled={loading || filteredStudents.length === 0}
          >
            <Download className="h-4 w-4" />
            Export CSV ({filteredStudents.length})
          </Button>
          <Button variant="outline" size="sm" onClick={() => void loadStudents()} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh Roster
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Total Students
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{students.length}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-obsidian/10 text-brand-obsidian">
                <Users className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Linked Profiles
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{connectedCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-teal/10 text-brand-teal">
                <Code2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Resumes Uploaded
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{resumeCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-coral/10 text-brand-coral">
                <FileText className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  LeetCode Solved
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{totalSolved}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                <Trophy className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name, roll number, skill, or target role..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['all', 'All Students'],
                  ['active', 'Linked Platforms'],
                  ['resume', 'Has Resume'],
                  ['codeforces', 'Codeforces'],
                ] as [FilterKey, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilterBy(key)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    filterBy === key
                      ? 'border-brand-obsidian bg-brand-obsidian text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <Card>
            <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading student achievement profiles...
            </CardContent>
          </Card>
        ) : filteredStudents.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-muted-foreground">
              No students match your current search or filter.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredStudents.map((student) => (
              <Card
                key={student.username}
                className="flex flex-col transition-shadow hover:shadow-md"
              >
                <CardContent className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-slate-900">
                          {student.display_name || student.username}
                        </h3>
                        <p className="truncate text-xs text-muted-foreground">
                          @{student.username} • {student.roll_number}
                        </p>
                      </div>
                      {student.has_resume && (
                        <Badge variant="teal" className="shrink-0">
                          Proof {student.resume_proof_score}/100
                        </Badge>
                      )}
                    </div>

                    {student.top_recommended_role && (
                      <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                        <span className="font-medium text-slate-500">Top Fit Role: </span>
                        <span className="font-semibold text-slate-900">
                          {student.top_recommended_role}
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                        <p className="text-muted-foreground">LeetCode</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {student.leetcode_connected ? `${student.leetcode_solved} solved` : 'Not linked'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                        <p className="text-muted-foreground">GitHub</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {student.github_connected
                            ? `${student.github_repos} repos • ${student.github_stars}★`
                            : 'Not linked'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                        <p className="text-muted-foreground">HackerRank</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {student.hackerrank_connected
                            ? `${student.hackerrank_score.toFixed(0)} pts`
                            : 'Not linked'}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
                        <p className="text-muted-foreground">Codeforces</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {student.codeforces_connected
                            ? `${student.codeforces_rating} (${student.codeforces_solved})`
                            : 'Not linked'}
                        </p>
                      </div>
                    </div>

                    {student.key_skills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {student.key_skills.slice(0, 5).map((skill) => (
                          <Badge key={skill} variant="secondary" className="text-[11px]">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-muted-foreground">
                    <span className="truncate">
                      {student.interviews_completed > 0
                        ? `Interviews: ${student.interviews_completed} (Avg ${student.avg_interview_score}/100)`
                        : `Active: ${student.last_activity}`}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => void openStudentModal(student)}
                    >
                      Inspect
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-brand-obsidian/70 p-4 backdrop-blur-sm"
          onClick={() => setSelectedStudent(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-4 backdrop-blur">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedStudent.summary.display_name || selectedStudent.summary.username}
                </h2>
                <p className="text-xs text-muted-foreground">
                  @{selectedStudent.summary.username} • {selectedStudent.summary.roll_number} •{' '}
                  {selectedStudent.summary.email}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>

            <div className="space-y-6 p-6">
              {detailLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Loading complete student dossier...
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-brand-teal" />
                        <h3 className="text-sm font-semibold text-slate-900">
                          Verified Resume & Key Knowledge
                        </h3>
                      </div>
                      {selectedStudent.resume && (
                        <Button
                          variant="teal"
                          size="sm"
                          disabled={pdfOpening}
                          onClick={() => void handleViewPdf(selectedStudent.summary.username)}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          {pdfOpening ? 'Opening PDF...' : 'View Resume PDF'}
                        </Button>
                      )}
                    </div>

                    {selectedStudent.resume ? (
                      <div className="space-y-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="teal">
                            Proof Score: {selectedStudent.resume.proof_score}/100
                          </Badge>
                          <span>File: {selectedStudent.resume.original_filename}</span>
                          <span>Uploaded: {formatDate(selectedStudent.resume.uploaded_at)}</span>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700">
                          {selectedStudent.resume.summary}
                        </p>

                        {selectedStudent.resume.key_skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {selectedStudent.resume.key_skills.map((skill) => (
                              <Badge key={skill} variant="secondary" className="text-[11px]">
                                {skill}
                              </Badge>
                            ))}
                          </div>
                        )}

                        {selectedStudent.resume.project_verifications.length > 0 && (
                          <div className="space-y-2 pt-1">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              GitHub Project Proof Checks
                            </p>
                            {selectedStudent.resume.project_verifications.map((pv, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-900">
                                    {pv.project_title}
                                  </span>
                                  <Badge
                                    variant={
                                      pv.status === 'verified'
                                        ? 'success'
                                        : pv.status === 'partial'
                                          ? 'warning'
                                          : 'destructive'
                                    }
                                  >
                                    {pv.status}
                                  </Badge>
                                </div>
                                <p className="mt-1 text-slate-600">{pv.reason}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Student has not uploaded a resume yet.
                      </p>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="mb-3 flex items-center gap-2">
                      <Mic className="h-5 w-5 text-brand-coral" />
                      <h3 className="text-sm font-semibold text-slate-900">
                        AI Mock Interview History
                      </h3>
                    </div>
                    {selectedStudent.interviews.length > 0 ? (
                      <div className="space-y-2">
                        {selectedStudent.interviews.slice(0, 5).map((iv) => (
                          <div
                            key={iv.id}
                            className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span className="text-slate-900">
                                {iv.target_role} ({iv.difficulty.toUpperCase()})
                              </span>
                              <Badge variant={iv.status === 'completed' ? 'success' : 'warning'}>
                                {iv.status === 'completed'
                                  ? `${iv.overall_score}/100`
                                  : 'In Progress'}
                              </Badge>
                            </div>
                            {iv.summary && (
                              <p className="mt-1 text-slate-600">{iv.summary}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        No mock interviews completed yet.
                      </p>
                    )}
                  </div>

                  {(selectedStudent.leetcode ||
                    selectedStudent.github ||
                    selectedStudent.hackerrank ||
                    selectedStudent.codeforces) && (
                    <div>
                      <Button
                        variant="outline"
                        className="w-full justify-between"
                        onClick={() => setShowMore((prev) => !prev)}
                      >
                        <span>
                          {showMore ? 'Hide Detailed Platform Stats' : 'Show Detailed Platform Stats'}
                        </span>
                        <ChevronDown
                          className={cn('h-4 w-4 transition-transform', showMore && 'rotate-180')}
                        />
                      </Button>

                      {showMore && (
                        <div className="mt-4 space-y-4">
                          {selectedStudent.leetcode && (
                            <div className="rounded-xl border border-slate-200 p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                  <Sparkles className="h-4 w-4 text-amber-500" />
                                  LeetCode Performance
                                </h4>
                                <a
                                  href={selectedStudent.leetcode.profile_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-medium text-brand-teal hover:underline"
                                >
                                  View Profile &rarr;
                                </a>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Total Solved</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.leetcode.total_solved}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-emerald-50 p-2.5">
                                  <span className="text-emerald-700">Easy</span>
                                  <p className="font-bold text-emerald-900">
                                    {selectedStudent.leetcode.easy_solved}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-amber-50 p-2.5">
                                  <span className="text-amber-700">Medium</span>
                                  <p className="font-bold text-amber-900">
                                    {selectedStudent.leetcode.medium_solved}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-red-50 p-2.5">
                                  <span className="text-red-700">Hard</span>
                                  <p className="font-bold text-red-900">
                                    {selectedStudent.leetcode.hard_solved}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Current Streak</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.leetcode.current_streak} days
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Max Streak</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.leetcode.max_streak} days
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Active Days</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.leetcode.total_active_days}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Contest Rating</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.leetcode.contest_rating || 'N/A'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {selectedStudent.github && (
                            <div className="rounded-xl border border-slate-200 p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                  <FolderGit2 className="h-4 w-4 text-brand-obsidian" />
                                  GitHub Activity
                                </h4>
                                <a
                                  href={selectedStudent.github.profile_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-medium text-brand-teal hover:underline"
                                >
                                  View Profile &rarr;
                                </a>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Public Repos</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.public_repos}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Total Stars</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.total_stars}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Total Forks</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.total_forks}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Followers</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.followers}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Following</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.following}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Gists</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.github.public_gists}
                                  </p>
                                </div>
                              </div>
                              {selectedStudent.github.top_languages.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                  {selectedStudent.github.top_languages.map((lang) => (
                                    <Badge key={lang} variant="outline" className="text-[11px]">
                                      {lang}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {selectedStudent.hackerrank && (
                            <div className="rounded-xl border border-slate-200 p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                  HackerRank Skills
                                </h4>
                                <a
                                  href={selectedStudent.hackerrank.profile_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-medium text-brand-teal hover:underline"
                                >
                                  View Profile &rarr;
                                </a>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Total Score</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.hackerrank.total_score.toFixed(1)}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Level / Badges</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.hackerrank.level} •{' '}
                                    {selectedStudent.hackerrank.total_badges}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Python / Java Stars</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.hackerrank.python_stars}★ /{' '}
                                    {selectedStudent.hackerrank.java_stars}★
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">PS / SQL Stars</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.hackerrank.problem_solving_stars}★ /{' '}
                                    {selectedStudent.hackerrank.sql_stars}★
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}

                          {selectedStudent.codeforces && (
                            <div className="rounded-xl border border-slate-200 p-4">
                              <div className="mb-3 flex items-center justify-between">
                                <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                  <Award className="h-4 w-4 text-indigo-600" />
                                  Codeforces Competitive Programming
                                </h4>
                                <a
                                  href={selectedStudent.codeforces.profile_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-medium text-brand-teal hover:underline"
                                >
                                  View Profile &rarr;
                                </a>
                              </div>
                              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Rating</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.codeforces.rating}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Max Rating</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.codeforces.max_rating}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Rank</span>
                                  <p className="font-bold capitalize text-slate-900">
                                    {selectedStudent.codeforces.rank}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Solved</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.codeforces.problems_solved}
                                  </p>
                                </div>
                                <div className="rounded-lg bg-slate-50 p-2.5">
                                  <span className="text-muted-foreground">Contests</span>
                                  <p className="font-bold text-slate-900">
                                    {selectedStudent.codeforces.contests_attended}
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
