import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Clock, MapPin, Phone, TrainFront } from 'lucide-react';
import { getRepositories } from '@/server/repositories';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Central Jakarta Locations — Menteng, Kebon Sirih, Thamrin',
  description:
    'Explore MeetingLab Central Jakarta hubs in Menteng, Kebon Sirih, and Thamrin with direct walking access to MRT Bundaran HI, KRL Gondangdia, and TransJakarta.',
};

export const dynamic = 'force-dynamic';

export default async function LocationsPage() {
  const repos = await getRepositories();
  const [locations, rooms] = await Promise.all([
    repos.locations.listAll(),
    repos.rooms.listAll(),
  ]);

  return (
    <>
      <section className="bg-navy-800 py-14 text-neutral-0 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="signalDark">JAKARTA PUSAT · 3 HUBS</Badge>
          <h1 className="mt-4 text-h1 text-neutral-0">
            Three Central Jakarta addresses built around transit
          </h1>
          <p className="mt-3 max-w-2xl text-base text-neutral-200">
            Every MeetingLab hub sits inside a commercial-zoned Jakarta Pusat building within an
            easy walk of MRT, KRL, and TransJakarta corridors. (Building names and street numbers
            are fictional for this demo.)
          </p>
        </div>
      </section>

      <section className="bg-cloud-50 py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {/* Stylized Blueprint Map */}
          <div className="overflow-hidden rounded-[24px] border border-neutral-200 bg-navy-950">
            <div className="relative aspect-[16/8] w-full">
              <Image
                src="/images/jakarta-map.svg"
                alt="Central Jakarta stylized transit map of MeetingLab Menteng, Kebon Sirih, and Thamrin"
                fill
                priority
                sizes="100vw"
                className="object-cover"
              />
            </div>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {locations.map((loc) => {
              const hubRooms = rooms.filter((r) => r.locationId === loc.id);
              const maxCap = Math.max(...hubRooms.map((r) => r.capacity), 0);
              return (
                <article
                  key={loc.id}
                  className="flex flex-col justify-between rounded-[22px] border border-neutral-200 bg-neutral-0 p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="signal">{hubRooms.length} rooms</Badge>
                      <span className="font-lab text-xs text-slate-500">Up to {maxCap} pax</span>
                    </div>

                    <h2 className="mt-4 text-xl font-extrabold text-navy-900">{loc.name}</h2>
                    <p className="mt-1 text-sm font-semibold text-steel-600">{loc.buildingName}</p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-500">{loc.description}</p>

                    <div className="mt-5 space-y-2.5 border-y border-neutral-200 py-4 text-xs text-navy-900">
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-steel-600" />
                        <span>
                          {loc.streetAddress}, {loc.district}, {loc.city} {loc.postalCode}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 font-lab">
                        <Clock className="h-4 w-4 shrink-0 text-steel-600" />
                        {loc.hours}
                      </p>
                      <p className="flex items-center gap-2 font-lab">
                        <Phone className="h-4 w-4 shrink-0 text-steel-600" />
                        {loc.phone}
                      </p>
                    </div>

                    <div className="mt-4">
                      <p className="font-lab text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Nearest Transit
                      </p>
                      <ul className="mt-2 space-y-1.5">
                        {loc.transit.map((t) => (
                          <li
                            key={t.station}
                            className="flex items-center justify-between rounded-[8px] bg-cloud-50 px-3 py-1.5 text-xs"
                          >
                            <span className="inline-flex items-center gap-1.5 font-medium text-navy-900">
                              <TrainFront className="h-3.5 w-3.5 text-steel-600" />
                              {t.station}
                            </span>
                            <span className="font-lab text-slate-500">{t.walkMinutes} min walk</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-2.5">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/contact?location=${loc.id}`}>Book tour</Link>
                    </Button>
                    <Button variant="primary" size="sm" asChild>
                      <Link href={`/book?location=${loc.id}`}>
                        Book room
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}

