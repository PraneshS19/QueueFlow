import type {
  Counter,
  Service,
  Snapshot,
  Ticket,
  TokenStatus,
  User,
  HistoryPage,
} from '@queueflow/contracts';
export interface Gateway {
  snapshot(): Promise<Snapshot>;
  history(page: number, search: string): Promise<HistoryPage>;
  currentTicket(): Promise<Ticket | null>;
  join(serviceId: string, key: string): Promise<Ticket>;
  cancel(): Promise<void>;
  me(): Promise<User | null>;
  login(email: string, password: string): Promise<User>;
  logout(): Promise<void>;
  counter(id: string, action: 'open' | 'close' | 'call-next'): Promise<void>;
  token(id: string, action: 'recall' | 'start' | 'complete' | 'no-show'): Promise<void>;
  saveService(service: Omit<Service, 'waiting' | 'activeCounters'>): Promise<void>;
  saveCounter(counter: Pick<Counter, 'id' | 'name' | 'serviceId'>): Promise<void>;
  staff(): Promise<User[]>;
  saveStaff(user: {
    name: string;
    email: string;
    password: string;
    role: 'STAFF' | 'ADMIN';
  }): Promise<void>;
  settings(): Promise<{ name: string; timezone: string }>;
  saveSettings(settings: { name: string; timezone: string }): Promise<void>;
  archiveService(id: string): Promise<void>;
  deleteCounter(id: string): Promise<void>;
  updateStaff(
    id: string,
    value: { name?: string; role?: 'STAFF' | 'ADMIN'; active?: boolean },
  ): Promise<void>;
}
export const actionStatus: Record<string, TokenStatus> = {
  start: 'SERVING',
  complete: 'COMPLETED',
  'no-show': 'NO_SHOW',
};
