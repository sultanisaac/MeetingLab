import { rangeToSlotKeys } from '@/domain/availability';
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
import type {
  ConfirmBookingWithHoldResult,
  HoldAcquireResult,
  MeetingLabRepositories,
  RoomDaySignals,
} from './interfaces';

interface ExpiringValue<T> {
  value: T;
  expiresAtMs: number;
}

interface MemoryState {
  seeded: boolean;
  users: Map<string, User>;
  emailToUserId: Map<string, string>;
  sessions: Map<string, ExpiringValue<SessionRecord>>;
  passwordResetTokens: Map<string, ExpiringValue<string>>;
  companies: Map<string, Company>;
  plans: Map<string, Plan>;
  subscriptions: Map<string, Subscription>;
  companyToSubId: Map<string, string>;
  locations: Map<string, Location>;
  rooms: Map<string, Room>;
  blockedSlots: Map<string, Set<string>>; // `${roomId}:${dateWib}` -> Set<slotKey>
  holdsById: Map<string, ExpiringValue<SlotHold>>;
  holdSlotLocks: Map<
    string,
    ExpiringValue<{ holdId: string; userId: string; expiresAt: string }>
  >; // `${roomId}:${dateWib}:${slot}`
  bookings: Map<string, Booking>;
  mail: Map<string, MailItem>;
  invoices: Map<string, Invoice>;
  invoiceSeq: number;
  mockPayments: Map<string, ExpiringValue<MockPaymentSession>>;
  notifications: Map<string, NotificationItem[]>; // userId -> items
  leads: Map<string, Lead>;
  webhookEvents: Map<string, number>; // eventId -> expiresAtMs
  outbox: DemoEmail[];
}

function createInitialState(): MemoryState {
  return {
    seeded: false,
    users: new Map(),
    emailToUserId: new Map(),
    sessions: new Map(),
    passwordResetTokens: new Map(),
    companies: new Map(),
    plans: new Map(),
    subscriptions: new Map(),
    companyToSubId: new Map(),
    locations: new Map(),
    rooms: new Map(),
    blockedSlots: new Map(),
    holdsById: new Map(),
    holdSlotLocks: new Map(),
    bookings: new Map(),
    mail: new Map(),
    invoices: new Map(),
    invoiceSeq: 120,
    mockPayments: new Map(),
    notifications: new Map(),
    leads: new Map(),
    webhookEvents: new Map(),
    outbox: [],
  };
}

const globalForMemory = globalThis as unknown as {
  __meetingLabMemoryState?: MemoryState;
};

function getGlobalMemoryState(): MemoryState {
  if (!globalForMemory.__meetingLabMemoryState) {
    globalForMemory.__meetingLabMemoryState = createInitialState();
  }
  return globalForMemory.__meetingLabMemoryState;
}

function isExpired(expiresAtMs: number): boolean {
  return Date.now() >= expiresAtMs;
}

/**
 * Zero-config in-memory repository implementation matching Redis NX/TTL semantics.
 * Can be instantiated in isolation (for unit tests) or shared via globalThis (for app dev/demo).
 */
