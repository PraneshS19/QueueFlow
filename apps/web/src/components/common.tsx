import { ArrowRight, Check, CircleHelp, Wifi, WifiOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Button } from './ui/button';
import { isDemo } from '@/services/api';
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: string }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export function LiveBadge({ connected = true }: { connected?: boolean }) {
  return (
    <Badge tone={connected ? 'live' : 'peach'}>
      {connected ? <Wifi size={13} /> : <WifiOff size={13} />}{' '}
      {isDemo ? 'Demo preview' : connected ? 'Live updates' : 'Reconnecting'}
    </Badge>
  );
}
export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </header>
  );
}
export function EmptyState({
  title,
  description,
  action,
  level = 3,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  level?: 1 | 3;
  icon?: ReactNode;
}) {
  const Heading = level === 1 ? 'h1' : 'h3';
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon || <Check />}</span>
      <Heading>{title}</Heading>
      <p>{description}</p>
      {action}
    </div>
  );
}
export function QRPanel({ serviceId, large = false }: { serviceId?: string; large?: boolean }) {
  const url = `${window.location.origin}${serviceId ? `/join/${serviceId}` : '/services'}`;
  return (
    <div className={`qr-panel ${large ? 'qr-large' : ''}`}>
      <div className="qr-code">
        <QRCodeSVG
          value={url}
          size={large ? 160 : 84}
          marginSize={1}
          level="M"
          title="Scan to join the queue"
        />
      </div>
      <div>
        <span className="eyebrow">SCAN. JOIN. RELAX.</span>
        <h3>A shorter way to wait.</h3>
        <p>Scan to open QueueFlow on your phone.</p>
        <a href={url}>
          Open queue <ArrowRight size={14} />
        </a>
      </div>
    </div>
  );
}
export function HelpPanel() {
  return (
    <div className="help-panel">
      <CircleHelp size={19} />
      <div>
        <strong>A little help?</strong>
        <p>
          Visit the welcome desk at the service centre. We're happy to point you in the right
          direction.
        </p>
      </div>
    </div>
  );
}
export function BackToServices() {
  return (
    <Button variant="secondary" asChild>
      <Link to="/services">
        Explore services <ArrowRight size={17} />
      </Link>
    </Button>
  );
}
