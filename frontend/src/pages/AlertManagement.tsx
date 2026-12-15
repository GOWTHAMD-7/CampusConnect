import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, readApiError } from '@/api/client';
import { cn } from '@/lib/utils';

interface AlertData {
  id: number;
  username: string;
  student_name: string;
  roll_number: string;
  alert_type: string;
  severity: 'high' | 'medium' | 'low';
  days_inactive: number;
  last_activity: string;
  platforms_affected: string[];
  status: 'active' | 'acknowledged' | 'resolved';
}

type FilterStatus = 'all' | 'active' | 'acknowledged' | 'resolved';

const SEVERITY_BADGE: Record<AlertData['severity'], 'destructive' | 'warning' | 'secondary'> = {
  high: 'destructive',
  medium: 'warning',
  low: 'secondary',
};

const STATUS_BADGE: Record<AlertData['status'], 'coral' | 'teal' | 'success'> = {
  active: 'coral',
  acknowledged: 'teal',
  resolved: 'success',
};

export default function AlertManagement() {
  const [alerts, setAlerts] = useState<AlertData[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<FilterStatus>('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    void loadAlerts();
  }, []);

  const loadAlerts = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await apiFetch('/api/alerts');
      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to load alerts'));
      }
      const data: AlertData[] = await response.json();
      setAlerts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const handleScanAlerts = async () => {
    setScanning(true);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch('/api/alerts/scan', { method: 'POST' });
      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to scan for inactive students'));
      }
      await loadAlerts();
      setNotice('Inactivity scan completed and alert list refreshed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to scan for alerts');
    } finally {
      setScanning(false);
    }
  };

  const handleStatusChange = async (alertId: number, status: 'acknowledged' | 'resolved') => {
    setUpdatingId(alertId);
    setError('');
    setNotice('');
    try {
      const response = await apiFetch(`/api/alerts/${alertId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        throw new Error(await readApiError(response, 'Failed to update alert status'));
      }
      setAlerts((prev) =>
        prev.map((alert) => (alert.id === alertId ? { ...alert, status } : alert)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update alert status');
    } finally {
      setUpdatingId(null);
    }
  };

  const activeCount = alerts.filter((a) => a.status === 'active').length;
  const acknowledgedCount = alerts.filter((a) => a.status === 'acknowledged').length;
  const resolvedCount = alerts.filter((a) => a.status === 'resolved').length;
  const highSeverityCount = alerts.filter(
    (a) => a.severity === 'high' && a.status !== 'resolved',
  ).length;

  const filteredAlerts = alerts.filter((alert) =>
    filter === 'all' ? true : alert.status === filter,
  );

  const filterOptions: { key: FilterStatus; label: string; count: number }[] = [
    { key: 'all', label: 'All Alerts', count: alerts.length },
    { key: 'active', label: 'Active', count: activeCount },
    { key: 'acknowledged', label: 'Acknowledged', count: acknowledgedCount },
    { key: 'resolved', label: 'Resolved', count: resolvedCount },
  ];

  return (
    <AppShell
      title="Alert Management"
      subtitle="Detect coding inactivity across linked platforms and track faculty follow-up."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => void loadAlerts()} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            Refresh
          </Button>
          <Button
            variant="coral"
            size="sm"
            onClick={() => void handleScanAlerts()}
            disabled={scanning}
          >
            <Sparkles className={cn('h-4 w-4', scanning && 'animate-pulse')} />
            {scanning ? 'Scanning...' : 'Scan Inactivity'}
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
        {notice && (
          <div className="rounded-lg border border-brand-teal/30 bg-brand-teal/10 px-4 py-3 text-sm text-brand-teal">
            {notice}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Active Alerts
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{activeCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-coral/10 text-brand-coral">
                <BellRing className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  High Severity
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{highSeverityCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-100 text-red-700">
                <ShieldAlert className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Acknowledged
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{acknowledgedCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-teal/10 text-brand-teal">
                <Clock className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Resolved
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{resolvedCount}</p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-col gap-4 border-b border-slate-100 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Inactivity & Risk Queue</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Filter alerts by workflow state and mark students as acknowledged or resolved.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {filterOptions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setFilter(item.key)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    filter === item.key
                      ? 'border-brand-obsidian bg-brand-obsidian text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  <span>{item.label}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[11px]',
                      filter === item.key
                        ? 'bg-white/15 text-white'
                        : 'bg-slate-100 text-slate-700',
                    )}
                  >
                    {item.count}
                  </span>
                </button>
              ))}
            </div>
          </CardHeader>

          <CardContent className="p-5">
            {loading ? (
              <div className="py-12 text-center text-sm text-muted-foreground">
                Loading inactivity alerts...
              </div>
            ) : filteredAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <CheckCircle2 className="mb-3 h-10 w-10 text-brand-teal" />
                <p className="text-sm font-semibold text-slate-900">
                  No alerts in &ldquo;{filter}&rdquo;
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Run an inactivity scan or switch filters to review other alerts.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredAlerts.map((alert) => {
                  const busy = updatingId === alert.id;
                  return (
                    <div
                      key={alert.id}
                      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {alert.student_name || alert.username}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            @{alert.username}
                            {alert.roll_number ? ` • ${alert.roll_number}` : ''}
                          </span>
                          <Badge variant={SEVERITY_BADGE[alert.severity]}>
                            <AlertTriangle className="mr-1 h-3 w-3" />
                            {alert.severity.toUpperCase()}
                          </Badge>
                          <Badge variant={STATUS_BADGE[alert.status]}>
                            {alert.status}
                          </Badge>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          <span>
                            Type: <strong className="font-medium text-slate-800">{alert.alert_type}</strong>
                          </span>
                          <span>
                            Inactive: <strong className="font-medium text-slate-800">{alert.days_inactive} days</strong>
                          </span>
                          <span>
                            Last activity: <strong className="font-medium text-slate-800">{alert.last_activity || 'N/A'}</strong>
                          </span>
                        </div>

                        {alert.platforms_affected && alert.platforms_affected.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <span className="text-xs text-muted-foreground">Platforms:</span>
                            {alert.platforms_affected.map((platform) => (
                              <Badge key={platform} variant="outline" className="text-[11px]">
                                {platform}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                        {alert.status === 'active' && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleStatusChange(alert.id, 'acknowledged')}
                          >
                            Acknowledge
                          </Button>
                        )}
                        {alert.status !== 'resolved' && (
                          <Button
                            variant="teal"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleStatusChange(alert.id, 'resolved')}
                          >
                            Resolve
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
