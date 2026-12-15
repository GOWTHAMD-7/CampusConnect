import { useEffect, useState, type ChangeEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  Award,
  BarChart3,
  FileSpreadsheet,
  PieChart as PieChartIcon,
  RefreshCw,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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

interface SegmentItem {
  name: string;
  count: number;
  percentage: number;
}

interface SegmentationAnalysis {
  total_students: number;
  segments_created: number;
  geographic_segments: SegmentItem[];
  academic_segments: SegmentItem[];
  socioeconomic_segments: SegmentItem[];
  marketing_channels: SegmentItem[];
  accommodation_segments: SegmentItem[];
  parent_sentiments: SegmentItem[];
  insights: ActivityInsight[];
}

const CHART_COLORS = ['#0EA5A4', '#FF5D5D', '#0B0E1A', '#F59E0B', '#6366F1', '#10B981'];

function SegmentPieCard({
  title,
  items,
}: {
  title: string;
  items: SegmentItem[];
}) {
  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex-1">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No segment data available.</p>
        ) : (
          <div className="space-y-4">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={items}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={78}
                    paddingAngle={2}
                  >
                    {items.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value ?? 0} students`, String(name ?? '')]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5">
              {items.map((item, idx) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    <span className="truncate font-medium text-slate-700">{item.name}</span>
                  </div>
                  <span className="shrink-0 tabular-nums text-slate-600">
                    {item.count} ({item.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function StudentSegmentation() {
  const [activeTab, setActiveTab] = useState<'cohort' | 'admission'>('cohort');
  const [isLoading, setIsLoading] = useState(true);
  const [performanceData, setPerformanceData] = useState<PerformanceData | null>(null);
  const [segmentationData, setSegmentationData] = useState<SegmentationAnalysis | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void loadAllData();
  }, []);

  const loadAllData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [overviewRes, segRes] = await Promise.all([
        apiFetch('/api/analytics/overview'),
        apiFetch('/api/segmentation/initial-analysis'),
      ]);

      if (!overviewRes.ok) {
        throw new Error(await readApiError(overviewRes, 'Failed to load cohort analytics'));
      }
      const overviewJson: PerformanceData = await overviewRes.json();
      setPerformanceData(overviewJson);

      if (segRes.ok) {
        const segJson: SegmentationAnalysis = await segRes.json();
        setSegmentationData(segJson);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load segmentation analytics');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setCsvFile(file);
  };

  const handleFileUpload = async () => {
    if (!csvFile) return;
    setIsUploading(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('file', csvFile);

      const response = await apiFetch('/api/segmentation/analyze-new-data', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to analyze uploaded CSV'));
      }

      const data: SegmentationAnalysis = await response.json();
      setSegmentationData(data);
      setActiveTab('admission');
      setNotice(`Analyzed "${csvFile.name}" (${data.total_students} records).`);
      setCsvFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV analysis failed');
    } finally {
      setIsUploading(false);
    }
  };

  const engagementRate =
    performanceData && performanceData.total_students > 0
      ? Math.round((performanceData.active_students / performanceData.total_students) * 100)
      : 0;

  return (
    <AppShell
      title="Class Analytics"
      subtitle="Compare live coding performance with admissions dataset insights."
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
        {notice && (
          <div className="rounded-lg border border-brand-teal/30 bg-brand-teal/10 px-4 py-3 text-sm text-brand-teal">
            {notice}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'cohort' | 'admission')}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TabsList>
              <TabsTrigger value="cohort" className="gap-1.5">
                <BarChart3 className="h-4 w-4" />
                Coding Cohort Performance
              </TabsTrigger>
              <TabsTrigger value="admission" className="gap-1.5">
                <PieChartIcon className="h-4 w-4" />
                Admissions Segmentation
              </TabsTrigger>
            </TabsList>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <FileSpreadsheet className="h-4 w-4 text-brand-teal" />
                <span>{csvFile ? csvFile.name : 'Choose Segmentation CSV'}</span>
                <input
                  type="file"
                  accept=".csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <Button
                variant="teal"
                size="sm"
                onClick={() => void handleFileUpload()}
                disabled={!csvFile || isUploading}
              >
                <Upload className="h-4 w-4" />
                {isUploading ? 'Analyzing...' : 'Analyze CSV'}
              </Button>
            </div>
          </div>

          <TabsContent value="cohort" className="space-y-6 pt-2">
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
          </TabsContent>

          <TabsContent value="admission" className="space-y-6 pt-2">
            {!segmentationData ? (
              <Card>
                <CardContent className="py-12 text-center text-sm text-muted-foreground">
                  No admissions segmentation dataset loaded. Upload a CSV above to analyze cohorts.
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardContent className="flex h-full flex-col justify-center p-5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Records Analyzed
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {segmentationData.total_students}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="flex h-full flex-col justify-center p-5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Segments Created
                      </p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        {segmentationData.segments_created}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="flex h-full flex-col justify-center p-5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Top Geographic Group
                      </p>
                      <p className="mt-1 truncate text-lg font-bold text-slate-900">
                        {segmentationData.geographic_segments[0]?.name || 'N/A'}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="flex h-full flex-col justify-center p-5">
                      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Top Channel
                      </p>
                      <p className="mt-1 truncate text-lg font-bold text-slate-900">
                        {segmentationData.marketing_channels[0]?.name || 'N/A'}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {segmentationData.insights.length > 0 && (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    {segmentationData.insights.map((insight, idx) => (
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

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  <SegmentPieCard
                    title="Geographic Distribution"
                    items={segmentationData.geographic_segments}
                  />
                  <SegmentPieCard
                    title="Academic Performance"
                    items={segmentationData.academic_segments}
                  />
                  <SegmentPieCard
                    title="Socioeconomic Profile"
                    items={segmentationData.socioeconomic_segments}
                  />
                  <SegmentPieCard
                    title="Marketing Channels"
                    items={segmentationData.marketing_channels}
                  />
                  <SegmentPieCard
                    title="Accommodation"
                    items={segmentationData.accommodation_segments}
                  />
                  <SegmentPieCard
                    title="Parent Sentiment"
                    items={segmentationData.parent_sentiments}
                  />
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppShell>
  );
}
