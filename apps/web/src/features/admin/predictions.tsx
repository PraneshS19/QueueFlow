import { useQuery } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import { Badge, EmptyState, PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { isDemo, request } from '@/services/api';
type Score = { mae: number; rmse: number; r2: number };
type Model = {
  version: string;
  name: string;
  source: string;
  active: boolean;
  metrics: Record<string, { validation: Score; test: Score }>;
};
type Forecast = {
  status: string;
  observations: number;
  forecast: { weekday: number; hour: number; arrivals: number }[];
};
export function PredictionsPage() {
  const models = useQuery({
    queryKey: ['models'],
    queryFn: () =>
      isDemo ? Promise.resolve([] as Model[]) : request<Model[]>('/admin/model-performance'),
  });
  const insights = useQuery({
    queryKey: ['predictions'],
    queryFn: () =>
      isDemo
        ? Promise.resolve({
            status: 'insufficient_data',
            observations: 0,
            forecast: [],
          } as Forecast)
        : request<Forecast>('/admin/predictions'),
  });
  if (models.isLoading) return <Loading />;
  const model = models.data?.find((model) => model.active) || models.data?.[0];
  return (
    <>
      <PageHeading
        eyebrow="THOUGHTFUL TECHNOLOGY. HONEST INSIGHTS."
        title="A little foresight goes a long way."
        description="Better waiting-time estimates, grounded in measured queue behaviour."
      />
      <ErrorMessage error={models.error || insights.error} />
      <div className="prediction-hero panel">
        <span className="prediction-orb">
          <Sparkles size={46} />
        </span>
        <div>
          <Badge tone="lavender">
            {model?.source === 'synthetic'
              ? 'SYNTHETIC EXPERIMENT · NOT OPERATIONAL ACCURACY'
              : 'LEARNING STARTS WITH GOOD DATA'}
          </Badge>
          <h2>
            {model
              ? 'Measured, compared, documented.'
              : 'A baseline today. Better predictions tomorrow.'}
          </h2>
          <p>
            {model
              ? `${model.name.replaceAll('_', ' ')} selected on chronological validation data. ${model.active ? 'Validated model is active.' : 'Capacity baseline remains active for operational tickets.'}`
              : 'QueueFlow estimates your wait using active counters, people ahead and expected service duration.'}
          </p>
        </div>
      </div>
      <div className="dashboard-lower">
        <section className="panel">
          <h2>Model comparison</h2>
          <p>
            {model
              ? `Version ${model.version} · ${model.source} observations · Held-out test metrics`
              : 'Evaluation metrics appear after a trusted offline training run is registered.'}
          </p>
          <div
            className="table-scroll"
            role="region"
            aria-label="Model comparison data"
            tabIndex={0}
          >
            <table>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>MAE (min)</th>
                  <th>RMSE (min)</th>
                  <th>R²</th>
                </tr>
              </thead>
              <tbody>
                {model
                  ? Object.entries(model.metrics).map(([name, metrics]) => (
                      <tr key={name}>
                        <td>
                          {name.replaceAll('_', ' ')}
                          {name === model.name && <Badge tone="lavender">Selected</Badge>}
                        </td>
                        <td>{metrics.test.mae.toFixed(2)}</td>
                        <td>{metrics.test.rmse.toFixed(2)}</td>
                        <td>{metrics.test.r2.toFixed(3)}</td>
                      </tr>
                    ))
                  : [
                      'Capacity baseline',
                      'Linear regression',
                      'Random forest',
                      'Gradient boosting',
                    ].map((name) => (
                      <tr key={name}>
                        <td>{name}</td>
                        <td>—</td>
                        <td>—</td>
                        <td>—</td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          <p className="small-note">
            MAE is average absolute waiting-time error. Synthetic results do not establish
            real-world performance.
          </p>
        </section>
        <section className="panel">
          <h2>Peak-hour forecast</h2>
          {insights.data?.status === 'ready' ? (
            <>
              <p>
                Seasonal historical-average arrivals · weekdays and hours with at least four
                observed dates.
              </p>
              <p className="small-note">
                Highest expected arrivals first. Scroll to review all hourly estimates.
              </p>
              <div
                className="forecast-scroll"
                role="region"
                aria-label="Hourly arrival forecasts"
                tabIndex={0}
              >
                <div className="forecast-grid">
                  {[...insights.data.forecast]
                    .sort(
                      (a, b) => b.arrivals - a.arrivals || a.weekday - b.weekday || a.hour - b.hour,
                    )
                    .map((row) => (
                      <div
                        key={`${row.weekday}-${row.hour}`}
                        style={{
                          background: `rgba(114,86,216,${Math.min(0.35, 0.05 + row.arrivals / 100)})`,
                        }}
                      >
                        <strong>
                          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][row.weekday]}{' '}
                          {row.hour}:00
                        </strong>
                        <span>{row.arrivals} arrivals</span>
                      </div>
                    ))}
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title="A little more history first."
              description={
                insights.data?.status === 'unavailable'
                  ? 'The inference service is temporarily unavailable. Queue operations continue normally.'
                  : `${insights.data?.observations || 0} recorded arrivals. Forecasts use completed local activity days; the current day is excluded. Multiple weeks are needed.`
              }
            />
          )}
        </section>
      </div>
    </>
  );
}
