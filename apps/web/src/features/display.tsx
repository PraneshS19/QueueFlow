import { useQuery } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useOrganisationTime } from '@/hooks/use-organisation-time';
import { useEffect, useState } from 'react';
import { ArrowRight, Clock3, Maximize2 } from 'lucide-react';
import { Logo } from '@/app/layout';
import { useConnection, useSnapshot } from '@/app/providers/data';
import { Badge, LiveBadge, QRPanel } from '@/components/common';
import { Button } from '@/components/ui/button';
import { ErrorMessage, Loading } from '@/components/feedback';
export function DisplayPage() {
  const time = useOrganisationTime();
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const { data, error, isLoading } = useSnapshot();
  const connected = useConnection();
  const [now, setNow] = useState(new Date());
  const [fullscreen, setFullscreen] = useState(false);
  const [fullscreenError, setFullscreenError] = useState('');
  useEffect(() => {
    const update = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load display.')} />;
  const serving = data.tickets.filter((t) => ['CALLED', 'SERVING'].includes(t.status));
  return (
    <main className="public-display">
      <header>
        <Logo />
        <span>
          {settings?.name || 'College service centre'}{' '}
          <span className="display-location">/ Student service centre</span>
        </span>
        <div>
          <LiveBadge connected={connected} />
          <time>{time(now.toISOString())}</time>
          <Button
            variant="ghost"
            size="icon"
            aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            disabled={!document.fullscreenEnabled}
            onClick={async () => {
              try {
                setFullscreenError('');
                if (document.fullscreenElement) await document.exitFullscreen();
                else await document.documentElement.requestFullscreen();
              } catch {
                setFullscreenError(
                  'Fullscreen is unavailable in this browser. The queue board continues updating.',
                );
              }
            }}
          >
            <Maximize2 />
          </Button>
        </div>
      </header>
      {fullscreenError && (
        <p className="notice" role="status">
          {fullscreenError}
        </p>
      )}
      <div className="display-title">
        <span className="eyebrow">A LITTLE CLOSER TO YOUR TURN</span>
        <h1>
          Now serving<span>.</span>
        </h1>
        <p>When your number appears, head to your counter.</p>
      </div>
      <section className="serving-grid" aria-live="polite">
        {serving.length ? (
          serving.map((t) => (
            <div className="display-token" key={t.id}>
              <span>{data.services.find((s) => s.id === t.serviceId)?.name}</span>
              <strong>{t.number}</strong>
              <div>
                <span>{data.counters.find((c) => c.id === t.counterId)?.name}</span>
                <ArrowRight size={28} />
              </div>
            </div>
          ))
        ) : (
          <div className="display-empty">
            <Clock3 size={44} />
            <h2>We’ll be with you shortly.</h2>
            <p>Called token numbers will appear here.</p>
          </div>
        )}
      </section>
      <section className="display-recent" aria-label="Recently called tokens">
        <h2>Recently called</h2>
        <div>
          {data.tickets
            .filter((t) => t.calledAt && !['CALLED', 'SERVING', 'WAITING'].includes(t.status))
            .sort((a, b) => Date.parse(b.calledAt!) - Date.parse(a.calledAt!))
            .slice(0, 6)
            .map((t) => (
              <span key={t.id}>
                <strong>{t.number}</strong>
                {data.counters.find((c) => c.id === t.counterId)?.name}
              </span>
            ))}
          {!data.tickets.some(
            (t) => t.calledAt && !['CALLED', 'SERVING', 'WAITING'].includes(t.status),
          ) && <p>Recent calls will appear here.</p>}
        </div>
      </section>
      <div className="display-bottom">
        <section className="panel">
          <h2>Coming up next</h2>
          <div className="upcoming-tokens">
            {data.tickets
              .filter((t) => t.status === 'WAITING')
              .slice(0, 6)
              .map((t) => (
                <div key={t.id}>
                  <strong>{t.number}</strong>
                  <span>{data.services.find((s) => s.id === t.serviceId)?.name}</span>
                </div>
              ))}
          </div>
        </section>
        <QRPanel large />
      </div>
      <footer>
        <span>Please have your documents ready. Thank you for your patience.</span>
        <Badge tone="lavender">Your time, back in your hands.</Badge>
      </footer>
    </main>
  );
}
