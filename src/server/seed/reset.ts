import type { MeetingLabRepositories } from '@/server/repositories/interfaces';
import { generateSeedDataset } from './data';

export interface SeedSummary {
  backend: 'redis' | 'memory';
  plans: number;
  locations: number;
  rooms: number;
  companies: number;
  users: number;
  bookings: number;
  mail: number;
  invoices: number;
  leads: number;
}

/**
 * Clears the active store and populates it with deterministic Central Jakarta demo data.
 */
export async function resetAndSeedStore(repos: MeetingLabRepositories): Promise<SeedSummary> {
  await repos.clearAll();
  const data = generateSeedDataset();

  if (repos.bulkSeed) {
    await repos.bulkSeed(data);
  } else {
    await Promise.all([
      ...data.plans.map((p) => repos.plans.save(p)),
      ...data.locations.map((l) => repos.locations.save(l)),
      ...data.rooms.map((r) => repos.rooms.save(r)),
      ...data.companies.map((c) => repos.companies.save(c)),
      ...data.users.map((u) => repos.users.save(u)),
      ...data.subscriptions.map((s) => repos.subscriptions.save(s)),
      ...data.leads.map((lead) => repos.leads.save(lead)),
    ]);

    const chunkSave = async <T>(items: T[], fn: (item: T) => Promise<unknown>, size = 25) => {
      for (let i = 0; i < items.length; i += size) {
        await Promise.all(items.slice(i, i + size).map(fn));
      }
    };

    await chunkSave(data.bookings, (b) => repos.bookings.save(b));
    await chunkSave(data.mail, (m) => repos.mail.save(m));
    await chunkSave(data.invoices, (inv) => repos.billing.saveInvoice(inv));

    // Push oldest-first so newest ends up at top of lists
    for (const notif of [...data.notifications].reverse()) {
      await repos.notifications.add(notif);
    }
    for (const email of [...data.outbox].reverse()) {
      await repos.outbox.push(email);
    }

    await repos.markSeeded();
  }

  return {
    backend: repos.backend,
    plans: data.plans.length,
    locations: data.locations.length,
    rooms: data.rooms.length,
    companies: data.companies.length,
    users: data.users.length,
    bookings: data.bookings.length,
    mail: data.mail.length,
    invoices: data.invoices.length,
    leads: data.leads.length,
  };
}

