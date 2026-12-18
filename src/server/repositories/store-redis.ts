import { Redis } from '@upstash/redis';
import { getAllDailySlotMinutes, rangeToSlotKeys } from '@/domain/availability';
import { minutesToTime } from '@/domain/format';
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
} from './interfaces';

const KEYS = {
  seeded: 'meta:seeded',
  invoiceSeq: 'meta:invoice:seq',
  user: (id: string) => `user:${id}`,
  userEmail: (email: string) => `user:email:${email.toLowerCase()}`,
  usersAll: 'users:all',
  usersCompany: (companyId: string) => `users:company:${companyId}`,
  session: (token: string) => `session:${token}`,
  resetToken: (token: string) => `reset:${token}`,
  company: (id: string) => `company:${id}`,
  companiesAll: 'companies:all',
  plan: (id: string) => `plan:${id}`,
  plansAll: 'plans:all',
  subscription: (id: string) => `subscription:${id}`,
  subscriptionCompany: (companyId: string) => `subscription:company:${companyId}`,
  subscriptionsAll: 'subscriptions:all',
  location: (id: string) => `location:${id}`,
  locationsAll: 'locations:all',
  room: (id: string) => `room:${id}`,
  roomsAll: 'rooms:all',
  roomBlocks: (roomId: string, dateWib: string) => `block:${roomId}:${dateWib}`,
  holdRecord: (holdId: string) => `hold:record:${holdId}`,
  holdSlot: (roomId: string, dateWib: string, slot: string) =>
    `hold:${roomId}:${dateWib}:${slot}`,
  booking: (id: string) => `booking:${id}`,
  bookingsAll: 'bookings:all',
  bookingsRoomDate: (roomId: string, dateWib: string) => `bookings:room:${roomId}:${dateWib}`,
  bookingsDate: (dateWib: string) => `bookings:date:${dateWib}`,
  bookingsCompany: (companyId: string) => `bookings:company:${companyId}`,
  bookingsUser: (userId: string) => `bookings:user:${userId}`,
  mail: (id: string) => `mail:${id}`,
  mailAll: 'mail:all',
  mailCompany: (companyId: string) => `mail:company:${companyId}`,
  invoice: (id: string) => `invoice:${id}`,
  invoicesAll: 'invoices:all',
  invoicesCompany: (companyId: string) => `invoices:company:${companyId}`,
  invoicesUser: (userId: string) => `invoices:user:${userId}`,
  mockPayment: (paymentId: string) => `payment:mock:${paymentId}`,
  notifUser: (userId: string) => `notif:user:${userId}`,
  lead: (id: string) => `lead:${id}`,
  leadsAll: 'leads:all',
  xenditEvent: (eventId: string) => `xendit:event:${eventId}`,
  demoOutbox: 'demo:outbox',
};

async function mgetObjects<T>(redis: Redis, keys: string[]): Promise<T[]> {
  if (keys.length === 0) return [];
  const results = await redis.mget<Array<T | null>>(...keys);
  return results.filter((item): item is T => item !== null && item !== undefined);
}

/**
 * Upstash Redis repository implementation using exact documented key patterns,
 * `SET NX EX` slot holds, sorted-set indexing, and atomic booking confirmation.
 */
