import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock3, Edit3, Plus, Users } from 'lucide-react';
import type { Service } from '@queueflow/contracts';
import { useSnapshot } from '@/app/providers/data';
import { Badge, PageHeading } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { ErrorMessage, Loading } from '@/components/feedback';
import { api } from '@/services/api';
function ArchiveServiceButton({ service }: { service: Service }) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const action = useMutation({
    mutationFn: () => api.archiveService(service.id),
    onSuccess: async () => {
      setOpen(false);
      await client.invalidateQueries();
    },
  });
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        Archive service
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Archive ${service.name}?`}
        description="The service stops appearing in the picker. Historical records are retained. Finish active tickets first."
      >
        <ErrorMessage error={action.error} />
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            Keep service
          </Button>
          <Button variant="destructive" disabled={action.isPending} onClick={() => action.mutate()}>
            Archive service
          </Button>
        </div>
      </Modal>
    </>
  );
}
export function ServiceManagementPage() {
  const { data, error, isLoading } = useSnapshot();
  const client = useQueryClient();
  const [editor, setEditor] = useState<Service | null>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const value = new FormData(form);
      await api.saveService({
        id: editor?.id || crypto.randomUUID(),
        name: String(value.get('name')),
        description: String(value.get('description')),
        prefix: String(value.get('prefix')).toUpperCase(),
        averageMinutes: Number(value.get('averageMinutes')),
        paused: value.get('paused') === 'on',
      });
    },
    onSuccess: async () => {
      setOpen(false);
      setSaved(true);
      await client.invalidateQueries();
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(event.currentTarget);
  };
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load services.')} />;
  return (
    <>
      <PageHeading
        eyebrow="YOUR CENTRE, THOUGHTFULLY ORGANISED"
        title="The right help, in the right place."
        description="Configure the services your centre offers."
        action={
          <Button
            onClick={() => {
              setEditor(null);
              setOpen(true);
            }}
          >
            <Plus size={17} />
            Add service
          </Button>
        }
      />
      {saved && (
        <div role="status" className="success-message">
          Changes saved.
        </div>
      )}
      <div className="management-grid">
        {data.services.map((service) => (
          <section className="panel management-card" key={service.id}>
            <div className="management-card-top">
              <span className="summary-icon">{service.prefix}</span>
              <Badge tone={service.paused ? 'neutral' : 'live'}>
                {service.paused ? 'Paused' : 'Available'}
              </Badge>
            </div>
            <h2>{service.name}</h2>
            <p>{service.description}</p>
            <div className="management-details">
              <span>
                <Users size={15} />
                {service.waiting} waiting
              </span>
              <span>
                <Clock3 size={15} />
                {service.averageMinutes} min baseline
              </span>
            </div>
            <Button
              variant="secondary"
              onClick={() => {
                setEditor(service);
                setOpen(true);
              }}
            >
              <Edit3 size={15} />
              Edit service
            </Button>
            <ArchiveServiceButton service={service} />
          </section>
        ))}
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={editor ? 'Edit service' : 'Add service'}
        description="Changes are applied to your centre immediately."
      >
        <form onSubmit={submit}>
          <label htmlFor="service-name">Name</label>
          <input
            id="service-name"
            name="name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={editor?.name}
          />
          <label htmlFor="service-description">Description</label>
          <textarea
            id="service-description"
            name="description"
            required
            maxLength={240}
            defaultValue={editor?.description}
          />
          <div className="form-row">
            <div>
              <label htmlFor="service-prefix">Token prefix</label>
              <input
                id="service-prefix"
                name="prefix"
                pattern="[A-Za-z]{1,3}"
                maxLength={3}
                required
                defaultValue={editor?.prefix}
              />
            </div>
            <div>
              <label htmlFor="service-duration">Baseline duration (min)</label>
              <input
                id="service-duration"
                name="averageMinutes"
                type="number"
                min={1}
                max={120}
                required
                defaultValue={editor?.averageMinutes || 5}
              />
            </div>
          </div>
          <label className="checkbox-label">
            <input name="paused" type="checkbox" defaultChecked={editor?.paused} />
            Pause new joins and calls
          </label>
          <ErrorMessage error={save.error} />
          <div className="modal-actions">
            <Button type="submit" disabled={save.isPending}>
              Save changes
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
