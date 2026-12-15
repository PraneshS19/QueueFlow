import type { Service, Snapshot, Ticket, User } from '@queueflow/contracts';
import { canTransition, estimateWait } from '@queueflow/contracts';
import { actionStatus, type Gateway } from '@/services/gateway';
const baseServices: Service[] = [
  {
    id: 'admissions',
    name: 'Admissions',
    description: 'Your next chapter starts here. Applications, eligibility & enrolment.',
    prefix: 'A',
    averageMinutes: 6,
    waiting: 0,
    activeCounters: 0,
    paused: false,
  },
  {
    id: 'fees',
    name: 'Fee payments',
    description: 'Tuition fees, payment receipts & scholarship enquiries.',
    prefix: 'F',
    averageMinutes: 4,
    waiting: 0,
    activeCounters: 0,
    paused: false,
  },
  {
    id: 'documents',
    name: 'Document verification',
    description: 'Get your academic documents checked and verified.',
    prefix: 'D',
    averageMinutes: 5,
    waiting: 0,
    activeCounters: 0,
    paused: false,
  },
  {
    id: 'certificates',
    name: 'Certificate collection',
    description: 'Collect transcripts, certificates & official letters.',
    prefix: 'C',
    averageMinutes: 3,
    waiting: 0,
    activeCounters: 0,
    paused: false,
  },
  {
    id: 'enquiries',
    name: 'General enquiries',
    description: 'A little guidance, whenever you need it.',
    prefix: 'G',
    averageMinutes: 3,
    waiting: 0,
    activeCounters: 0,
    paused: true,
  },
];
const initial = (): Snapshot => ({
  services: baseServices,
  counters: baseServices.slice(0, 4).map((s, i) => ({
    id: `counter-${i + 1}`,
    name: `Counter ${String(i + 1).padStart(2, '0')}`,
    serviceId: s.id,
    open: true,
    tokenId: null,
  })),
  tickets: Array.from({ length: 24 }, (_, i) => ({
    id: `demo-${i}`,
    number: `${['A', 'F', 'D', 'C'][i % 4]}-${String(Math.floor(i / 4) + 1).padStart(3, '0')}`,
    serviceId: baseServices[i % 4]!.id,
    status: 'WAITING' as const,
    joinedAt: new Date(Date.UTC(2026, 11, 14, 3, 30 + i)).toISOString(),
    calledAt: null,
    startedAt: null,
    completedAt: null,
    counterId: null,
    position: 0,
    estimateMinutes: null,
  })),
  overview: {
    total: 24,
    waiting: 24,
    completed: 0,
    missed: 0,
    cancelled: 0,
    averageWait: null,
    averageService: null,
    hourly: [],
  },
});
function read(): Snapshot {
  try {
    const saved = localStorage.getItem('qf:demo');
    return saved ? (JSON.parse(saved) as Snapshot) : initial();
  } catch {
    return initial();
  }
}
function write(state: Snapshot) {
  localStorage.setItem('qf:demo', JSON.stringify(state));
  window.dispatchEvent(new Event('qf:update'));
}
function calculate(s: Snapshot): Snapshot {
  s.services = s.services.map((service) => ({
    ...service,
    waiting: s.tickets.filter((t) => t.serviceId === service.id && t.status === 'WAITING').length,
    activeCounters: s.counters.filter((c) => c.serviceId === service.id && c.open).length,
  }));
  s.tickets = s.tickets.map((t) => {
    const service = s.services.find((s) => s.id === t.serviceId)!;
    const position =
      s.tickets
        .filter((x) => x.serviceId === t.serviceId && x.status === 'WAITING')
        .findIndex((x) => x.id === t.id) + 1;
    return {
      ...t,
      position,
      estimateMinutes: estimateWait(
        Math.max(0, position - 1),
        service.activeCounters,
        s.counters.filter((c) => c.serviceId === t.serviceId && c.tokenId).length,
        service.averageMinutes,
      ),
    };
  });
  s.overview = {
    total: s.tickets.length,
    waiting: s.tickets.filter((t) => t.status === 'WAITING').length,
    completed: s.tickets.filter((t) => t.status === 'COMPLETED').length,
    missed: s.tickets.filter((t) => t.status === 'NO_SHOW').length,
    cancelled: s.tickets.filter((t) => t.status === 'CANCELLED').length,
    averageWait: null,
    averageService: null,
    hourly: [
      { hour: '09:00', arrivals: 8, completed: 0 },
      { hour: '10:00', arrivals: 12, completed: 0 },
      { hour: '11:00', arrivals: 4, completed: 0 },
    ],
  };
  return s;
}
let user: User | null = JSON.parse(sessionStorage.getItem('qf:demo-user') || 'null') as User | null;
export const mockGateway: Gateway = {
  history: async (page, search) => {
    const snapshot = calculate(read());
    const tickets = snapshot.tickets
      .filter(
        (t) =>
          ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(t.status) &&
          `${t.number} ${snapshot.services.find((s) => s.id === t.serviceId)?.name}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .reverse();
    return {
      tickets: tickets.slice((page - 1) * 10, page * 10),
      services: snapshot.services,
      total: tickets.length,
      page,
      pages: Math.ceil(tickets.length / 10),
    };
  },
  archiveService: async (id) => {
    const s = read();
    if (
      s.tickets.some(
        (t) => t.serviceId === id && ['WAITING', 'CALLED', 'SERVING'].includes(t.status),
      )
    )
      throw Error('Finish or cancel active tickets before archiving.');
    s.services = s.services.filter((x) => x.id !== id);
    write(s);
  },
  deleteCounter: async (id) => {
    const s = read();
    const c = s.counters.find((c) => c.id === id);
    if (c?.open || s.tickets.some((t) => t.counterId === id))
      throw Error('Close the counter first. Historical counters must be retained.');
    s.counters = s.counters.filter((c) => c.id !== id);
    write(s);
  },
  updateStaff: async (id, value) => {
    let users = await mockGateway.staff();
    users = users
      .map((u) => (u.id === id ? { ...u, ...value } : u))
      .filter((u) => u.id !== id || value.active !== false);
    localStorage.setItem('qf:staff', JSON.stringify(users));
  },
  snapshot: async () => calculate(read()),
  currentTicket: async () =>
    calculate(read()).tickets.find((t) => t.id === localStorage.getItem('qf:ticket')) || null,
  join: async (serviceId, key) => {
    const s = calculate(read());
    const existing = s.tickets.find((t) => t.id === key);
    if (existing) return existing;
    const current = await mockGateway.currentTicket();
    if (current && ['WAITING', 'CALLED', 'SERVING'].includes(current.status))
      throw Error('You already have an active ticket.');
    const service = s.services.find((x) => x.id === serviceId);
    if (!service || service.paused || !service.activeCounters)
      throw Error('This service is currently unavailable.');
    const ticket: Ticket = {
      id: key,
      number: `${service.prefix}-${String(s.tickets.filter((t) => t.serviceId === serviceId).length + 1).padStart(3, '0')}`,
      serviceId,
      status: 'WAITING',
      joinedAt: new Date().toISOString(),
      calledAt: null,
      startedAt: null,
      completedAt: null,
      counterId: null,
      position: service.waiting + 1,
      estimateMinutes: estimateWait(
        service.waiting,
        service.activeCounters,
        0,
        service.averageMinutes,
      ),
    };
    s.tickets.push(ticket);
    localStorage.setItem('qf:ticket', ticket.id);
    write(s);
    return ticket;
  },
  cancel: async () => {
    const s = read();
    const t = s.tickets.find((t) => t.id === localStorage.getItem('qf:ticket'));
    if (!t || t.status !== 'WAITING') throw Error('Only waiting tickets can be cancelled.');
    t.status = 'CANCELLED';
    write(s);
  },
  me: async () => user,
  login: async (email, password) => {
    if (
      password !== 'QueueFlowDemo!1' ||
      !['admin@queueflow.demo', 'staff@queueflow.demo'].includes(email)
    )
      throw Error('Incorrect email or password.');
    user = {
      id: 'demo-user',
      name: email.startsWith('admin') ? 'Alex Morgan' : 'Sam Taylor',
      email,
      role: email.startsWith('admin') ? 'ADMIN' : 'STAFF',
    };
    sessionStorage.setItem('qf:demo-user', JSON.stringify(user));
    return user;
  },
  logout: async () => {
    user = null;
    sessionStorage.removeItem('qf:demo-user');
  },
  counter: async (id, action) => {
    const s = read();
    const c = s.counters.find((c) => c.id === id);
    if (!c) throw Error('Counter not found.');
    if (c.tokenId) throw Error('Finish the current customer first.');
    if (action === 'call-next') {
      if (!c.open) throw Error('Open this counter first.');
      const service = s.services.find((x) => x.id === c.serviceId);
      if (service?.paused) throw Error('Service is paused.');
      const t = s.tickets.find((t) => t.serviceId === c.serviceId && t.status === 'WAITING');
      if (!t) throw Error('The queue is empty.');
      t.status = 'CALLED';
      t.calledAt = new Date().toISOString();
      t.counterId = c.id;
      c.tokenId = t.id;
    } else c.open = action === 'open';
    write(s);
  },
  token: async (id, action) => {
    const s = read();
    const t = s.tickets.find((t) => t.id === id);
    if (!t) throw Error('Ticket not found.');
    if (action !== 'recall') {
      const status = actionStatus[action]!;
      if (!canTransition(t.status, status)) throw Error('That action is no longer available.');
      t.status = status;
      if (status === 'SERVING') t.startedAt = new Date().toISOString();
      if (status === 'COMPLETED') t.completedAt = new Date().toISOString();
      if (['COMPLETED', 'NO_SHOW'].includes(status)) {
        const c = s.counters.find((c) => c.id === t.counterId);
        if (c) c.tokenId = null;
      }
    } else if (t.status !== 'CALLED') throw Error('Only called tickets can be recalled.');
    else t.recallCount = (t.recallCount ?? 0) + 1;
    write(s);
  },
  saveService: async (service) => {
    const s = read();
    const i = s.services.findIndex((x) => x.id === service.id);
    const value = { ...service, waiting: 0, activeCounters: 0 };
    if (i < 0) s.services.push(value);
    else s.services[i] = value;
    write(s);
  },
  saveCounter: async (counter) => {
    const s = read();
    const i = s.counters.findIndex((x) => x.id === counter.id);
    if (i < 0) s.counters.push({ ...counter, open: false, tokenId: null });
    else Object.assign(s.counters[i]!, counter);
    write(s);
  },
  staff: async () => JSON.parse(localStorage.getItem('qf:staff') || '[]') as User[],
  saveStaff: async (value) => {
    const users = await mockGateway.staff();
    users.push({ id: crypto.randomUUID(), name: value.name, email: value.email, role: value.role });
    localStorage.setItem('qf:staff', JSON.stringify(users));
  },
  settings: async () =>
    JSON.parse(
      localStorage.getItem('qf:settings') ||
        '{"name":"Greenfield College","timezone":"Asia/Kolkata"}',
    ) as { name: string; timezone: string },
  saveSettings: async (value) => {
    localStorage.setItem('qf:settings', JSON.stringify(value));
  },
};