export function createRedisRepositories(redisClient?: Redis): MeetingLabRepositories {
  const redis = redisClient ?? Redis.fromEnv();

  return {
    backend: 'redis',

    users: {
      async findById(id) {
        return (await redis.get<User>(KEYS.user(id))) ?? null;
      },
      async findByEmail(email) {
        const id = await redis.get<string>(KEYS.userEmail(email));
        if (!id) return null;
        return (await redis.get<User>(KEYS.user(id))) ?? null;
      },
      async listByCompany(companyId) {
        const ids = await redis.smembers<string[]>(KEYS.usersCompany(companyId));
        return mgetObjects<User>(redis, ids.map(KEYS.user));
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.usersAll);
        return mgetObjects<User>(redis, ids.map(KEYS.user));
      },
      async save(user) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.user(user.id), user);
        pipe.set(KEYS.userEmail(user.email), user.id);
        pipe.sadd(KEYS.usersAll, user.id);
        if (user.companyId) {
          pipe.sadd(KEYS.usersCompany(user.companyId), user.id);
        }
        await pipe.exec();
        return user;
      },
      async delete(id) {
        const existing = await redis.get<User>(KEYS.user(id));
        if (!existing) return;
        const pipe = redis.pipeline();
        pipe.del(KEYS.user(id));
        pipe.del(KEYS.userEmail(existing.email));
        pipe.srem(KEYS.usersAll, id);
        if (existing.companyId) {
          pipe.srem(KEYS.usersCompany(existing.companyId), id);
        }
        await pipe.exec();
      },
    },

    sessions: {
      async get(token) {
        return (await redis.get<SessionRecord>(KEYS.session(token))) ?? null;
      },
      async create(session, ttlSeconds) {
        await redis.set(KEYS.session(session.token), session, { ex: ttlSeconds });
      },
      async delete(token) {
        await redis.del(KEYS.session(token));
      },
      async savePasswordResetToken(token, userId, ttlSeconds) {
        await redis.set(KEYS.resetToken(token), userId, { ex: ttlSeconds });
      },
      async consumePasswordResetToken(token) {
        const key = KEYS.resetToken(token);
        const userId = await redis.get<string>(key);
        if (userId) await redis.del(key);
        return userId ?? null;
      },
    },

    companies: {
      async findById(id) {
        return (await redis.get<Company>(KEYS.company(id))) ?? null;
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.companiesAll);
        const list = await mgetObjects<Company>(redis, ids.map(KEYS.company));
        return list.sort((a, b) => a.name.localeCompare(b.name));
      },
      async save(company) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.company(company.id), company);
        pipe.sadd(KEYS.companiesAll, company.id);
        await pipe.exec();
        return company;
      },
    },

    plans: {
      async findById(id) {
        return (await redis.get<Plan>(KEYS.plan(id))) ?? null;
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.plansAll);
        const list = await mgetObjects<Plan>(redis, ids.map(KEYS.plan));
        const order = ['starter', 'business', 'enterprise'];
        return list.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
      },
      async save(plan) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.plan(plan.id), plan);
        pipe.sadd(KEYS.plansAll, plan.id);
        await pipe.exec();
        return plan;
      },
    },

    subscriptions: {
      async findById(id) {
        return (await redis.get<Subscription>(KEYS.subscription(id))) ?? null;
      },
      async findByCompanyId(companyId) {
        const subId = await redis.get<string>(KEYS.subscriptionCompany(companyId));
        if (!subId) return null;
        return (await redis.get<Subscription>(KEYS.subscription(subId))) ?? null;
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.subscriptionsAll);
        return mgetObjects<Subscription>(redis, ids.map(KEYS.subscription));
      },
      async save(sub) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.subscription(sub.id), sub);
        pipe.set(KEYS.subscriptionCompany(sub.companyId), sub.id);
        pipe.sadd(KEYS.subscriptionsAll, sub.id);
        await pipe.exec();
        return sub;
      },
    },

    locations: {
      async findById(id) {
        return (await redis.get<Location>(KEYS.location(id))) ?? null;
      },
      async findBySlug(slug) {
        const ids = await redis.smembers<string[]>(KEYS.locationsAll);
        const list = await mgetObjects<Location>(redis, ids.map(KEYS.location));
        return list.find((l) => l.slug === slug) ?? null;
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.locationsAll);
        return mgetObjects<Location>(redis, ids.map(KEYS.location));
      },
      async save(location) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.location(location.id), location);
        pipe.sadd(KEYS.locationsAll, location.id);
        await pipe.exec();
        return location;
      },
    },

    rooms: {
      async findById(id) {
        return (await redis.get<Room>(KEYS.room(id))) ?? null;
      },
      async findBySlug(slug) {
        const ids = await redis.smembers<string[]>(KEYS.roomsAll);
        const list = await mgetObjects<Room>(redis, ids.map(KEYS.room));
        return list.find((r) => r.slug === slug) ?? null;
      },
      async listAll() {
        const ids = await redis.smembers<string[]>(KEYS.roomsAll);
        const list = await mgetObjects<Room>(redis, ids.map(KEYS.room));
        return list.sort((a, b) => a.code.localeCompare(b.code));
      },
      async listByLocation(locationId) {
        const ids = await redis.smembers<string[]>(KEYS.roomsAll);
        const list = await mgetObjects<Room>(redis, ids.map(KEYS.room));
        return list
          .filter((r) => r.locationId === locationId)
          .sort((a, b) => a.code.localeCompare(b.code));
      },
      async save(room) {
        const pipe = redis.pipeline();
        pipe.set(KEYS.room(room.id), room);
        pipe.sadd(KEYS.roomsAll, room.id);
        await pipe.exec();
        return room;
      },
      async getBlockedSlots(roomId, dateWib) {
        return await redis.smembers<string[]>(KEYS.roomBlocks(roomId, dateWib));
      },
      async setBlockedSlots(roomId, dateWib, slots) {
        const key = KEYS.roomBlocks(roomId, dateWib);
        await redis.del(key);
        if (slots.length > 0) {
          await redis.sadd(key, ...(slots as [string, ...string[]]));
        }
      },
    },

    holds: {
      async acquireSlots({ holdId, roomId, dateWib, slots, userId, ttlSeconds }): Promise<HoldAcquireResult> {
        // First check confirmed bookings and maintenance blocks
        const bookingIds = await redis.zrange<string[]>(KEYS.bookingsRoomDate(roomId, dateWib), 0, -1);
        const existingBookings = await mgetObjects<Booking>(redis, bookingIds.map(KEYS.booking));
        const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
        const bookedSlotSet = new Set<string>();
        for (const b of existingBookings) {
          if (!activeStatuses.has(b.status)) continue;
          for (const key of rangeToSlotKeys(b.startMinute, b.endMinute)) {
            bookedSlotSet.add(key);
          }
        }
        const blockedSlots = new Set(
          await redis.smembers<string[]>(KEYS.roomBlocks(roomId, dateWib)),
        );

        for (const slot of slots) {
          if (bookedSlotSet.has(slot) || blockedSlots.has(slot)) {
            return { acquired: false, conflictingSlot: slot };
          }
        }

        const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
        const lockValue = JSON.stringify({ holdId, userId, expiresAt });
        const acquiredKeys: string[] = [];

        for (const slot of slots) {
          const slotKey = KEYS.holdSlot(roomId, dateWib, slot);
          const setResult = await redis.set(slotKey, lockValue, {
            nx: true,
            ex: ttlSeconds,
          });
          if (setResult !== 'OK') {
            // Allow same user to refresh their own hold
            const existing = await redis.get<{ holdId: string; userId: string } | string>(slotKey);
            const parsed =
              typeof existing === 'string'
                ? (JSON.parse(existing) as { holdId: string; userId: string })
                : existing;
            if (parsed && parsed.userId === userId) {
              await redis.set(slotKey, lockValue, { ex: ttlSeconds });
              acquiredKeys.push(slotKey);
              continue;
            }
            // Roll back any keys we just acquired
            if (acquiredKeys.length > 0) {
              await redis.del(...acquiredKeys);
            }
            return { acquired: false, conflictingSlot: slot };
          }
          acquiredKeys.push(slotKey);
        }

        const hold: SlotHold = {
          holdId,
          roomId,
          dateWib,
          slots,
          userId,
          expiresAt,
        };
        await redis.set(KEYS.holdRecord(holdId), hold, { ex: ttlSeconds });
        return { acquired: true, hold };
      },

      async getHold(holdId) {
        return (await redis.get<SlotHold>(KEYS.holdRecord(holdId))) ?? null;
      },

      async listActiveSlotsForRoomDate(roomId, dateWib) {
        const allSlots = getAllDailySlotMinutes().map(minutesToTime);
        const keys = allSlots.map((slot) => KEYS.holdSlot(roomId, dateWib, slot));
        const values = await redis.mget<
          Array<{ holdId: string; userId: string; expiresAt: string } | string | null>
        >(...keys);

        const active: Array<{ slotKey: string; userId: string; holdId: string; expiresAt: string }> = [];
        values.forEach((raw, idx) => {
          if (!raw) return;
          const parsed =
            typeof raw === 'string'
              ? (JSON.parse(raw) as { holdId: string; userId: string; expiresAt: string })
              : raw;
          active.push({
            slotKey: allSlots[idx],
            userId: parsed.userId,
            holdId: parsed.holdId,
            expiresAt: parsed.expiresAt,
          });
        });
        return active;
      },

      async releaseHold(holdId) {
        const hold = await redis.get<SlotHold>(KEYS.holdRecord(holdId));
        if (!hold) return;
        const keys = [
          KEYS.holdRecord(holdId),
          ...hold.slots.map((s) => KEYS.holdSlot(hold.roomId, hold.dateWib, s)),
        ];
        await redis.del(...keys);
      },
    },

    bookings: {
      async findById(id) {
        return (await redis.get<Booking>(KEYS.booking(id))) ?? null;
      },
      async listByRoomAndDate(roomId, dateWib) {
        const ids = await redis.zrange<string[]>(KEYS.bookingsRoomDate(roomId, dateWib), 0, -1);
        const list = await mgetObjects<Booking>(redis, ids.map(KEYS.booking));
        return list.sort((a, b) => a.startMinute - b.startMinute);
      },
      async listByCompany(companyId) {
        const ids = await redis.zrange<string[]>(KEYS.bookingsCompany(companyId), 0, -1, {
          rev: true,
        });
        return mgetObjects<Booking>(redis, ids.map(KEYS.booking));
      },
      async listByUser(userId) {
        const ids = await redis.zrange<string[]>(KEYS.bookingsUser(userId), 0, -1, {
          rev: true,
        });
        return mgetObjects<Booking>(redis, ids.map(KEYS.booking));
      },
      async listByDate(dateWib) {
        const ids = await redis.zrange<string[]>(KEYS.bookingsDate(dateWib), 0, -1);
        const list = await mgetObjects<Booking>(redis, ids.map(KEYS.booking));
        return list.sort((a, b) => a.startMinute - b.startMinute);
      },
      async listAll() {
        const ids = await redis.zrange<string[]>(KEYS.bookingsAll, 0, -1, { rev: true });
        return mgetObjects<Booking>(redis, ids.map(KEYS.booking));
      },
      async save(booking) {
        const createdScore = new Date(booking.createdAt).getTime();
        const pipe = redis.pipeline();
        pipe.set(KEYS.booking(booking.id), booking);
        pipe.zadd(KEYS.bookingsAll, { score: createdScore, member: booking.id });
        pipe.zadd(KEYS.bookingsRoomDate(booking.roomId, booking.dateWib), {
          score: booking.startMinute,
          member: booking.id,
        });
        pipe.zadd(KEYS.bookingsDate(booking.dateWib), {
          score: booking.startMinute,
          member: booking.id,
        });
        pipe.zadd(KEYS.bookingsUser(booking.userId), {
          score: createdScore,
          member: booking.id,
        });
        if (booking.companyId) {
          pipe.zadd(KEYS.bookingsCompany(booking.companyId), {
            score: createdScore,
            member: booking.id,
          });
        }
        await pipe.exec();
        return booking;
      },
      async confirmAtomically({ booking, holdId }): Promise<ConfirmBookingWithHoldResult> {
        const existingIds = await redis.zrange<string[]>(
          KEYS.bookingsRoomDate(booking.roomId, booking.dateWib),
          0,
          -1,
        );
        const existing = await mgetObjects<Booking>(redis, existingIds.map(KEYS.booking));
        const activeStatuses = new Set(['confirmed', 'checked_in', 'completed']);
        const conflict = existing.find(
          (b) =>
            b.id !== booking.id &&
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
        const createdScore = new Date(confirmedBooking.createdAt).getTime();

        const tx = redis.multi();
        tx.set(KEYS.booking(confirmedBooking.id), confirmedBooking);
        tx.zadd(KEYS.bookingsAll, { score: createdScore, member: confirmedBooking.id });
        tx.zadd(KEYS.bookingsRoomDate(confirmedBooking.roomId, confirmedBooking.dateWib), {
          score: confirmedBooking.startMinute,
          member: confirmedBooking.id,
        });
        tx.zadd(KEYS.bookingsDate(confirmedBooking.dateWib), {
          score: confirmedBooking.startMinute,
          member: confirmedBooking.id,
        });
        tx.zadd(KEYS.bookingsUser(confirmedBooking.userId), {
          score: createdScore,
          member: confirmedBooking.id,
        });
        if (confirmedBooking.companyId) {
          tx.zadd(KEYS.bookingsCompany(confirmedBooking.companyId), {
            score: createdScore,
            member: confirmedBooking.id,
          });
        }

        if (holdId) {
          const hold = await redis.get<SlotHold>(KEYS.holdRecord(holdId));
          tx.del(KEYS.holdRecord(holdId));
          if (hold) {
            for (const slot of hold.slots) {
              tx.del(KEYS.holdSlot(hold.roomId, hold.dateWib, slot));
            }
          }
        }
        await tx.exec();
        return { confirmed: true, booking: confirmedBooking };
      },
    },

    mail: {
      async findById(id) {
        return (await redis.get<MailItem>(KEYS.mail(id))) ?? null;
      },
      async listByCompany(companyId) {
        const ids = await redis.zrange<string[]>(KEYS.mailCompany(companyId), 0, -1, {
          rev: true,
        });
        return mgetObjects<MailItem>(redis, ids.map(KEYS.mail));
      },
      async listAll() {
        const ids = await redis.zrange<string[]>(KEYS.mailAll, 0, -1, { rev: true });
        return mgetObjects<MailItem>(redis, ids.map(KEYS.mail));
      },
      async save(item) {
        const score = new Date(item.receivedAt).getTime();
        const pipe = redis.pipeline();
        pipe.set(KEYS.mail(item.id), item);
        pipe.zadd(KEYS.mailAll, { score, member: item.id });
        pipe.zadd(KEYS.mailCompany(item.companyId), { score, member: item.id });
        await pipe.exec();
        return item;
      },
    },

    billing: {
      async findInvoiceById(id) {
        return (await redis.get<Invoice>(KEYS.invoice(id))) ?? null;
      },
      async findInvoiceByNumber(invoiceNumber) {
        const ids = await redis.zrange<string[]>(KEYS.invoicesAll, 0, -1, { rev: true });
        const list = await mgetObjects<Invoice>(redis, ids.map(KEYS.invoice));
        return list.find((i) => i.invoiceNumber === invoiceNumber) ?? null;
      },
      async listInvoicesByCompany(companyId) {
        const ids = await redis.zrange<string[]>(KEYS.invoicesCompany(companyId), 0, -1, {
          rev: true,
        });
        return mgetObjects<Invoice>(redis, ids.map(KEYS.invoice));
      },
      async listInvoicesByUser(userId) {
        const ids = await redis.zrange<string[]>(KEYS.invoicesUser(userId), 0, -1, {
          rev: true,
        });
        return mgetObjects<Invoice>(redis, ids.map(KEYS.invoice));
      },
      async listAllInvoices() {
        const ids = await redis.zrange<string[]>(KEYS.invoicesAll, 0, -1, { rev: true });
        return mgetObjects<Invoice>(redis, ids.map(KEYS.invoice));
      },
      async saveInvoice(invoice) {
        const score = new Date(invoice.createdAt).getTime();
        const pipe = redis.pipeline();
        pipe.set(KEYS.invoice(invoice.id), invoice);
        pipe.zadd(KEYS.invoicesAll, { score, member: invoice.id });
        pipe.zadd(KEYS.invoicesUser(invoice.userId), { score, member: invoice.id });
        if (invoice.companyId) {
          pipe.zadd(KEYS.invoicesCompany(invoice.companyId), { score, member: invoice.id });
        }
        await pipe.exec();
        return invoice;
      },
      async nextInvoiceSequence() {
        const val = await redis.incr(KEYS.invoiceSeq);
        return val + 120;
      },
      async saveMockPayment(session, ttlSeconds) {
        await redis.set(KEYS.mockPayment(session.paymentId), session, { ex: ttlSeconds });
      },
      async getMockPayment(paymentId) {
        return (await redis.get<MockPaymentSession>(KEYS.mockPayment(paymentId))) ?? null;
      },
      async updateMockPaymentStatus(paymentId, status) {
        const existing = await redis.get<MockPaymentSession>(KEYS.mockPayment(paymentId));
        if (!existing) return null;
        const updated: MockPaymentSession = { ...existing, status };
        await redis.set(KEYS.mockPayment(paymentId), updated, { ex: 1800 });
        return updated;
      },
    },

    notifications: {
      async listByUser(userId) {
        const raw = await redis.lrange<NotificationItem>(KEYS.notifUser(userId), 0, 50);
        return raw ?? [];
      },
      async add(item) {
        const key = KEYS.notifUser(item.userId);
        await redis.lpush(key, item);
        await redis.ltrim(key, 0, 59);
      },
      async markRead(userId, notificationId) {
        const key = KEYS.notifUser(userId);
        const list = (await redis.lrange<NotificationItem>(key, 0, 59)) ?? [];
        const updated = list.map((n) => (n.id === notificationId ? { ...n, read: true } : n));
        await redis.del(key);
        if (updated.length > 0) {
          await redis.rpush(key, ...updated);
        }
      },
      async markAllRead(userId) {
        const key = KEYS.notifUser(userId);
        const list = (await redis.lrange<NotificationItem>(key, 0, 59)) ?? [];
        const updated = list.map((n) => ({ ...n, read: true }));
        await redis.del(key);
        if (updated.length > 0) {
          await redis.rpush(key, ...updated);
        }
      },
    },

    leads: {
      async findById(id) {
        return (await redis.get<Lead>(KEYS.lead(id))) ?? null;
      },
      async listAll() {
        const ids = await redis.zrange<string[]>(KEYS.leadsAll, 0, -1, { rev: true });
        return mgetObjects<Lead>(redis, ids.map(KEYS.lead));
      },
      async save(lead) {
        const score = new Date(lead.createdAt).getTime();
        const pipe = redis.pipeline();
        pipe.set(KEYS.lead(lead.id), lead);
        pipe.zadd(KEYS.leadsAll, { score, member: lead.id });
        await pipe.exec();
        return lead;
      },
    },

    webhookEvents: {
      async claimEventOnce(eventId, ttlSeconds = 7 * 24 * 60 * 60) {
        const result = await redis.set(KEYS.xenditEvent(eventId), '1', {
          nx: true,
          ex: ttlSeconds,
        });
        return result === 'OK';
      },
      async hasProcessed(eventId) {
        const exists = await redis.exists(KEYS.xenditEvent(eventId));
        return exists > 0;
      },
    },

    outbox: {
      async push(email) {
        await redis.lpush(KEYS.demoOutbox, email);
        await redis.ltrim(KEYS.demoOutbox, 0, 99);
      },
      async listRecent(limit = 40) {
        return (await redis.lrange<DemoEmail>(KEYS.demoOutbox, 0, Math.max(0, limit - 1))) ?? [];
      },
    },

    async isSeeded() {
      const val = await redis.get<string>(KEYS.seeded);
      return val === '1';
    },

    async markSeeded() {
      await redis.set(KEYS.seeded, '1');
    },

    async clearAll() {
      await redis.flushdb();
    },
  };
}

