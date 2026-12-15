import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowRight,
  Check,
  Clock3,
  FileCheck2,
  GraduationCap,
  Heart,
  Info,
  Leaf,
  MessageCircle,
  Monitor,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Wallet,
  Award,
} from 'lucide-react';
import { motion } from 'motion/react';
import { estimateWait, type Service } from '@queueflow/contracts';
import { useSnapshot, useTicket } from '@/app/providers/data';
import { Badge, HelpPanel, QRPanel } from '@/components/common';
import { Button } from '@/components/ui/button';
import { ErrorMessage, Loading } from '@/components/feedback';
import { api } from '@/services/api';
import { minutes } from '@/lib/utils';
const icons = [GraduationCap, Wallet, FileCheck2, Award, MessageCircle];
export function ServicesPage() {
  const { serviceId } = useParams();
  const [choice, setSelected] = useState(serviceId);
  useEffect(() => {
    setSelected(serviceId);
  }, [serviceId]);
  const { data, error, isLoading } = useSnapshot();
  const { data: ticket } = useTicket();
  const selected =
    choice ??
    data?.services.find((s) => !s.paused && s.activeCounters > 0)?.id ??
    data?.services[0]?.id ??
    '';
  // Keep the displayed choice stable across live counter changes.
  useEffect(() => {
    if (!choice && !serviceId && selected) setSelected(selected);
  }, [choice, serviceId, selected]);
  const navigate = useNavigate();
  const client = useQueryClient();
  const [joinKey] = useState(() => crypto.randomUUID());
  const join = useMutation({
    mutationFn: () => api.join(selected, joinKey),
    onSuccess: async () => {
      await client.invalidateQueries();
      navigate('/ticket');
    },
  });
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load services.')} />;
  const service = data.services.find((s) => s.id === selected);
  const activeTicket =
    ticket && ['WAITING', 'CALLED', 'SERVING'].includes(ticket.status) ? ticket : null;
  const preview = (s: Service) => {
    const busy = data.counters.filter((c) => c.serviceId === s.id && c.open && c.tokenId).length;
    if (activeTicket?.serviceId === s.id && !s.paused) {
      return activeTicket.status === 'WAITING'
        ? minutes(activeTicket.estimateMinutes)
        : activeTicket.status === 'CALLED'
          ? 'Your turn'
          : 'In service';
    }
    return s.paused
      ? 'Paused'
      : minutes(estimateWait(s.waiting, s.activeCounters, busy, s.averageMinutes));
  };
  const unavailable = !service || service.paused || !service.activeCounters;
  return (
    <>
      <div className="customer-intro">
        <div>
          <div className="welcome-label">
            <span />A CALMER WAY TO CAMPUS
          </div>
          <h1>
            Your day has
            <br />
            better places <span>to be.</span>
            <svg viewBox="0 0 180 12" aria-hidden="true">
              <path d="M3 8Q85-2 177 5" />
            </svg>
          </h1>
          <p>
            Skip the line, keep your place. Pick a service and
            <br className="desktop-break" /> we’ll take care of the waiting.
          </p>
          <a className="text-link" href="#service-list">
            Find your service <ArrowDown size={16} />
          </a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="art-orbit orbit-one" />
          <div className="art-orbit orbit-two" />
          <div className="art-chip chip-clock">
            <Clock3 size={20} />
            <span>More time for you</span>
          </div>
          <div className="art-ticket">
            <div className="art-ticket-top">
              <img src="/favicon.svg" alt="" />
              <span>YOUR CAMPUS PASS</span>
              <Sparkles size={17} />
            </div>
            <span className="art-small">A little freedom, on us.</span>
            <strong>
              GO LIVE
              <br />
              YOUR DAY.
            </strong>
            <div className="art-perforation" />
            <div className="art-bottom">
              <span>YOUR PLACE IS SAVED</span>
              <ShieldCheck size={22} />
            </div>
          </div>
          <div className="art-chip chip-leaf">
            <span className="leaf-circle">
              <Leaf size={22} />
            </span>
            <span>
              Good things.
              <br />
              <strong>Less waiting.</strong>
            </span>
          </div>
          <span className="art-spark spark-one">✳</span>
          <span className="art-spark spark-two">+</span>
        </div>
      </div>
      <div className="service-workspace" id="service-list">
        <section>
          <div className="section-heading">
            <div>
              <span className="eyebrow">LET’S GET YOU SORTED</span>
              <h2>What brings you here?</h2>
            </div>
            <span className="service-total">{data.services.length} services</span>
          </div>
          <div
            className="service-grid"
            role="radiogroup"
            aria-label="Choose a service"
            onKeyDown={(event) => {
              if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
              event.preventDefault();
              const current = data.services.findIndex((s) => s.id === selected);
              const direction = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1;
              const next =
                data.services[(current + direction + data.services.length) % data.services.length]!;
              setSelected(next.id);
              const target =
                event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[
                  (current + direction + data.services.length) % data.services.length
                ];
              target?.focus();
            }}
          >
            {data.services.map((s, i) => {
              const Icon = icons[i % icons.length]!;
              const active = selected === s.id;
              const disabled = s.paused || s.activeCounters === 0;
              return (
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  key={s.id}
                  role="radio"
                  tabIndex={active || (!service && i === 0) ? 0 : -1}
                  aria-checked={active}
                  aria-disabled={disabled}
                  className={`service-card ${active ? 'selected' : ''} ${disabled ? 'unavailable' : ''}`}
                  onClick={() => setSelected(s.id)}
                >
                  <div className="service-card-top">
                    <span className={`service-icon service-icon-${i % 4}`}>
                      <Icon size={23} />
                    </span>
                    {disabled ? (
                      <Badge>{s.paused ? 'Paused' : 'Closed'}</Badge>
                    ) : (
                      <span className={`radio-check ${active ? 'checked' : ''}`}>
                        {active && <Check size={13} />}
                      </span>
                    )}
                  </div>
                  <h3>{s.name}</h3>
                  <p>{s.description}</p>
                  <div className="service-card-bottom">
                    <span>
                      <Users size={14} />
                      {s.waiting} waiting
                    </span>
                    <span>
                      <Clock3 size={14} />
                      {preview(s)}
                    </span>
                  </div>
                  <div className="counter-caption">
                    <span className={disabled ? 'dot-gray' : 'dot-green'} />
                    {disabled
                      ? 'We’ll be back shortly'
                      : `${s.activeCounters} ${s.activeCounters === 1 ? 'counter' : 'counters'} open`}
                  </div>
                </motion.button>
              );
            })}
            <div className="service-tip">
              <span className="tip-heart">
                <Heart size={24} />
              </span>
              <h3>A little time, reclaimed.</h3>
              <p>Grab a coffee. Catch up with a friend. Your place in line stays right here.</p>
              <span>
                That’s the QueueFlow way <Leaf size={15} />
              </span>
            </div>
          </div>
        </section>
        <aside className="join-column">
          <div className="join-summary">
            <span className="eyebrow">YOUR NEXT STOP</span>
            <div className="summary-heading">
              <span className="summary-icon">
                <Ticket size={23} />
              </span>
              <h3>{service?.name || 'Select a service'}</h3>
            </div>
            <p>One step closer. No standing in line.</p>
            <div className="summary-estimate">
              <span>Estimated wait</span>
              <strong>
                {service ? preview(service) : '—'}
                {!unavailable && <span>approximately</span>}
              </strong>
            </div>
            <div className="summary-row">
              <span>People ahead of you</span>
              <strong>
                {activeTicket && activeTicket.serviceId === service?.id
                  ? Math.max(0, (activeTicket?.position ?? 1) - 1)
                  : (service?.waiting ?? '—')}
              </strong>
            </div>
            <div className="summary-row">
              <span>Open counters</span>
              <strong>{service?.activeCounters ?? '—'}</strong>
            </div>
            <ErrorMessage error={join.error} />
            {service && (
              <p className="selected-service-caption">
                Selected: <strong>{service.name}</strong>
              </p>
            )}
            {ticket && ['WAITING', 'CALLED', 'SERVING'].includes(ticket.status) ? (
              <Button asChild>
                <Link to="/ticket">
                  View my ticket <ArrowRight size={18} />
                </Link>
              </Button>
            ) : (
              <Button disabled={unavailable || join.isPending} onClick={() => join.mutate()}>
                {join.isPending
                  ? 'Saving your place…'
                  : unavailable
                    ? 'Service unavailable'
                    : 'Join this queue'}
                <ArrowRight size={18} />
              </Button>
            )}
            <span className="privacy-note">
              <ShieldCheck size={13} />
              No account needed. Your place, secured.
            </span>
            <div className="wait-note">
              <Info size={16} />
              <p>Wait times are estimates and may change. We’ll keep your ticket updated.</p>
            </div>
          </div>
          <QRPanel />
          <HelpPanel />
        </aside>
      </div>
      <section className="how-it-works">
        <div>
          <span className="eyebrow">LESS FRICTION. MORE FREEDOM.</span>
          <h2>Three steps. Then, you’re free.</h2>
        </div>
        {[
          ['01', 'Pick your service', 'Find the right desk, without the guesswork.'],
          ['02', 'Get your digital ticket', 'Your spot in line, saved in your pocket.'],
          ['03', 'Make the time yours', 'Keep an eye on your ticket. We’ll call you.'],
        ].map(([n, title, desc]) => (
          <div className="how-step" key={n}>
            <span>{n}</span>
            <h3>{title}</h3>
            <p>{desc}</p>
          </div>
        ))}
      </section>
      <div className="privacy-footer">
        <Monitor size={15} /> One service centre. A smoother experience.
        <span>
          <ShieldCheck size={15} />
          Your privacy comes first.
        </span>
      </div>
    </>
  );
}
