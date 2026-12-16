import { useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Building2,
  CircleHelp,
  ClipboardList,
  LayoutDashboard,
  ListOrdered,
  ChevronDown,
  Menu,
  Monitor,
  QrCode,
  Settings2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useConnection, useUser } from './providers/data';
import { LiveBadge } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Sidebar } from '@/components/ui/sidebar';
import { DropdownMenu } from '@/components/ui/overlays';
import { Toast } from '@/components/ui/data';
import { CommandMenu } from '@/components/navigation/command-menu';
import { api, isDemo } from '@/services/api';
const adminLinks = [
  ['/admin', 'Overview', LayoutDashboard],
  ['/admin/queues', 'Live queues', ListOrdered],
  ['/admin/services', 'Services', ClipboardList],
  ['/admin/counters', 'Counters', Monitor],
  ['/admin/staff', 'Team members', Users],
  ['/admin/analytics', 'Analytics', BarChart3],
  ['/admin/predictions', 'ML insights', Sparkles],
  ['/admin/qr-codes', 'QR codes', QrCode],
  ['/admin/settings', 'Settings', Settings2],
] as const;
const staffLinks = [
  ['/staff', 'My workspace', LayoutDashboard],
  ['/staff/counters', 'Counters', Monitor],
  ['/staff/queue', 'Waiting queue', ListOrdered],
  ['/staff/history', 'Service history', ClipboardList],
] as const;
const customerLinks = [
  ['/services', 'Explore services', LayoutDashboard],
  ['/ticket', 'My ticket', Ticket],
  ['/display', 'Live queue board', Activity],
] as const;
export function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link to="/" className="brand" aria-label="QueueFlow home" onClick={onClick}>
      <img src="/favicon.svg" alt="" />
      <span>
        Queue<span className="brand-light">Flow</span>
        <i />
      </span>
    </Link>
  );
}
export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const { data: user } = useUser();
  const connected = useConnection();
  const [accessError, setAccessError] = useState('');
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [help, setHelp] = useState(false);
  const admin = location.pathname.startsWith('/admin'),
    staff = location.pathname.startsWith('/staff');
  const links = admin ? adminLinks : staff ? staffLinks : customerLinks;
  const serviceRoute = location.pathname === '/' || location.pathname.startsWith('/join/');
  const navigation = (
    <>
      <Logo onClick={() => setMenu(false)} />
      <span className="nav-caption">
        {admin ? 'MANAGE YOUR CENTRE' : staff ? 'YOUR WORKSPACE' : 'YOUR CAMPUS, CONNECTED'}
      </span>
      <nav aria-label="Main navigation">
        {links.map(([url, label, Icon]) => (
          <NavLink
            key={url}
            end
            to={url}
            onClick={() => setMenu(false)}
            aria-current={url === '/services' && serviceRoute ? 'page' : undefined}
            className={({ isActive }) =>
              isActive || (url === '/services' && serviceRoute) ? 'nav-link active' : 'nav-link'
            }
          >
            <Icon size={19} />
            <span>{label}</span>
            {url === '/admin/predictions' && <span className="tiny-label">AI</span>}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note">
          <div className="orbit-small">
            <Ticket size={24} />
          </div>
          <strong>
            A little less waiting.
            <br />A lot more living.
          </strong>
          <p>
            We’ll hold your place.
            <br />
            You make the most of your day.
          </p>
        </div>
        <button
          className="nav-link"
          onClick={() => {
            setMenu(false);
            setHelp(true);
          }}
        >
          <CircleHelp size={19} />
          <span>Help &amp; support</span>
          <ArrowUpRight size={15} />
        </button>
        {user ? (
          <DropdownMenu
            trigger={
              <button className="profile" title="Profile and access">
                <span className="sr-only">Open profile menu for </span>
                <span className="avatar" aria-hidden="true">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')}
                </span>
                <span>
                  <strong>{user.name}</strong>{' '}
                  <small>{user.role === 'ADMIN' ? 'Administrator' : 'Service team'}</small>
                </span>
                <ChevronDown size={17} />
              </button>
            }
            items={[
              {
                label: 'My workspace',
                onSelect: () => {
                  setMenu(false);
                  navigate(user.role === 'ADMIN' ? '/admin' : '/staff');
                },
              },
              ...(user.role === 'ADMIN'
                ? [
                    {
                      label: 'Staff workspace',
                      onSelect: () => {
                        setMenu(false);
                        navigate('/staff');
                      },
                    },
                  ]
                : []),
              {
                label: 'Sign out',
                onSelect: () => {
                  void api
                    .logout()
                    .then(() => {
                      client.clear();
                      setMenu(false);
                      navigate('/login');
                    })
                    .catch(() => setAccessError('Reconnect to sign out securely.'));
                },
              },
            ]}
          />
        ) : (
          <Link to="/login" className="staff-login" onClick={() => setMenu(false)}>
            <ShieldCheck size={17} />
            <span>Staff &amp; admin sign in</span>
            <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
    </>
  );
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <Sidebar
        open={menu}
        onOpenChange={setMenu}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (!help) menuButton.current?.focus();
        }}
      >
        {navigation}
      </Sidebar>
      <div className="app-body">
        <header className="topbar">
          <div className="topbar-left">
            <Button
              ref={menuButton}
              className="mobile-menu"
              variant="ghost"
              size="icon"
              aria-label="Open navigation"
              aria-expanded={menu}
              onClick={() => setMenu(true)}
            >
              <Menu />
            </Button>
            <Building2 size={17} />
            <span className="topbar-context">
              {admin ? 'Administration' : staff ? 'Staff workspace' : 'Student service centre'}
            </span>
          </div>
          <div className="topbar-actions">
            <CommandMenu items={links.map(([path, label]) => ({ path, label }))} />
            <LiveBadge connected={connected} />
          </div>
        </header>
        {isDemo && (
          <div className="demo-bar">
            DEMO ENVIRONMENT <span>Deterministic sample data · Changes stay in this browser</span>
          </div>
        )}
        <main id="main-content" className="main-content">
          <Outlet />
        </main>
        <footer className="footer">
          <span>
            QueueFlow <span className="footer-dot">·</span> Your time, back in your hands.
          </span>
          <span>
            Made for a calmer campus <span className="footer-dot">✳</span>
          </span>
        </footer>
      </div>
      <Toast open={!!accessError} onDismiss={() => setAccessError('')}>
        {accessError}
      </Toast>
      <Modal
        open={help}
        onOpenChange={setHelp}
        title="We're here to help"
        description="Visit the welcome desk at the college service centre."
      >
        <div className="help-content">
          <p>
            You can join without an account. Keep your ticket open and return to the centre when
            your token is called.
          </p>
          <p>
            If you miss your turn, speak to the welcome desk or join again. Estimated times may
            change as counters become available.
          </p>
          <Button onClick={() => setHelp(false)}>Got it</Button>
        </div>
      </Modal>
    </div>
  );
}
