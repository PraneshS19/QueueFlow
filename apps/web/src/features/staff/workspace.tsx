import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Clock3,
  Megaphone,
  Monitor,
  Pause,
  Play,
  RotateCw,
  UserX,
} from 'lucide-react';
import type { Counter, Snapshot } from '@queueflow/contracts';
import { useSnapshot, useUser } from '@/app/providers/data';
import { Badge, EmptyState, PageHeading } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { api } from '@/services/api';
import { useOrganisationTime } from '@/hooks/use-organisation-time';
export function QueueTable({
  data,
  history = false,
  serviceId,
}: {
  data: Snapshot;
  history?: boolean;
  serviceId?: string;
}) {
  const time = useOrganisationTime();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const historical = useQuery({
    queryKey: ['history', page, search],
    queryFn: () => api.history(page + 1, search),
    enabled: history,
    refetchInterval: 15000,
  });
  const services = history ? historical.data?.services || data.services : data.services;
  const source = history ? historical.data?.tickets || [] : data.tickets;
  const filtered = source.filter(
    (t) =>
      (!serviceId || t.serviceId === serviceId) &&
      (history
        ? ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(t.status)
        : ['WAITING', 'CALLED', 'SERVING'].includes(t.status)) &&
      `${t.number} ${services.find((s) => s.id === t.serviceId)?.name}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const total = history ? historical.data?.total || 0 : filtered.length;
  return (
    <div className="panel queue-table">
      <div className="table-toolbar">
        <h3>
          {history ? 'Service history' : 'People in the queue'}{' '}
          <span className="count-bubble">{total}</span>
        </h3>
        <input
          aria-label="Search tokens"
          placeholder="Search token or service…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
      </div>
      <ErrorMessage error={history ? historical.error : null} />
      {history && historical.isLoading ? (
        <Loading />
      ) : !filtered.length ? (
        <EmptyState
          title={history ? 'A fresh start.' : 'All caught up.'}
          description={
            history
              ? 'Completed services will appear here.'
              : 'There are no matching tickets in this queue.'
          }
        />
      ) : (
        <>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Service</th>
                  <th>Joined</th>
                  <th>Status</th>
                  <th>Position</th>
                </tr>
              </thead>
              <tbody>
                {(history ? filtered : filtered.slice(page * 10, page * 10 + 10)).map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong className="token-cell">{t.number}</strong>
                    </td>
                    <td>{services.find((s) => s.id === t.serviceId)?.name}</td>
                    <td>{time(t.joinedAt, history)}</td>
                    <td>
                      <Badge
                        tone={
                          t.status === 'WAITING'
                            ? 'peach'
                            : t.status === 'COMPLETED'
                              ? 'live'
                              : 'lavender'
                        }
                      >
                        {t.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td>{t.position ? `#${t.position}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <span>
              {filtered.length} tickets · Page {page + 1} of {Math.ceil(filtered.length / 10)}
            </span>
            <div>
              <Button size="sm" variant="ghost" disabled={!page} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={(page + 1) * 10 >= total}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function CounterControl({ counter, data }: { counter: Counter; data: Snapshot }) {
  const time = useOrganisationTime();
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notice, setNotice] = useState('');
  const current = data.tickets.find((t) => t.id === counter.tokenId);
  const service = data.services.find((s) => s.id === counter.serviceId);
  const waiting = data.tickets.filter(
    (t) => t.serviceId === counter.serviceId && t.status === 'WAITING',
  );
  const action = useMutation({
    mutationFn: ({ kind, value }: { kind: 'counter' | 'token'; value: string }) =>
      kind === 'counter'
        ? api.counter(counter.id, value as 'open' | 'close' | 'call-next')
        : api.token(current!.id, value as 'recall' | 'start' | 'complete' | 'no-show'),
    onSuccess: async (_, variables) => {
      setConfirm(false);
      setNotice(
        variables.value === 'recall' ? `${current?.number} recalled. Customer notified.` : '',
      );
      await client.invalidateQueries();
    },
  });
  useEffect(() => {
    const update = () =>
      setSeconds(
        current?.startedAt
          ? Math.max(0, Math.floor((Date.now() - Date.parse(current.startedAt)) / 1000))
          : 0,
      );
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [current?.startedAt]);
  const act = (kind: 'counter' | 'token', value: string) => action.mutate({ kind, value });
  return (
    <section className="panel counter-control">
      <div className="counter-control-header">
        <div>
          <span className="eyebrow">YOUR SERVICE DESK</span>
          <h2>{counter.name}</h2>
          <p>{service?.name}</p>
        </div>
        <Badge tone={counter.open ? 'live' : 'neutral'}>{counter.open ? 'Open' : 'Closed'}</Badge>
      </div>
      <div className="current-customer">
        <span className="eyebrow">{current ? 'CURRENT CUSTOMER' : 'READY WHEN YOU ARE'}</span>
        {current ? (
          <>
            <strong className="staff-token">{current.number}</strong>
            <Badge tone="lavender">
              {current.status === 'CALLED' ? 'Called to counter' : 'Service in progress'}
            </Badge>
            <p>Joined at {time(current.joinedAt)}</p>
            {current.status === 'SERVING' && (
              <div className="service-timer">
                <Clock3 size={17} />
                {String(Math.floor(seconds / 60)).padStart(2, '0')}:
                {String(seconds % 60).padStart(2, '0')}
              </div>
            )}
          </>
        ) : (
          <>
            <span className="ready-icon">
              <Monitor size={40} />
            </span>
            <h3>{counter.open ? 'A little help goes a long way.' : 'Your counter is closed.'}</h3>
            <p>
              {counter.open
                ? 'Call the next person when you’re ready.'
                : 'Open your counter to welcome customers.'}
            </p>
          </>
        )}
      </div>
      <ErrorMessage error={action.error} />
      {notice && (
        <div className="success-message" role="status">
          {notice}
        </div>
      )}
      <div className="counter-actions">
        {!current ? (
          <Button
            disabled={action.isPending || (counter.open && (!waiting.length || service?.paused))}
            onClick={() => act('counter', counter.open ? 'call-next' : 'open')}
          >
            <Megaphone size={19} />
            {counter.open ? 'Call next customer' : 'Open counter'}
            <ArrowRight size={18} />
          </Button>
        ) : current.status === 'CALLED' ? (
          <>
            <Button disabled={action.isPending} onClick={() => act('token', 'start')}>
              <Play size={18} />
              Start service
            </Button>
            <div className="split-actions">
              <Button
                variant="secondary"
                disabled={action.isPending}
                onClick={() => act('token', 'recall')}
              >
                <RotateCw size={16} />
                Recall token
              </Button>
              <Button variant="ghost" disabled={action.isPending} onClick={() => setConfirm(true)}>
                <UserX size={16} />
                No show
              </Button>
            </div>
          </>
        ) : (
          <Button disabled={action.isPending} onClick={() => act('token', 'complete')}>
            <Check size={19} />
            Complete service
          </Button>
        )}
        {counter.open && !current && (
          <Button
            variant="ghost"
            disabled={action.isPending}
            onClick={() => act('counter', 'close')}
          >
            <Pause size={16} />
            Pause / close counter
          </Button>
        )}
      </div>
      <div className="counter-stats">
        <div>
          <strong>{waiting.length}</strong>
          <span>Waiting</span>
        </div>
        <div>
          <strong>
            {
              data.tickets.filter((t) => t.counterId === counter.id && t.status === 'COMPLETED')
                .length
            }
          </strong>
          <span>Completed</span>
        </div>
        <div>
          <strong>{service?.averageMinutes}m</strong>
          <span>Baseline service</span>
        </div>
      </div>
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Mark this customer as a no-show?"
        description="This releases the counter and ends the customer’s current ticket."
      >
        <ErrorMessage error={action.error} />
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Go back
          </Button>
          <Button
            variant="destructive"
            disabled={action.isPending}
            onClick={() => act('token', 'no-show')}
          >
            Mark no-show
          </Button>
        </div>
      </Modal>
    </section>
  );
}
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
  const counter = data.counters.find((c) => c.id === selected) || data.counters[0];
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
              onChange={(e) => setSelected(e.target.value)}
            >
              {data.counters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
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
                {c.tokenId ? 'Serving a customer' : 'Available to select'}
              </p>
              <Button
                variant="secondary"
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
          <CounterControl counter={counter} data={data} />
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
          title="No counters assigned yet."
          description="An administrator can create a counter for your service."
        />
      )}
    </>
  );
}
