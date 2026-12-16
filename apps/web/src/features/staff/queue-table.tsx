import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Snapshot } from '@queueflow/contracts';
import { Badge, EmptyState } from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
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
          <div
            className="table-scroll"
            role="region"
            aria-label={history ? 'Service history records' : 'Active queue records'}
            tabIndex={0}
          >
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
              {total} tickets · Page {page + 1} of {Math.max(1, Math.ceil(total / 10))}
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
