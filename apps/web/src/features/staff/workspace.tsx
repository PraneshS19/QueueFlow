import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Monitor } from 'lucide-react';
import type { Counter } from '@queueflow/contracts';
import { useSnapshot, useUser } from '@/app/providers/data';
import { Badge, EmptyState, PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { useOrganisationTime } from '@/hooks/use-organisation-time';
import { CounterControl } from './counter-control';
import { QueueTable } from './queue-table';
export { QueueTable } from './queue-table';
export function StaffPage() {
  const time = useOrganisationTime();
  const { data, error, isLoading } = useSnapshot();
  const { data: user } = useUser();
  const location = useLocation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(
    () => sessionStorage.getItem('qf:selected-counter') || '',
  );
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load counters.')} />;
  const canOperate = (c: Counter) =>
    user?.role === 'ADMIN' || !c.open || !c.ownerId || c.ownerId === user?.id;
  const counter =
    data.counters.find((c) => c.id === selected && canOperate(c)) ||
    data.counters.find((c) => c.open && c.ownerId === user?.id) ||
    data.counters.find(canOperate);
  const history = location.pathname.endsWith('/history');
  const queue = location.pathname.endsWith('/queue');
  const counters = location.pathname.endsWith('/counters');
  return (
    <>
      <PageHeading
        eyebrow="MAKE SOMEONE’S DAY A LITTLE EASIER"
        title={
          history
            ? 'A day of good service.'
            : queue
              ? 'Keep the queue flowing.'
              : counters
                ? 'Find your service desk.'
                : `Hello, ${user?.name.split(' ')[0] || 'there'}.`
        }
        description={
          history
            ? 'Completed, missed and cancelled tickets.'
            : queue
              ? 'A clear view of everyone waiting for help.'
              : 'Your counter, your queue, and a little room to focus.'
        }
        action={
          <label className="counter-picker">
            Working at
            <select
              aria-label="Select counter"
              value={counter?.id || ''}
              onChange={(e) => {
                setSelected(e.target.value);
                sessionStorage.setItem('qf:selected-counter', e.target.value);
              }}
            >
              {data.counters.map((c) => (
                <option key={c.id} value={c.id} disabled={!canOperate(c)}>
                  {c.name}
                  {!canOperate(c) ? ' · In use by a teammate' : ''}
                </option>
              ))}
            </select>
          </label>
        }
      />
      {history || queue ? (
        <QueueTable data={data} history={history} />
      ) : counters ? (
        <div className="counter-grid">
          {data.counters.map((c) => (
            <div className="panel" key={c.id}>
              <Monitor className="purple-icon" />
              <h2>{c.name}</h2>
              <p>{data.services.find((s) => s.id === c.serviceId)?.name}</p>
              <Badge tone={c.open ? 'live' : 'neutral'}>{c.open ? 'Open' : 'Closed'}</Badge>
              <p className="small-note">
                {!canOperate(c)
                  ? 'Assigned to another teammate'
                  : c.tokenId
                    ? 'Serving a customer'
                    : 'Available to select'}
              </p>
              <Button
                variant="secondary"
                disabled={!canOperate(c)}
                onClick={() => {
                  sessionStorage.setItem('qf:selected-counter', c.id);
                  setSelected(c.id);
                  navigate('/staff');
                }}
              >
                Select counter
              </Button>
            </div>
          ))}
        </div>
      ) : counter ? (
        <div className="staff-layout">
          <CounterControl key={counter.id} counter={counter} data={data} />
          <div>
            <div className="next-panel">
              <span className="eyebrow">UP NEXT</span>
              <h2>A friendly face, soon.</h2>
              <div className="upcoming-list">
                {data.tickets
                  .filter((t) => t.serviceId === counter.serviceId && t.status === 'WAITING')
                  .slice(0, 4)
                  .map((t, i) => (
                    <div key={t.id}>
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <strong>{t.number}</strong>
                      <small>Joined {time(t.joinedAt)}</small>
                      {i === 0 && <Badge tone="lavender">Next</Badge>}
                    </div>
                  ))}
              </div>
              {!data.tickets.some(
                (t) => t.serviceId === counter.serviceId && t.status === 'WAITING',
              ) && (
                <EmptyState
                  title="A moment to breathe."
                  description="No one is waiting for this service."
                />
              )}
            </div>
            <div className="panel recent-activity">
              <span className="eyebrow">RECENT ACTIVITY</span>
              <h3>The flow of your day</h3>
              {data.tickets
                .filter((t) => t.counterId === counter.id)
                .slice(-5)
                .reverse()
                .map((t) => (
                  <div className="activity-row" key={t.id}>
                    <span className="activity-dot" />
                    <span>
                      <strong>{t.number}</strong> · {t.status.toLowerCase().replace('_', ' ')}
                    </span>
                    <small>{time(t.completedAt || t.startedAt || t.calledAt || t.joinedAt)}</small>
                  </div>
                ))}
              {!data.tickets.some((t) => t.counterId === counter.id) && (
                <p>Actions at this counter will appear here.</p>
              )}
            </div>
          </div>
        </div>
      ) : (
        <EmptyState
          title={data.counters.length ? 'Your teammates are on it.' : 'No counters configured yet.'}
          description={
            data.counters.length
              ? 'Every open desk is currently assigned to another teammate. A desk becomes available when they close it.'
              : 'An administrator can create a counter for your service.'
          }
        />
      )}
    </>
  );
}
