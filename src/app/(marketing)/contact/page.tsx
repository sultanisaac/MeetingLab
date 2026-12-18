import type { Metadata } from 'next';
import { Clock, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { getRepositories } from '@/server/repositories';
import { ContactForm } from '@/components/marketing/contact-form';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Contact & Book a Tour',
  description:
    'Schedule a walkthrough of MeetingLab Menteng, Kebon Sirih, or Thamrin, or inquire about Virtual Office plans and recurring boardroom blocks.',
};

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const repos = await getRepositories();
  const locations = await repos.locations.listAll();

  return (
    <>
      <section className="border-b border-neutral-200 bg-blueprint-light py-14 text-navy-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="signal">TOUR &amp; CORPORATE INQUIRIES</Badge>
          <h1 className="mt-4 text-h1 text-navy-900">
            Book a 20-minute floor tour in Central Jakarta
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-500">
            Test our acoustic pods, inspect our Kebon Sirih mailroom lab, or plan a recurring
            Enterprise Lab rollout. Every inquiry submitted here appears live in the Admin Console.
          </p>
        </div>
      </section>

      <section className="bg-cloud-50 py-12 sm:py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <ContactForm locations={locations} />
          </div>

          <aside className="space-y-5 lg:col-span-5">
            <div className="rounded-[22px] border-2 border-signal-500/70 bg-neutral-0 p-6 text-navy-900">
              <p className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
                DIRECT CONCIERGE DESK
              </p>
              <h2 className="mt-2 text-xl font-bold text-navy-900">
                Fast response in WIB business hours
              </h2>
              <div className="mt-5 space-y-3 text-sm text-navy-900">
                <p className="flex items-center gap-2.5 font-lab">
                  <Clock className="h-4 w-4 text-steel-600" />
                  Mon–Sat, 08:00–20:00 WIB
                </p>
                <p className="flex items-center gap-2.5 font-lab">
                  <Mail className="h-4 w-4 text-steel-600" />
                  concierge@meetinglab.demo
                </p>
                <p className="flex items-center gap-2.5 text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-success" />
                  PKP &amp; PT/CV incorporation advisors on call
                </p>
              </div>
            </div>

            <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6">
              <h3 className="text-base font-bold text-navy-900">Our 3 Central Jakarta Hubs</h3>
              <ul className="mt-4 space-y-3.5 text-sm">
                {locations.map((loc) => (
                  <li key={loc.id} className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-steel-600" />
                    <div>
                      <p className="font-bold text-navy-900">
                        {loc.name} · {loc.buildingName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {loc.streetAddress}, {loc.district}, {loc.city} {loc.postalCode}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}

