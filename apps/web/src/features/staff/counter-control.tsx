import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
import { Badge } from '@/components/common';
import { ErrorMessage } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { api } from '@/services/api';
import { useOrganisationTime } from '@/hooks/use-organisation-time';
export function CounterControl({ counter, data }: { counter: Counter; data: Snapshot }) {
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
