import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState, PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { isDemo, request } from '@/services/api';
type Analytics = {
  days: number;
  total: number;
  daily: { date: string; arrivals: number; completed: number; averageWait: number | null }[];
  heatmap: { weekday: number; hour: number; arrivals: number }[];
  comparisons: { number: string; predicted: number; actual: number; source: string }[];
  utilisation: { counter: string; percent: number }[];
  distribution: { service: string; count: number }[];
};
export function AnalyticsPage() {
  const [days, setDays] = useState(7);
  const { data, error, isLoading } = useQuery({
    queryKey: ['analytics', days],
    queryFn: () =>
      isDemo
        ? Promise.resolve({
            days,
            total: 0,
            daily: [],
            heatmap: [],
            comparisons: [],
            utilisation: [],
            distribution: [],
          } as Analytics)
        : request<Analytics>(`/admin/analytics?days=${days}`),
  });
  return (
    <>
      <PageHeading
        eyebrow="THE STORY BEHIND THE FLOW"
        title="Every wait has something to teach us."
        description={
          isDemo
            ? 'Historical analytics require real queue observations.'
            : 'Recorded arrivals, service pace, counter utilisation and prediction errors.'
        }
        action={
          <label className="counter-picker">
            Date range
            <select
              aria-label="Analytics date range"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </label>
        }
      />
      <ErrorMessage error={error} />
      {isLoading ? (
        <Loading />
      ) : !data?.total ? (
        <EmptyState
          title="A little history goes a long way."
          description="Analytics will appear as your centre records queue activity. No operational history is fabricated."
        />
      ) : (
        <>
          <div className="dashboard-lower">
            <section className="panel">
              <h2>Arrival cohorts & outcomes</h2>
              <p className="small-note">
                Completions belong to the date the ticket joined. The overview counts completion
                events on the day they occur.
              </p>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.daily}>
                    <CartesianGrid strokeDasharray="4 6" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Area dataKey="arrivals" stroke="#7256d8" fill="#e8e3fa" />
                    <Area dataKey="completed" stroke="#587a37" fill="#dce9cc" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="panel">
              <h2>Average waiting time</h2>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.daily}>
                    <CartesianGrid strokeDasharray="4 6" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis
                      unit="m"
                      tickFormatter={(value: number) => Number(value.toFixed(2)).toString()}
                    />
                    <Tooltip />
                    <Line
                      dataKey="averageWait"
                      name="Wait (minutes)"
                      stroke="#7256d8"
                      strokeWidth={3}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
          <div className="dashboard-lower">
            <section className="panel">
              <h2>Counter utilisation</h2>
              <p className="small-note">
                Recorded service time / counter-open time within this period, including active
                service so far.
              </p>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.utilisation}>
                    <CartesianGrid vertical={false} strokeDasharray="4 6" />
                    <XAxis
                      dataKey="counter"
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value: string) =>
                        value.length > 14 ? `${value.slice(0, 13)}…` : value
                      }
                    />
                    <YAxis domain={[0, 100]} unit="%" />
                    <Tooltip />
                    <Bar
                      dataKey="percent"
                      name="Utilisation %"
                      fill="#9b86c6"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
            <section className="panel">
              <h2>Service distribution</h2>
              <div className="chart-container" style={{ overflowY: 'auto' }}>
                <ResponsiveContainer
                  width="100%"
                  height={Math.max(225, data.distribution.length * 40)}
                >
                  <BarChart data={data.distribution} layout="vertical" margin={{ left: 25 }}>
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis
                      dataKey="service"
                      type="category"
                      width={100}
                      interval={0}
                      tick={{ fontSize: 12 }}
                      tickFormatter={(value: string) =>
                        value.length > 13 ? `${value.slice(0, 12)}…` : value
                      }
                    />
                    <Tooltip />
                    <Bar dataKey="count" name="Arrivals" fill="#91a9ca" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
          <section className="panel">
            <h2>Recorded service data</h2>
            <p className="small-note">
              Full names and recorded counts, available without hovering over a chart.
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Arrivals</th>
                  </tr>
                </thead>
                <tbody>
                  {data.distribution.map((row, index) => (
                    <tr key={`${row.service}-${index}`}>
                      <th scope="row">{row.service}</th>
                      <td>{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Counter</th>
                    <th scope="col">Utilisation</th>
                  </tr>
                </thead>
                <tbody>
                  {data.utilisation.map((row, index) => (
                    <tr key={`${row.counter}-${index}`}>
                      <th scope="row">{row.counter}</th>
                      <td>{row.percent.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel">
            <h2>Weekly peak-hour pattern</h2>
            <p>Recorded arrivals by weekday and local hour.</p>
            <div className="forecast-grid">
              {data.heatmap.map((row) => (
                <div
                  key={`${row.weekday}-${row.hour}`}
                  style={{
                    background: `rgba(114,86,216,${Math.min(0.4, 0.07 + row.arrivals / 100)})`,
                    color: 'var(--ink)',
                  }}
                >
                  <strong>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][row.weekday]} {row.hour}:00
                  </strong>
                  <span style={{ color: 'inherit' }}>{row.arrivals} arrivals</span>
                </div>
              ))}
            </div>
          </section>
          <section className="panel">
            <h2>Predicted vs actual waiting time</h2>
            {data.comparisons.length ? (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.comparisons}>
                    <CartesianGrid vertical={false} strokeDasharray="4 6" />
                    <XAxis dataKey="number" tick={{ fontSize: 10 }} />
                    <YAxis unit="m" />
                    <Tooltip />
                    <Legend />
                    <Line dataKey="predicted" stroke="#7256d8" />
                    <Line dataKey="actual" stroke="#527331" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <EmptyState
                title="Waiting for complete observations."
                description="Prediction comparisons appear after tickets with saved estimates have been called."
              />
            )}
          </section>
        </>
      )}
    </>
  );
}
