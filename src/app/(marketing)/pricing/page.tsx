import type { Metadata } from 'next';
import Link from 'next/link';
import { BOOKING_ADDONS, ROOM_TYPE_RATES } from '@/domain/constants';
import { formatIDR } from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import { getDictionary } from '@/i18n';
import { getRepositories } from '@/server/repositories';
import { PricingSection } from '@/components/marketing/pricing-section';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'Pricing & Virtual Office Plans (IDR)',
  description:
    'Transparent Central Jakarta Virtual Office plans (Starter, Business, Enterprise Lab) with Monthly/Yearly billing, hourly meeting room rates, and add-ons.',
};

export const dynamic = 'force-dynamic';

export default async function PricingPage() {
  const repos = await getRepositories();
  const plans = await repos.plans.listAll();
  const faqs = getDictionary('en').marketing.faqs;

  return (
    <>
      <section className="border-b border-neutral-200 bg-blueprint-light py-14 text-navy-900 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6">
          <Badge variant="signal">TRANSPARENT IDR PRICING · NO HIDDEN FEES</Badge>
          <h1 className="mx-auto mt-4 max-w-3xl text-h1 text-navy-900">
            SaaS pricing for Jakarta&apos;s sharpest workspace
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-slate-500">
            Toggle Monthly or Yearly (2 months free), compare included meeting hours and mail scans,
            and check out instantly with Xendit.
          </p>
        </div>
      </section>

      <section className="bg-cloud-50 py-14 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <PricingSection plans={plans} showComparison />
        </div>
      </section>

      {/* Hourly Room Rates & Add-ons */}
      <section className="bg-mist-100 py-14 sm:py-18">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12">
          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-6">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              HOURLY ROOM RATES (WIB)
            </span>
            <h2 className="mt-1.5 text-h3 text-navy-900">
              Pay-per-hour rooms (20% off for members)
            </h2>
            <div className="mt-5 divide-y divide-neutral-200">
              {Object.entries(ROOM_TYPE_RATES).map(([key, item]) => (
                <div key={key} className="flex items-center justify-between py-3.5 text-sm">
                  <div>
                    <p className="font-bold text-navy-900">{item.label}</p>
                    <p className="text-xs text-slate-500">Capacity: {item.capacity} pax</p>
                  </div>
                  <div className="text-right font-lab">
                    <p className="font-bold text-navy-900">{formatIDR(item.hourlyRateIdr)}/h</p>
                    <p className="text-xs text-steel-600">
                      Member: {formatIDR(getMemberHourlyRateIdr(item.hourlyRateIdr))}/h
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <Button asChild variant="primary" className="mt-5 w-full">
              <Link href="/book">Book a room by the hour</Link>
            </Button>
          </div>

          <div className="rounded-[22px] border border-neutral-200 bg-neutral-0 p-6 lg:col-span-6">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              OPTIONAL MEETING ADD-ONS
            </span>
            <h2 className="mt-1.5 text-h3 text-navy-900">Hospitality & AV extras</h2>
            <div className="mt-5 divide-y divide-neutral-200">
              {BOOKING_ADDONS.map((addon) => (
                <div key={addon.id} className="flex items-start justify-between gap-4 py-3.5 text-sm">
                  <div>
                    <p className="font-bold text-navy-900">{addon.name}</p>
                    <p className="text-xs text-slate-500">{addon.description}</p>
                  </div>
                  <span className="shrink-0 font-lab font-bold text-navy-900">
                    {formatIDR(addon.priceIdr)}
                    <span className="text-xs font-normal text-slate-500">
                      {addon.unit === 'per_pax' ? '/pax' : '/session'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-cloud-50 py-14 sm:py-18">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <h2 className="text-center text-h2 text-navy-900">Billing & Plan FAQ</h2>
          <div className="mt-8 rounded-[22px] border border-neutral-200 bg-neutral-0 px-6 py-2">
            <Accordion type="single" collapsible defaultValue="p-faq-0">
              {faqs.map((faq, idx) => (
                <AccordionItem key={faq.q} value={`p-faq-${idx}`}>
                  <AccordionTrigger>{faq.q}</AccordionTrigger>
                  <AccordionContent>{faq.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>
    </>
  );
}