export function createMemoryRepositories(isolated = false): MeetingLabRepositories {
  const state: MemoryState = isolated ? createInitialState() : getGlobalMemoryState();

  function pruneExpiredHolds(): void {
    const now = Date.now();
    for (const [k, entry] of state.holdSlotLocks.entries()) {
      if (now >= entry.expiresAtMs) state.holdSlotLocks.delete(k);
    }
    for (const [k, entry] of state.holdsById.entries()) {
      if (now >= entry.expiresAtMs) state.holdsById.delete(k);
    }
  }

  function releaseHoldSync(holdId: string): void {
    const holdEntry = state.holdsById.get(holdId);
    if (holdEntry) {
      for (const slot of holdEntry.value.slots) {
        const lockKey = `${holdEntry.value.roomId}:${holdEntry.value.dateWib}:${slot}`;
        const existing = state.holdSlotLocks.get(lockKey);
        if (existing && existing.value.holdId === holdId) {
          state.holdSlotLocks.delete(lockKey);
        }
      }
      state.holdsById.delete(holdId);
    }
  }

  return {
    backend: 'memory',

    users: {
      async findById(id) {
        return state.users.get(id) ?? null;
      },
      async findByEmail(email) {
        const id = state.emailToUserId.get(email.toLowerCase());
        return id ? (state.users.get(id) ?? null) : null;
      },
      async listByCompany(companyId) {
        return [...state.users.values()].filter((u) => u.companyId === companyId);
      },
      async listAll() {
        return [...state.users.values()];
      },
      async save(user) {
        const existing = state.users.get(user.id);
        if (existing && existing.email.toLowerCase() !== user.email.toLowerCase()) {
          state.emailToUserId.delete(existing.email.toLowerCase());
        }
        state.users.set(user.id, user);
        state.emailToUserId.set(user.email.toLowerCase(), user.id);
        return user;
      },
      async delete(id) {
        const existing = state.users.get(id);
        if (existing) {
          state.emailToUserId.delete(existing.email.toLowerCase());
          state.users.delete(id);
        }
      },
    },

    sessions: {
      async get(token) {
        const entry = state.sessions.get(token);
        if (!entry) return null;
        if (isExpired(entry.expiresAtMs)) {
          state.sessions.delete(token);
          return null;
        }
        return entry.value;
      },
      async create(session, ttlSeconds) {
        state.sessions.set(session.token, {
          value: session,
          expiresAtMs: Date.now() + ttlSeconds * 1000,
        });
      },
      async delete(token) {
        state.sessions.delete(token);
      },
      async savePasswordResetToken(token, userId, ttlSeconds) {
        state.passwordResetTokens.set(token, {
          value: userId,
          expiresAtMs: Date.now() + ttlSeconds * 1000,
        });
      },
      async consumePasswordResetToken(token) {
        const entry = state.passwordResetTokens.get(token);
        state.passwordResetTokens.delete(token);
        if (!entry || isExpired(entry.expiresAtMs)) return null;
        return entry.value;
      },
    },

    companies: {
      async findById(id) {
        return state.companies.get(id) ?? null;
      },
      async listAll() {
        return [...state.companies.values()].sort((a, b) => a.name.localeCompare(b.name));
      },
      async save(company) {
        state.companies.set(company.id, company);
        return company;
      },
    },

    plans: {
      async findById(id) {
        return state.plans.get(id) ?? null;
      },
      async listAll() {
        const order = ['starter', 'business', 'enterprise'];
        return [...state.plans.values()].sort(
          (a, b) => order.indexOf(a.id) - order.indexOf(b.id),
        );
      },
      async save(plan) {
        state.plans.set(plan.id, plan);
        return plan;
      },
    },

    subscriptions: {
      async findById(id) {
        return state.subscriptions.get(id) ?? null;
      },
      async findByCompanyId(companyId) {
        const subId = state.companyToSubId.get(companyId);
        return subId ? (state.subscriptions.get(subId) ?? null) : null;
      },
      async listAll() {
        return [...state.subscriptions.values()];
      },
      async save(sub) {
        state.subscriptions.set(sub.id, sub);
        state.companyToSubId.set(sub.companyId, sub.id);
        return sub;
      },
    },

    locations: {
      async findById(id) {
        return state.locations.get(id) ?? null;
      },
      async findBySlug(slug) {
        return [...state.locations.values()].find((l) => l.slug === slug) ?? null;
      },
      async listAll() {
        return [...state.locations.values()];
      },
      async save(location) {
        state.locations.set(location.id, location);
        return location;
      },
    },

    rooms: {
      async findById(id) {
        return state.rooms.get(id) ?? null;
      },
      async findBySlug(slug) {
        return [...state.rooms.values()].find((r) => r.slug === slug) ?? null;
      },
      async listAll() {
        return [...state.rooms.values()].sort((a, b) => a.code.localeCompare(b.code));
      },
      async listByLocation(locationId) {
        return [...state.rooms.values()]
          .filter((r) => r.locationId === locationId)
          .sort((a, b) => a.code.localeCompare(b.code));
      },
      async save(room) {
        state.rooms.set(room.id, room);
        return room;
      },
      async delete(id) {
        state.rooms.delete(id);
      },
      async getBlockedSlots(roomId, dateWib) {
        return [...(state.blockedSlots.get(`${roomId}:${dateWib}`) ?? [])];
      },
      async setBlockedSlots(roomId, dateWib, slots) {
        const key = `${roomId}:${dateWib}`;
        if (slots.length === 0) {
          state.blockedSlots.delete(key);
        } else {
          state.blockedSlots.set(key, new Set(slots));
        }
      },
    },

    holds: {
      async acquireSlots({ holdId, roomId, dateWib, slots, userId, ttlSeconds }): Promise<HoldAcquireResult> {
        pruneExpiredHolds();

        // Check confirmed bookings overlap first
        const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
        const existingBookings = [...state.bookings.values()].filter(
          (b) => b.roomId === roomId && b.dateWib === dateWib && activeStatuses.has(b.status),
        );
        const bookedSlotSet = new Set<string>();
        for (const booking of existingBookings) {
          for (const key of rangeToSlotKeys(booking.startMinute, booking.endMinute)) {
            bookedSlotSet.add(key);
          }
        }
        const blocked = state.blockedSlots.get(`${roomId}:${dateWib}`) ?? new Set<string>();

        for (const slot of slots) {
          if (bookedSlotSet.has(slot) || blocked.has(slot)) {
            return { acquired: false, conflictingSlot: slot };
          }
          const lockKey = `${roomId}:${dateWib}:${slot}`;
          const lock = state.holdSlotLocks.get(lockKey);
          if (lock && !isExpired(lock.expiresAtMs) && lock.value.userId !== userId) {
            return { acquired: false, conflictingSlot: slot };
          }
        }

        const expiresAtMs = Date.now() + ttlSeconds * 1000;
        const expiresAt = new Date(expiresAtMs).toISOString();
        const hold: SlotHold = {
          holdId,
          roomId,
          dateWib,
          slots,
          userId,
          expiresAt,
        };

        for (const slot of slots) {
          const lockKey = `${roomId}:${dateWib}:${slot}`;
          state.holdSlotLocks.set(lockKey, {
            value: { holdId, userId, expiresAt },
            expiresAtMs,
          });
        }
        state.holdsById.set(holdId, { value: hold, expiresAtMs });
        return { acquired: true, hold };
      },

      async getHold(holdId) {
        pruneExpiredHolds();
        return state.holdsById.get(holdId)?.value ?? null;
      },

      async listActiveSlotsForRoomDate(roomId, dateWib) {
        pruneExpiredHolds();
        const prefix = `${roomId}:${dateWib}:`;
        const results: Array<{ slotKey: string; userId: string; holdId: string; expiresAt: string }> = [];
        for (const [k, entry] of state.holdSlotLocks.entries()) {
          if (k.startsWith(prefix) && !isExpired(entry.expiresAtMs)) {
            results.push({
              slotKey: k.slice(prefix.length),
              userId: entry.value.userId,
              holdId: entry.value.holdId,
              expiresAt: entry.value.expiresAt,
            });
          }
        }
        return results;
      },

      async releaseHold(holdId) {
        releaseHoldSync(holdId);
      },
    },

    bookings: {
      async findById(id) {
        return state.bookings.get(id) ?? null;
      },
      async listByRoomAndDate(roomId, dateWib) {
        return [...state.bookings.values()]
          .filter((b) => b.roomId === roomId && b.dateWib === dateWib)
          .sort((a, b) => a.startMinute - b.startMinute);
      },
      async listByCompany(companyId) {
        return [...state.bookings.values()]
          .filter((b) => b.companyId === companyId)
          .sort((a, b) => {
            if (a.dateWib !== b.dateWib) return b.dateWib.localeCompare(a.dateWib);
            return b.startMinute - a.startMinute;
          });
      },
      async listByUser(userId) {
        return [...state.bookings.values()]
          .filter((b) => b.userId === userId)
          .sort((a, b) => {
            if (a.dateWib !== b.dateWib) return b.dateWib.localeCompare(a.dateWib);
            return b.startMinute - a.startMinute;
          });
      },
      async listByDate(dateWib) {
        return [...state.bookings.values()]
          .filter((b) => b.dateWib === dateWib)
          .sort((a, b) => a.startMinute - b.startMinute);
      },
      async listAll() {
        return [...state.bookings.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async save(booking) {
        state.bookings.set(booking.id, booking);
        return booking;
      },
      async confirmAtomically({ booking, holdId }): Promise<ConfirmBookingWithHoldResult> {
        pruneExpiredHolds();
        const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
        const conflict = [...state.bookings.values()].find(
          (b) =>
            b.id !== booking.id &&
            b.roomId === booking.roomId &&
            b.dateWib === booking.dateWib &&
            activeStatuses.has(b.status) &&
            booking.startMinute < b.endMinute &&
            booking.endMinute > b.startMinute,
        );
        if (conflict) {
          return {
            confirmed: false,
            reason: `Room already booked during ${conflict.bookingCode}.`,
          };
        }

        const confirmedBooking: Booking = {
          ...booking,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        };
        state.bookings.set(confirmedBooking.id, confirmedBooking);
        if (holdId) {
          releaseHoldSync(holdId);
        }
        return { confirmed: true, booking: confirmedBooking };
      },
    },

    mail: {
      async findById(id) {
        return state.mail.get(id) ?? null;
      },
      async listByCompany(companyId) {
        return [...state.mail.values()]
          .filter((m) => m.companyId === companyId)
          .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      },
      async listAll() {
        return [...state.mail.values()].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      },
      async save(item) {
        state.mail.set(item.id, item);
        return item;
      },
    },

    billing: {
      async findInvoiceById(id) {
        return state.invoices.get(id) ?? null;
      },
      async findInvoiceByNumber(invoiceNumber) {
        return [...state.invoices.values()].find((i) => i.invoiceNumber === invoiceNumber) ?? null;
      },
      async listInvoicesByCompany(companyId) {
        return [...state.invoices.values()]
          .filter((i) => i.companyId === companyId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async listInvoicesByUser(userId) {
        return [...state.invoices.values()]
          .filter((i) => i.userId === userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async listAllInvoices() {
        return [...state.invoices.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async saveInvoice(invoice) {
        state.invoices.set(invoice.id, invoice);
        return invoice;
      },
      async nextInvoiceSequence() {
        state.invoiceSeq += 1;
        return state.invoiceSeq;
      },
      async saveMockPayment(session, ttlSeconds) {
        state.mockPayments.set(session.paymentId, {
          value: session,
          expiresAtMs: Date.now() + ttlSeconds * 1000,
        });
      },
      async getMockPayment(paymentId) {
        const entry = state.mockPayments.get(paymentId);
        if (!entry) return null;
        if (isExpired(entry.expiresAtMs) && entry.value.status === 'pending') {
          return { ...entry.value, status: 'expired' };
        }
        return entry.value;
      },
      async updateMockPaymentStatus(paymentId, status) {
        const entry = state.mockPayments.get(paymentId);
        if (!entry) return null;
        const updated: MockPaymentSession = { ...entry.value, status };
        state.mockPayments.set(paymentId, { ...entry, value: updated });
        return updated;
      },
    },

    notifications: {
      async listByUser(userId) {
        return [...(state.notifications.get(userId) ?? [])].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
      },
      async add(item) {
        const list = state.notifications.get(item.userId) ?? [];
        list.unshift(item);
        state.notifications.set(item.userId, list.slice(0, 60));
      },
      async markRead(userId, notificationId) {
        const list = state.notifications.get(userId) ?? [];
        state.notifications.set(
          userId,
          list.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
        );
      },
      async markAllRead(userId) {
        const list = state.notifications.get(userId) ?? [];
        state.notifications.set(
          userId,
          list.map((n) => ({ ...n, read: true })),
        );
      },
    },

    leads: {
      async findById(id) {
        return state.leads.get(id) ?? null;
      },
      async listAll() {
        return [...state.leads.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      async save(lead) {
        state.leads.set(lead.id, lead);
        return lead;
      },
    },

    webhookEvents: {
      async claimEventOnce(eventId, ttlSeconds = 7 * 24 * 60 * 60) {
        const existing = state.webhookEvents.get(eventId);
        if (existing && !isExpired(existing)) {
          return false;
        }
        state.webhookEvents.set(eventId, Date.now() + ttlSeconds * 1000);
        return true;
      },
      async hasProcessed(eventId) {
        const existing = state.webhookEvents.get(eventId);
        return Boolean(existing && !isExpired(existing));
      },
    },

    outbox: {
      async push(email) {
        state.outbox.unshift(email);
        if (state.outbox.length > 100) {
          state.outbox.length = 100;
        }
      },
      async listRecent(limit = 40) {
        return state.outbox.slice(0, limit);
      },
    },

    async getDaySignalsForRooms(roomIds, dateWib) {
      const output: Record<string, RoomDaySignals> = {};
      for (const roomId of roomIds) {
        const holds: RoomDaySignals['holds'] = [];
        const prefix = `${roomId}|${dateWib}|`;
        for (const [key, entry] of state.holdSlotLocks.entries()) {
          if (!key.startsWith(prefix)) continue;
          if (isExpired(entry.expiresAtMs)) {
            state.holdSlotLocks.delete(key);
            continue;
          }
          holds.push({
            slotKey: key.slice(prefix.length),
            userId: entry.value.userId,
            holdId: entry.value.holdId,
            expiresAt: entry.value.expiresAt,
          });
        }
        const blockedSlots = [...(state.blockedSlots.get(`${roomId}|${dateWib}`) ?? [])];
        output[roomId] = { holds, blockedSlots };
      }
      return output;
    },

    async isSeeded() {
      return state.seeded;
    },

    async markSeeded() {
      state.seeded = true;
    },

    async clearAll() {
      const fresh = createInitialState();
      state.seeded = fresh.seeded;
      state.users = fresh.users;
      state.emailToUserId = fresh.emailToUserId;
      state.sessions = fresh.sessions;
      state.passwordResetTokens = fresh.passwordResetTokens;
      state.companies = fresh.companies;
      state.plans = fresh.plans;
      state.subscriptions = fresh.subscriptions;
      state.companyToSubId = fresh.companyToSubId;
      state.locations = fresh.locations;
      state.rooms = fresh.rooms;
      state.blockedSlots = fresh.blockedSlots;
      state.holdsById = fresh.holdsById;
      state.holdSlotLocks = fresh.holdSlotLocks;
      state.bookings = fresh.bookings;
      state.mail = fresh.mail;
      state.invoices = fresh.invoices;
      state.invoiceSeq = fresh.invoiceSeq;
      state.mockPayments = fresh.mockPayments;
      state.notifications = fresh.notifications;
      state.leads = fresh.leads;
      state.webhookEvents = fresh.webhookEvents;
      state.outbox = fresh.outbox;
    },
  };
}

