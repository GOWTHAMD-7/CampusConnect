import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Award,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, readApiError } from '@/api/client';
import { cn } from '@/lib/utils';

interface StudentPerformance {
  name: string;
  username: string;
  roll_number: string;
  github_score: number;
  hackerrank_score: number;
  leetcode_score: number;
  codeforces_score: number;
  overall_score: number;
  rank: number;
  last_activity: string;
}

interface PlatformData {
  name: string;
  active_students: number;
  avg_score: number;
  color?: string;
}

interface ActivityInsight {
  icon: string;
  title: string;
  description: string;
}

interface PerformanceData {
  total_students: number;
  active_students: number;
  top_performers: StudentPerformance[];
  platform_stats: PlatformData[];
  activity_trends: {
    label: string;
    github: number;
    hackerrank: number;
    leetcode: number;
    codeforces: number;
  }[];
  insights: ActivityInsight[];
}

export default function StudentSegmentation() {
  const [isLoading, setIsLoading] = useState(true);
  const [performanceData, setPerformanceData] = useState<PerformanceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const overviewRes = await apiFetch('/api/analytics/overview');
      if (!overviewRes.ok) {
        throw new Error(await readApiError(overviewRes, 'Failed to load cohort analytics'));
      }
      const overviewJson: PerformanceData = await overviewRes.json();
      setPerformanceData(overviewJson);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load class analytics');
    } finally {
      setIsLoading(false);
    }
  };

  const engagementRate =
    performanceData && performanceData.total_students > 0
      ? Math.round((performanceData.active_students / performanceData.total_students) * 100)
      : 0;

  return (
    <AppShell
      title="Class Analytics"
      subtitle="Track live coding cohort performance, platform trends, and top performers."
      actions={
        <Button variant="outline" size="sm" onClick={() => void loadAllData()} disabled={isLoading}>
          <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </div>
        )}

        <div className="space-y-6">
            {isLoading && !performanceData ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  Loading coding cohort analytics...
                </CardContent>
              </Card>
            ) : performanceData ? (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardContent className="flex items-center justify-between p-5">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Total Students
                        </p>
                        <p className="mt-1 text-2xl font-bold text-slate-900">
                          {performanceData.total_students}
                        </p>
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
                          Active Coders
                        </p>
                        <p className="mt-1 text-2xl font-bold text-slate-900">
                          {performanceData.active_students}
                        </p>
                      </div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-teal/10 text-brand-teal">
                        <Activity className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="flex items-center justify-between p-5">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Engagement Rate
                        </p>
                        <p className="mt-1 text-2xl font-bold text-slate-900">{engagementRate}%</p>
                      </div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-coral/10 text-brand-coral">
                        <Sparkles className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="flex items-center justify-between p-5">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Top Performers
                        </p>
                        <p className="mt-1 text-2xl font-bold text-slate-900">
                          {performanceData.top_performers.length}
                        </p>
                      </div>
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                        <Award className="h-5 w-5" />
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle>Platform Performance Overview</CardTitle>
                      <CardDescription>
                        Average score and active students across coding platforms
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={performanceData.platform_stats}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Legend />
                            <Bar
                              dataKey="active_students"
                              name="Active Students"
                              fill="#0EA5A4"
                              radius={[4, 4, 0, 0]}
                            />
                            <Bar
                              dataKey="avg_score"
                              name="Avg Score"
                              fill="#FF5D5D"
                              radius={[4, 4, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle>Multi-Platform Activity Trends</CardTitle>
                      <CardDescription>
                        Weekly activity distribution across GitHub, HackerRank, LeetCode, and Codeforces
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={performanceData.activity_trends}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                            <YAxis tick={{ fontSize: 12 }} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="leetcode" name="LeetCode" fill="#FF5D5D" />
                            <Bar dataKey="github" name="GitHub" fill="#0B0E1A" />
                            <Bar dataKey="hackerrank" name="HackerRank" fill="#0EA5A4" />
                            <Bar dataKey="codeforces" name="Codeforces" fill="#6366F1" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {performanceData.insights.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {performanceData.insights.map((insight, idx) => (
                      <Card key={idx}>
                        <CardContent className="p-4">
                          <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-slate-900">
                            <span>{insight.icon}</span>
                            <span>{insight.title}</span>
                          </div>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {insight.description}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}

                <Card>
                  <CardHeader>
                    <CardTitle>Top Coding Performers</CardTitle>
                    <CardDescription>
                      Composite ranking combining LeetCode, GitHub, HackerRank, and Codeforces scores
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {performanceData.top_performers.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted-foreground">
                        No ranked students found yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 text-xs uppercase text-muted-foreground">
                              <th className="py-3 pr-4">Rank</th>
                              <th className="py-3 pr-4">Student</th>
                              <th className="py-3 pr-4">LeetCode</th>
                              <th className="py-3 pr-4">GitHub</th>
                              <th className="py-3 pr-4">HackerRank</th>
                              <th className="py-3 pr-4">Codeforces</th>
                              <th className="py-3 pr-4">Overall</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {performanceData.top_performers.map((student) => (
                              <tr key={student.username} className="hover:bg-slate-50/70">
                                <td className="py-3 pr-4 font-semibold text-slate-900">
                                  #{student.rank}
                                </td>
                                <td className="py-3 pr-4">
                                  <div className="font-medium text-slate-900">{student.name}</div>
                                  <div className="text-xs text-muted-foreground">
                                    @{student.username} • {student.roll_number}
                                  </div>
                                </td>
                                <td className="py-3 pr-4 text-slate-700">{student.leetcode_score}</td>
                                <td className="py-3 pr-4 text-slate-700">{student.github_score}</td>
                                <td className="py-3 pr-4 text-slate-700">
                                  {student.hackerrank_score}
                                </td>
                                <td className="py-3 pr-4 text-slate-700">
                                  {student.codeforces_score}
                                </td>
                                <td className="py-3 pr-4">
                                  <Badge variant="teal">{student.overall_score}</Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            ) : null}
        </div>
      </div>
    </AppShell>
  );
}
