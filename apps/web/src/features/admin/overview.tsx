import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Download,
  Monitor,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Bar,
  BarChart,
} from 'recharts';
import { useSnapshot } from '@/app/providers/data';
import { Badge, EmptyState, PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { QueueTable } from '@/features/staff/workspace';
import { isDemo } from '@/services/api';
export function AdminOverview() {
  const { data, error, isLoading } = useSnapshot();
  const path = useLocation().pathname;
  const analytics = path.endsWith('/analytics');
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load overview.')} />;
  const { overview: o } = data;
  const stats = [
    ['Customers today', o.total, Users, 'lavender'],
    ['Currently waiting', o.waiting, Clock3, 'peach'],
    ['Completed services', o.completed, CheckCircle2, 'lime'],
    ['Active counters', data.counters.filter((c) => c.open).length, Monitor, 'blue'],
  ] as const;
  const exportCsv = () => {
    const rows = [
      ['token', 'service', 'status', 'joinedAt', 'calledAt', 'completedAt'],
      ...data.tickets.map((t) => [
        t.number,
        data.services.find((s) => s.id === t.serviceId)?.name || '',
        t.status,
        t.joinedAt,
        t.calledAt || '',
        t.completedAt || '',
      ]),
    ];
    const value = rows
      .map((row) => row.map((s) => `"${s.replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([value], { type: 'text/csv' }));
    a.download = 'queueflow-tickets.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <PageHeading
        eyebrow={analytics ? 'A CLEARER VIEW OF YOUR CENTRE' : 'EVERY LITTLE MOMENT COUNTS'}
        title={analytics ? 'The story behind the flow.' : 'A calmer campus, at a glance.'}
        description={
          isDemo
            ? 'Preview analytics · Deterministic sample activity, not operational records.'
            : 'Today’s operational activity, drawn from recorded queue events.'
        }
        action={
          <Button variant="secondary" onClick={exportCsv}>
            <Download size={16} />
            Export records
          </Button>
        }
      />
      <div className="metric-grid">
        {stats.map(([title, value, Icon, tone]) => (
          <div className={`metric-card metric-${tone}`} key={title}>
            <span className="metric-title">
              {title}
              <Icon size={19} />
            </span>
            <strong>{value.toLocaleString()}</strong>
            <span className="metric-caption">
              {title === 'Active counters'
                ? `${data.counters.length} counters configured`
                : 'Recorded today'}
            </span>
          </div>
        ))}
      </div>
      <div className="analytics-layout">
        <section className="panel traffic-panel">
          <div className="section-heading">
            <div>
              <h2>Campus in motion</h2>
              <p>Customer arrivals throughout the day</p>
            </div>
            <Badge tone="lavender">{isDemo ? 'Sample day' : 'Today'}</Badge>
          </div>
          {o.hourly.length ? (
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={o.hourly} margin={{ top: 15, right: 12, left: -28, bottom: 0 }}>
                  <defs>
                    <linearGradient id="traffic-fill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7256d8" stopOpacity={0.25} />
                      <stop offset="100%" stopColor="#7256d8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 6" vertical={false} stroke="#e1e4ef" />
                  <XAxis
                    dataKey="hour"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: '#606a83', fontSize: 11 }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                    tick={{ fill: '#606a83', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: 14, border: '1px solid #dce2ef', fontSize: 12 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="arrivals"
                    name="Arrivals"
                    stroke="#7256d8"
                    strokeWidth={3}
                    fill="url(#traffic-fill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Completed"
                    stroke="#526caa"
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              title="Your story starts here."
              description="Traffic trends appear as customers join the queue."
            />
          )}
          <div className="chart-legend">
            <span>
              <i />
              Customer arrivals
            </span>
            <span>
              <i />
              Completed services
            </span>
          </div>
        </section>
        <section className="insight-panel">
          <span className="insight-icon">
            <Sparkles size={22} />
          </span>
          <Badge tone="lavender">ML INSIGHTS</Badge>
          <h2>
            Better estimates.
            <br />
            Built on real learning.
          </h2>
          <p>
            Models learn from queue history. Until enough observations are available, capacity-based
            estimates keep things moving.
          </p>
          <div className="insight-status">
            <span className="dot-gray" />
            Insufficient operational data
          </div>
          <Button variant="secondary" asChild>
            <Link to="/admin/predictions">
              Explore model insights
              <ArrowRight size={16} />
            </Link>
          </Button>
        </section>
      </div>
      <div className="dashboard-lower">
        <section className="panel service-performance">
          <div className="section-heading">
            <h2>Every service, in sync</h2>
            <Link className="text-link" to="/admin/services">
              Manage
              <ArrowUpRight size={15} />
            </Link>
          </div>
          {data.services.map((s, i) => (
            <div className="service-performance-row" key={s.id}>
              <span className={`service-dot service-dot-${i % 4}`} />
              <div>
                <strong>{s.name}</strong>
                <span>{s.activeCounters} counters open</span>
              </div>
              <div className="mini-bar">
                <i
                  style={{ width: `${Math.max(3, (s.waiting / Math.max(1, o.waiting)) * 100)}%` }}
                />
              </div>
              <strong>
                {s.waiting}
                <small>waiting</small>
              </strong>
            </div>
          ))}
        </section>
        <section className="panel quick-health">
          <span className="eyebrow">THE PACE OF TODAY</span>
          <h2>
            Room to improve.
            <br />
            Data to guide you.
          </h2>
          <div className="health-row">
            <span>Average wait</span>
            <strong>
              {o.averageWait === null ? 'No completed observations' : `${o.averageWait} min`}
            </strong>
          </div>
          <div className="health-row">
            <span>Average service</span>
            <strong>
              {o.averageService === null ? 'No completed observations' : `${o.averageService} min`}
            </strong>
          </div>
          <div className="health-row">
            <span>No shows</span>
            <strong>{o.missed}</strong>
          </div>
          <div className="health-row">
            <span>Cancellation rate</span>
            <strong>{o.total ? Math.round((o.cancelled / o.total) * 100) : 0}%</strong>
          </div>
        </section>
      </div>
      {analytics && (
        <>
          <section className="panel">
            <h2>Service distribution</h2>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.services.map((s) => ({
                    name: s.name,
                    customers: data.tickets.filter((t) => t.serviceId === s.id).length,
                  }))}
                >
                  <CartesianGrid vertical={false} strokeDasharray="4 5" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="customers" fill="#7256d8" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <QueueTable data={data} history />
        </>
      )}
    </>
  );
}
