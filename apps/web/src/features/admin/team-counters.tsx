import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Monitor, Plus, Trash2, UserMinus } from 'lucide-react';
import type { Counter, User } from '@queueflow/contracts';
import { useSnapshot, useUser } from '@/app/providers/data';
import { Badge, EmptyState, PageHeading } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { ErrorMessage, Loading } from '@/components/feedback';
import { api } from '@/services/api';
export function TeamPage() {
  const {
    data: users = [],
    error,
    isLoading,
  } = useQuery({ queryKey: ['staff'], queryFn: api.staff });
  const { data: self } = useUser();
  const client = useQueryClient();
  const [edit, setEdit] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [remove, setRemove] = useState<User | null>(null);
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const value = new FormData(form);
      const data = {
        name: String(value.get('name')),
        email: String(value.get('email')),
        password: String(value.get('password')),
        role: String(value.get('role')) as 'STAFF' | 'ADMIN',
      };
      if (edit) await api.updateStaff(edit.id, { name: data.name, role: data.role });
      else await api.saveStaff(data);
    },
    onSuccess: async () => {
      setOpen(false);
      await client.invalidateQueries({ queryKey: ['staff'] });
    },
  });
  const deactivate = useMutation({
    mutationFn: () => api.updateStaff(remove!.id, { active: false }),
    onSuccess: async () => {
      setRemove(null);
      await client.invalidateQueries({ queryKey: ['staff'] });
    },
  });
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    save.mutate(event.currentTarget);
  };
  return (
    <>
      <PageHeading
        eyebrow="THE PEOPLE BEHIND THE FLOW"
        title="A thoughtful team makes the difference."
        description="Create accounts, manage roles and deactivate access when a team member leaves."
        action={
          <Button
            onClick={() => {
              setEdit(null);
              setOpen(true);
            }}
          >
            <Plus size={17} />
            Add team member
          </Button>
        }
      />
      <ErrorMessage error={error} />
      {isLoading ? (
        <Loading />
      ) : (
        <section className="panel">
          <div className="table-scroll" role="region" aria-label="Team member records" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Work email</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>{user.name}</td>
                    <td>{user.email}</td>
                    <td>
                      <Badge tone="lavender">{user.role}</Badge>
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit ${user.name}`}
                        onClick={() => {
                          setEdit(user);
                          setOpen(true);
                        }}
                      >
                        <Edit3 size={15} />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={user.id === self?.id}
                        aria-label={`Deactivate ${user.name}`}
                        onClick={() => setRemove(user)}
                      >
                        <UserMinus size={15} />
                        Deactivate
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!users.length && (
            <EmptyState
              title="Build your service team."
              description="Add a team member to grant workspace access."
            />
          )}
        </section>
      )}
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={edit ? 'Edit team member' : 'Add team member'}
        description={
          edit
            ? 'Changes take effect on the next authorised request.'
            : 'Create an account with a unique initial password.'
        }
      >
        <form onSubmit={submit}>
          <label htmlFor="team-name">Name</label>
          <input
            id="team-name"
            name="name"
            minLength={2}
            maxLength={80}
            required
            defaultValue={edit?.name}
          />
          {!edit && (
            <>
              <label htmlFor="team-email">Work email</label>
              <input id="team-email" name="email" type="email" required />
              <label htmlFor="team-password">Initial password</label>
              <input
                id="team-password"
                name="password"
                type="password"
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
                required
              />
            </>
          )}
          <label htmlFor="team-role">Role</label>
          <select id="team-role" name="role" defaultValue={edit?.role || 'STAFF'}>
            <option value="STAFF">Staff</option>
            <option value="ADMIN">Administrator</option>
          </select>
          <ErrorMessage error={save.error} />
          <Button disabled={save.isPending} type="submit">
            Save changes
          </Button>
        </form>
      </Modal>
      <Modal
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title="Deactivate this team member?"
        description="Their account will lose access immediately. Existing service records are retained."
      >
        <ErrorMessage error={deactivate.error} />
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setRemove(null)}>
            Keep access
          </Button>
          <Button
            variant="destructive"
            disabled={deactivate.isPending}
            onClick={() => deactivate.mutate()}
          >
            Deactivate account
          </Button>
        </div>
      </Modal>
    </>
  );
}
export function CountersPage() {
  const { data, error, isLoading } = useSnapshot();
  const client = useQueryClient();
  const [edit, setEdit] = useState<Counter | null>(null);
  const [open, setOpen] = useState(false);
  const [remove, setRemove] = useState<Counter | null>(null);
  const save = useMutation({
    mutationFn: async (form: HTMLFormElement) => {
      const value = new FormData(form);
      await api.saveCounter({
        id: edit?.id || crypto.randomUUID(),
        name: String(value.get('name')),
        serviceId: String(value.get('serviceId')),
      });
    },
    onSuccess: async () => {
      setOpen(false);
      await client.invalidateQueries();
    },
  });
  const deletion = useMutation({
    mutationFn: () => api.deleteCounter(remove!.id),
    onSuccess: async () => {
      setRemove(null);
      await client.invalidateQueries();
    },
  });
  if (isLoading) return <Loading />;
  if (error || !data) return <ErrorMessage error={error || Error('Unable to load counters.')} />;
  return (
    <>
      <PageHeading
        eyebrow="GOOD SERVICE STARTS AT A DESK"
        title="Make a little room for everyone."
        description="Create counters and configure their services. Close a counter before editing its assignment."
        action={
          <Button
            onClick={() => {
              setEdit(null);
              setOpen(true);
            }}
          >
            <Plus size={17} />
            Add counter
          </Button>
        }
      />
      <div className="management-grid">
        {data.counters.map((counter) => (
          <section className="panel management-card" key={counter.id}>
            <div className="management-card-top">
              <Monitor className="purple-icon" />
              <Badge tone={counter.open ? 'live' : 'neutral'}>
                {counter.open ? 'Open' : 'Closed'}
              </Badge>
            </div>
            <h2>{counter.name}</h2>
            <p>{data.services.find((s) => s.id === counter.serviceId)?.name}</p>
            <div className="health-row">
              <span>Current customer</span>
              <strong>
                {data.tickets.find((t) => t.id === counter.tokenId)?.number || 'No active customer'}
              </strong>
            </div>
            <div className="split-actions">
              <Button
                variant="secondary"
                disabled={counter.open}
                onClick={() => {
                  setEdit(counter);
                  setOpen(true);
                }}
              >
                <Edit3 size={15} />
                Edit
              </Button>
              <Button variant="ghost" disabled={counter.open} onClick={() => setRemove(counter)}>
                <Trash2 size={15} />
                Remove
              </Button>
            </div>
          </section>
        ))}
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={edit ? 'Edit counter' : 'Add counter'}
        description="A new counter starts closed. Staff can open it from their workspace."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(event.currentTarget);
          }}
        >
          <label htmlFor="counter-name">Name</label>
          <input
            name="name"
            id="counter-name"
            required
            minLength={2}
            maxLength={80}
            defaultValue={edit?.name}
          />
          <label htmlFor="counter-service">Service</label>
          <select name="serviceId" id="counter-service" defaultValue={edit?.serviceId}>
            {data.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <ErrorMessage error={save.error} />
          <Button disabled={save.isPending} type="submit">
            Save changes
          </Button>
        </form>
      </Modal>
      <Modal
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title="Remove this counter?"
        description="Only unused counters can be removed. Counters with service history are retained."
      >
        <ErrorMessage error={deletion.error} />
        <div className="modal-actions">
          <Button variant="secondary" onClick={() => setRemove(null)}>
            Keep counter
          </Button>
          <Button
            variant="destructive"
            disabled={deletion.isPending}
            onClick={() => deletion.mutate()}
          >
            Remove counter
          </Button>
        </div>
      </Modal>
    </>
  );
}
