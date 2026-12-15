import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bell,
  Check,
  Clock3,
  Coffee,
  MapPin,
  ShieldCheck,
  Ticket,
  Users,
  Volume2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useConnection, useSnapshot, useTicket } from '@/app/providers/data';
import {
  Badge,
  BackToServices,
  EmptyState,
  HelpPanel,
  LiveBadge,
  PageHeading,
} from '@/components/common';
import { ErrorMessage, Loading } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { api } from '@/services/api';
import { minutes } from '@/lib/utils';
import { useOrganisationTime } from '@/hooks/use-organisation-time';
const copy = {
  WAITING: ['Your place is saved.', 'A little breathing room, just for you.'],
  CALLED: ['It’s your turn!', 'Head to your assigned counter. We’re ready for you.'],
  SERVING: ['You’re in good hands.', 'Your service is now in progress.'],
  COMPLETED: ['All sorted. Go enjoy your day.', 'Thanks for making your campus a little calmer.'],
  CANCELLED: ['You’ve left the queue.', 'You can join again whenever you’re ready.'],
  NO_SHOW: ['We missed you.', 'Please join again or ask the welcome desk for help.'],
} as const;
export function TicketPage() {
  const time = useOrganisationTime();
  const { data: ticket, isLoading, error } = useTicket();
  const { data } = useSnapshot();
  const connected = useConnection();
  const [confirm, setConfirm] = useState(false);
  const [sound, setSound] = useState(false);
  const [soundError, setSoundError] = useState('');
  const audioRef = useRef<AudioContext | null>(null);
  const callKey = ticket?.status === 'CALLED' ? ticket.id + ':' + (ticket.recallCount ?? 0) : null;
  const previous = useRef(callKey);
  const client = useQueryClient();
  const cancel = useMutation({
    mutationFn: api.cancel,
    onSuccess: async () => {
      setConfirm(false);
      await client.invalidateQueries();
    },
  });
  useEffect(() => {
    const changed = previous.current !== callKey;
    previous.current = callKey;
    if (sound && callKey && changed) {
      const audio = audioRef.current;
      try {
        if (!audio || audio.state !== 'running') throw new Error('Audio suspended');
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        gain.gain.value = 0.08;
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.frequency.value = 660;
        oscillator.start();
        oscillator.stop(audio.currentTime + 0.25);
      } catch {
        setSound(false);
        setSoundError(
          'Sound was interrupted by the browser. Enable sound again to resume alerts. Your call remains visible.',
        );
      }
    }
  }, [callKey, sound]);
  useEffect(
    () => () => {
      void audioRef.current?.close();
    },
    [],
  );
  if (isLoading) return <Loading />;
  if (error && !ticket) return <ErrorMessage error={error} />;
  if (!ticket)
    return (
      <EmptyState
        level={1}
        title="Your next chapter is one ticket away."
        description="Pick a service and we’ll save you a place. No account needed."
        action={<BackToServices />}
      />
    );
  const service = data?.services.find((s) => s.id === ticket.serviceId);
  const counter = data?.counters.find((c) => c.id === ticket.counterId);
  const ended = ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(ticket.status);
  const [title, description] = copy[ticket.status];
  const current = data?.tickets.find(
    (t) => t.serviceId === ticket.serviceId && ['CALLED', 'SERVING'].includes(t.status),
  );
  const paused = service?.paused;
  return (
    <>
      <Link className="back-link" to="/services">
        <ArrowLeft size={16} />
        Back to services
      </Link>
      <PageHeading eyebrow="A LITTLE FREEDOM, ON US" title={title} description={description} />
      {error && (
        <div className="notice" role="status">
          Showing your last saved ticket. Live details will return when the connection recovers.
        </div>
      )}
      <div className="ticket-layout">
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className={`digital-ticket ticket-${ticket.status.toLowerCase()}`}
          aria-live="polite"
        >
          <div className="ticket-header">
            <span>
              <Ticket size={19} />
              YOUR DIGITAL TICKET
            </span>
            <LiveBadge connected={connected} />
          </div>
          <div className="ticket-number-wrap">
            <Badge tone="lavender">{service?.name}</Badge>
            <span className="ticket-label">YOUR TOKEN NUMBER</span>
            <strong className="ticket-number">{ticket.number}</strong>
            <p>
              {ticket.status === 'WAITING' ? (
                ticket.position <= 2 ? (
                  'Almost your turn. Stay nearby.'
                ) : (
                  'Your spot is safe. Take a little break.'
                )
              ) : (
                <Badge tone={ticket.status === 'COMPLETED' ? 'live' : 'peach'}>
                  {ticket.status.replace('_', ' ')}
                </Badge>
              )}
            </p>
          </div>
          <div className="ticket-perforation">
            <span />
            <span />
          </div>
          {['CALLED', 'SERVING'].includes(ticket.status) ? (
            <div className="assigned-counter">
              <MapPin size={28} />
              <span>
                {ticket.status === 'CALLED' && !!ticket.recallCount
                  ? 'Called again (' + ticket.recallCount + '). Please proceed to'
                  : 'Please proceed to'}
                <strong>{counter?.name || 'Your assigned counter'}</strong>
              </span>
            </div>
          ) : (
            <div className="ticket-metrics">
              <div>
                <Clock3 size={18} />
                <span>Estimated wait</span>
                <strong>{ended ? '—' : paused ? 'Paused' : minutes(ticket.estimateMinutes)}</strong>
              </div>
              <div>
                <Users size={18} />
                <span>Your position</span>
                <strong>{ended ? '—' : `#${ticket.position}`}</strong>
              </div>
            </div>
          )}
          <div className="ticket-progress">
            <div>
              <span>
                {ended
                  ? 'Journey finished'
                  : `${Math.max(0, ticket.position - 1)} people ahead of you`}
              </span>
              <span>
                {ticket.status === 'WAITING' ? 'Waiting' : ticket.status.replace('_', ' ')}
              </span>
            </div>
            <progress
              aria-label="Ticket lifecycle: waiting, called, in service, closed"
              max={3}
              value={
                ended ? 3 : ticket.status === 'WAITING' ? 0 : ticket.status === 'CALLED' ? 1 : 2
              }
            />
          </div>
          <div className="ticket-footer">
            <span>
              Joined at<strong>{time(ticket.joinedAt)}</strong>
            </span>
            <span>
              Now serving<strong>{current?.number || '—'}</strong>
            </span>
            <span>
              Location<strong>Service centre</strong>
            </span>
          </div>
          <div className="ticket-security">
            <ShieldCheck size={13} />
            This ticket is private. Keep it on your device.
          </div>
        </motion.section>
        <aside className="ticket-aside">
          <div className="panel">
            <span className="eyebrow">WHAT HAPPENS NEXT</span>
            <h2>We’ll keep you in the loop.</h2>
            <ol className="journey-steps">
              {[
                ['Place secured', 'Your digital ticket is safely saved.'],
                ['A little time for yourself', 'Watch your position and stay nearby.'],
                ['Your turn at the counter', 'Your counter appears here when called.'],
              ].map(([title, desc], i) => (
                <li
                  className={
                    i === 0 ||
                    (i === 1 && ['CALLED', 'SERVING', 'COMPLETED'].includes(ticket.status)) ||
                    (i === 2 && ['SERVING', 'COMPLETED'].includes(ticket.status))
                      ? 'done'
                      : ''
                  }
                  key={title}
                >
                  <span>{i === 0 ? <Check size={16} /> : i + 1}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            {!ended && (
              <Button
                variant="secondary"
                aria-pressed={sound}
                onClick={async () => {
                  if (!sound) {
                    try {
                      audioRef.current ||= new AudioContext();
                      await audioRef.current.resume();
                      if (audioRef.current.state !== 'running') throw new Error('Audio suspended');
                      setSoundError('');
                    } catch {
                      setSoundError(
                        'Sound is unavailable in this browser. Your ticket will still update on screen.',
                      );
                      return;
                    }
                  }
                  setSound(!sound);
                }}
              >
                <Volume2 size={17} />
                {sound ? 'Sound notification on' : 'Enable sound notification'}
              </Button>
            )}
            {soundError && (
              <p className="notice" role="status">
                {soundError}
              </p>
            )}
            <p className="small-note">
              Keep this page open for updates. Your ticket recovers after a refresh on this device.
            </p>
          </div>
          {paused && (
            <div className="notice">
              <Clock3 />
              This service is paused. Your place is preserved.
            </div>
          )}
          {!connected && (
            <div className="notice">
              Connection lost. Reconnecting automatically; refreshes continue in the background.
            </div>
          )}
          <div className="calm-note">
            <Coffee size={30} />
            <h3>Make a moment of it.</h3>
            <p>A coffee, a chapter, a catch-up. This time is yours.</p>
          </div>
          {ticket.status === 'WAITING' && (
            <Button variant="ghost" className="cancel-button" onClick={() => setConfirm(true)}>
              Leave this queue
            </Button>
          )}
          {ended && <BackToServices />}
          <HelpPanel />
        </aside>
      </div>
      <Modal
        open={confirm}
        onOpenChange={setConfirm}
        title="Leave this queue?"
        description="You’ll lose your current place. You can join again at the end of the queue."
      >
        <ErrorMessage error={cancel.error} />
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep my place
          </Button>
          <Button variant="destructive" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            Leave queue
          </Button>
        </div>
      </Modal>
      <div className="privacy-footer">
        <Bell size={16} />
        Your ticket updates automatically. No need to keep refreshing.
      </div>
    </>
  );
}
