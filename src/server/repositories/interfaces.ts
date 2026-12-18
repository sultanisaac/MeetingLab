import type {
  Booking,
  Company,
  DemoEmail,
  Invoice,
  Lead,
  Location,
  MailItem,
  MockPaymentSession,
  NotificationItem,
  Plan,
  Room,
  SessionRecord,
  SlotHold,
  Subscription,
  User,
} from '@/domain/schemas';

import type { SeedDataset } from '@/server/seed/data';

export interface RoomDaySignals {
  holds: Array<{ slotKey: string; userId: string; holdId: string; expiresAt: string }>;
  blockedSlots: string[];
}

export interface HoldAcquireResult {
  acquired: boolean;
  hold?: SlotHold;
  conflictingSlot?: string;
}

export interface ConfirmBookingWithHoldResult {
  confirmed: boolean;
  reason?: string;
  booking?: Booking;
}

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  listByCompany(companyId: string): Promise<User[]>;
  listAll(): Promise<User[]>;
  save(user: User): Promise<User>;
  delete(id: string): Promise<void>;
}

export interface SessionRepository {
  get(token: string): Promise<SessionRecord | null>;
  create(session: SessionRecord, ttlSeconds: number): Promise<void>;
  delete(token: string): Promise<void>;
  savePasswordResetToken(token: string, userId: string, ttlSeconds: number): Promise<void>;
  consumePasswordResetToken(token: string): Promise<string | null>;
}

export interface CompanyRepository {
  findById(id: string): Promise<Company | null>;
  listAll(): Promise<Company[]>;
  save(company: Company): Promise<Company>;
}

export interface PlanRepository {
  findById(id: string): Promise<Plan | null>;
  listAll(): Promise<Plan[]>;
  save(plan: Plan): Promise<Plan>;
}

export interface SubscriptionRepository {
  findById(id: string): Promise<Subscription | null>;
  findByCompanyId(companyId: string): Promise<Subscription | null>;
  listAll(): Promise<Subscription[]>;
  save(sub: Subscription): Promise<Subscription>;
}

export interface LocationRepository {
  findById(id: string): Promise<Location | null>;
  findBySlug(slug: string): Promise<Location | null>;
  listAll(): Promise<Location[]>;
  save(location: Location): Promise<Location>;
}

export interface RoomRepository {
  findById(id: string): Promise<Room | null>;
  findBySlug(slug: string): Promise<Room | null>;
  listAll(): Promise<Room[]>;
  listByLocation(locationId: string): Promise<Room[]>;
  save(room: Room): Promise<Room>;
  delete(id: string): Promise<void>;
  getBlockedSlots(roomId: string, dateWib: string): Promise<string[]>;
  setBlockedSlots(roomId: string, dateWib: string, slots: string[]): Promise<void>;
}

export interface HoldRepository {
  acquireSlots(params: {
    holdId: string;
    roomId: string;
    dateWib: string;
    slots: string[];
    userId: string;
    ttlSeconds: number;
  }): Promise<HoldAcquireResult>;
  getHold(holdId: string): Promise<SlotHold | null>;
  listActiveSlotsForRoomDate(
    roomId: string,
    dateWib: string,
  ): Promise<Array<{ slotKey: string; userId: string; holdId: string; expiresAt: string }>>;
  releaseHold(holdId: string): Promise<void>;
}

export interface BookingRepository {
  findById(id: string): Promise<Booking | null>;
  listByRoomAndDate(roomId: string, dateWib: string): Promise<Booking[]>;
  listByCompany(companyId: string): Promise<Booking[]>;
  listByUser(userId: string): Promise<Booking[]>;
  listByDate(dateWib: string): Promise<Booking[]>;
  listAll(): Promise<Booking[]>;
  save(booking: Booking): Promise<Booking>;
  /**
   * Atomically verifies no overlapping confirmed booking exists for the hold's slots,
   * confirms the booking, and releases the hold keys.
   */
  confirmAtomically(params: {
    booking: Booking;
    holdId?: string | null;
  }): Promise<ConfirmBookingWithHoldResult>;
}

export interface MailRepository {
  findById(id: string): Promise<MailItem | null>;
  listByCompany(companyId: string): Promise<MailItem[]>;
  listAll(): Promise<MailItem[]>;
  save(item: MailItem): Promise<MailItem>;
}

export interface BillingRepository {
  findInvoiceById(id: string): Promise<Invoice | null>;
  findInvoiceByNumber(invoiceNumber: string): Promise<Invoice | null>;
  listInvoicesByCompany(companyId: string): Promise<Invoice[]>;
  listInvoicesByUser(userId: string): Promise<Invoice[]>;
  listAllInvoices(): Promise<Invoice[]>;
  saveInvoice(invoice: Invoice): Promise<Invoice>;
  nextInvoiceSequence(): Promise<number>;
  saveMockPayment(session: MockPaymentSession, ttlSeconds: number): Promise<void>;
  getMockPayment(paymentId: string): Promise<MockPaymentSession | null>;
  updateMockPaymentStatus(
    paymentId: string,
    status: MockPaymentSession['status'],
  ): Promise<MockPaymentSession | null>;
}

export interface NotificationRepository {
  listByUser(userId: string): Promise<NotificationItem[]>;
  add(item: NotificationItem): Promise<void>;
  markRead(userId: string, notificationId: string): Promise<void>;
  markAllRead(userId: string): Promise<void>;
}

export interface LeadRepository {
  findById(id: string): Promise<Lead | null>;
  listAll(): Promise<Lead[]>;
  save(lead: Lead): Promise<Lead>;
}

export interface WebhookEventRepository {
  /** Returns true if this eventId is new and has now been claimed; false if already processed */
  claimEventOnce(eventId: string, ttlSeconds?: number): Promise<boolean>;
  hasProcessed(eventId: string): Promise<boolean>;
}

export interface DemoOutboxRepository {
  push(email: DemoEmail): Promise<void>;
  listRecent(limit?: number): Promise<DemoEmail[]>;
}

export interface MeetingLabRepositories {
  backend: 'redis' | 'memory';
  users: UserRepository;
  sessions: SessionRepository;
  companies: CompanyRepository;
  plans: PlanRepository;
  subscriptions: SubscriptionRepository;
  locations: LocationRepository;
  rooms: RoomRepository;
  holds: HoldRepository;
  bookings: BookingRepository;
  mail: MailRepository;
  billing: BillingRepository;
  notifications: NotificationRepository;
  leads: LeadRepository;
  webhookEvents: WebhookEventRepository;
  outbox: DemoOutboxRepository;
  getDaySignalsForRooms(
    roomIds: string[],
    dateWib: string,
  ): Promise<Record<string, RoomDaySignals>>;
  bulkSeed?(dataset: SeedDataset): Promise<void>;
  isSeeded(): Promise<boolean>;
  markSeeded(): Promise<void>;
  clearAll(): Promise<void>;
}

