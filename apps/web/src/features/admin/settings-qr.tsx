import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download } from 'lucide-react';
import { useSnapshot } from '@/app/providers/data';
import { PageHeading, QRPanel } from '@/components/common';
import { Button } from '@/components/ui/button';
import { ErrorMessage, Loading } from '@/components/feedback';
import { api } from '@/services/api';
const commonTimezones = ['Asia/Kolkata', 'UTC', 'Europe/London', 'America/New_York'];
const supportedTimezones =
  typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
export function SettingsPage() {
  const { data, error, isLoading } = useQuery({ queryKey: ['settings'], queryFn: api.settings });
  const timezones = [
    ...new Set([
      ...commonTimezones,
      ...supportedTimezones,
      ...(data?.timezone ? [data.timezone] : []),
    ]),
  ];
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const value = new FormData(form);
      await api.saveSettings({
        name: String(value.get('name')),
        timezone: String(value.get('timezone')),
      });
    },
    onSuccess: async () => {
      await client.invalidateQueries();
    },
  });
  return (
    <>
      <PageHeading
        eyebrow="YOUR CENTRE, YOUR WAY"
        title="Make QueueFlow your own."
        description="Configure your organisation’s name and reporting timezone."
      />
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : (
        <section className="panel settings-panel">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(event.currentTarget);
            }}
          >
            <label htmlFor="organisation-name">Organisation name</label>
            <input
              id="organisation-name"
              name="name"
              minLength={2}
              maxLength={80}
              required
              defaultValue={data?.name}
            />
            <label htmlFor="organisation-timezone">Reporting timezone</label>
            <select id="organisation-timezone" name="timezone" defaultValue={data?.timezone}>
              {timezones.map((timezone) => (
                <option key={timezone}>{timezone}</option>
              ))}
            </select>
            <p className="small-note">
              Timestamps stay in UTC. Daily reports and ticket displays use this timezone.
            </p>
            <ErrorMessage error={save.error} />
            {save.isSuccess && (
              <p className="success-message" role="status">
                Changes saved.
              </p>
            )}
            <Button type="submit" disabled={save.isPending}>
              Save changes
            </Button>
          </form>
        </section>
      )}
    </>
  );
}
export function QRCodesPage() {
  const { data, error, isLoading } = useSnapshot();
  const [notice, setNotice] = useState('');
  return (
    <>
      <PageHeading
        eyebrow="SCAN. JOIN. RELAX."
        title="One scan. A smoother day."
        description="Share a direct link to every service queue."
      />
      {notice && (
        <div role="status" className="success-message">
          {notice}
        </div>
      )}
      {isLoading ? (
        <Loading />
      ) : error ? (
        <ErrorMessage error={error} />
      ) : (
        <div className="management-grid">
          {data?.services.map((service) => (
            <section className="panel qr-card" key={service.id}>
              <h2>{service.name}</h2>
              <QRPanel serviceId={service.id} large />
              <div className="split-actions">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(`${location.origin}/join/${service.id}`);
                      setNotice(`Link copied for ${service.name}.`);
                    } catch {
                      setNotice('Use the Open queue link above to copy the service URL.');
                    }
                  }}
                >
                  <Copy size={15} />
                  Copy link
                </Button>
                <Button variant="ghost" onClick={() => window.print()}>
                  <Download size={15} />
                  Print QR
                </Button>
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
