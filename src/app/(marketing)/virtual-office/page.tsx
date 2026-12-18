import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Building2,
  FileCheck2,
  MailCheck,
  PhoneCall,
  Clock,
  ShieldCheck,
  ArrowRight,
  Check,
} from 'lucide-react';
import { getRepositories } from '@/server/repositories';
import { PricingSection } from '@/components/marketing/pricing-section';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const metadata: Metadata = {
  title: 'Virtual Office Central Jakarta',
  description:
    'Establish a credible Central Jakarta business address in Menteng, Kebon Sirih, or Thamrin with domicile support, digital mailroom scans, and monthly meeting room hours.',
};

export const dynamic = 'force-dynamic';

export default async function VirtualOfficePage() {
  const repos = await getRepositories();
  const plans = await repos.plans.listAll();

  const pillars = [
    {
      icon: Building2,
      title: 'Commercial-Zoned Jakarta Pusat Address',
      description:
        'Register your PT or CV at Menteng, Kebon Sirih, or Thamrin—eligible for OSS RBA NIB, corporate bank accounts, and official correspondence.',
    },
    {
      icon: FileCheck2,
      title: 'Building Domicile Letter Support',
      description:
        'Download signed Building Domicile Confirmation PDFs directly from Portal → Documents on Business and Enterprise Lab plans.',
    },
    {
      icon: MailCheck,
      title: 'Digital Mailroom & Scan-on-Request',
      description:
        'Every tax letter (DJP), bank token, and courier parcel is logged within 1 hour with 300 DPI scan requests or same-day GoSend forwarding.',
    },
    {
      icon: PhoneCall,
      title: 'Dedicated 021 Line & Call Answering',
      description:
        'Enterprise Lab includes a dedicated Jakarta 021 number answered in English or Bahasa Indonesia in your company name.',
    },
    {
      icon: Clock,
      title: 'Included Monthly Meeting Quota',
      description:
        'Use 2 h, 8 h, or 20 h of meeting room credit every month across all 14 rooms—plus 20% member pricing on every additional hour.',
    },
    {
      icon: ShieldCheck,
      title: 'PKP-Ready Compliance Option',
      description:
        'Host KPP tax verification visits in our private Menteng or Kebon Sirih boardrooms with pre-assembled lease and building documentation.',
    },
  ];

  return (
    <>
      <section className="border-b border-neutral-200 bg-blueprint-light py-14 text-navy-900 sm:py-18">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Badge variant="signal">VIRTUAL OFFICE · JAKARTA PUSAT</Badge>
          <h1 className="mt-4 max-w-3xl text-h1 text-navy-900">
            A flagship Central Jakarta address engineered like SaaS
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-500 sm:text-lg">
            Skip multi-year office leases and opaque reception desks. Get an instant Menteng, Kebon
            Sirih, or Thamrin address with real-time mail notifications, domicile documentation, and
            included boardroom hours.
          </p>
          <div className="mt-8 flex flex-wrap gap-3.5">
            <Button asChild size="lg">
              <Link href="/checkout/plan/business?cycle=monthly">
                Start Business plan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/contact">Schedule address consultation</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="bg-cloud-50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <span className="font-lab text-xs font-bold uppercase tracking-wider text-steel-600">
              WHAT IS INCLUDED
            </span>
            <h2 className="mt-2 text-h2 text-navy-900">
              Built for modern Indonesian PTs, PMAs, and remote teams
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-[20px] border border-neutral-200 bg-neutral-0 p-6"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-signal-100 text-ink">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-navy-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">{item.description}</p>
                </div>
              );
            })}
          </div>

          {/* PT / CV Setup Add-on Card (Crisp Light Accent Card) */}
          <div className="mt-12 rounded-[24px] border-2 border-signal-500 bg-neutral-0 p-6 text-navy-900 shadow-[var(--shadow-floating)] sm:p-8">
            <div className="grid items-center gap-6 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <Badge variant="signal">OPTIONAL LEGAL ADD-ON</Badge>
                <h3 className="mt-3 text-h2 text-navy-900">
                  PT / CV Establishment + Virtual Office Bundle
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Launching a new entity in Jakarta? Pair any yearly Virtual Office tier with our
                  notary partner bundle covering Deed of Establishment (Akta Pendirian), SK
                  Kemenkumham, Company NPWP, and OSS RBA NIB issuance.
                </p>
                <div className="mt-4 flex flex-wrap gap-4 text-xs text-navy-900">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cloud-50 px-3 py-1 border border-neutral-200">
                    <Check className="h-3.5 w-3.5 text-success" />
                    PT Lokal Setup: <strong className="font-lab">Rp 4.900.000</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cloud-50 px-3 py-1 border border-neutral-200">
                    <Check className="h-3.5 w-3.5 text-success" />
                    CV Establishment: <strong className="font-lab">Rp 2.750.000</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-cloud-50 px-3 py-1 border border-neutral-200">
                    <Check className="h-3.5 w-3.5 text-success" />
                    PKP Activation Assist: <strong className="font-lab">Rp 1.850.000</strong>
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-2.5 lg:col-span-4 lg:items-end">
                <Button asChild size="lg" className="w-full lg:w-auto">
                  <Link href="/contact">
                    Request PT/CV bundle quote
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <span className="font-lab text-[11px] text-slate-500">
                  Typical turnaround: 5–7 working days
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-neutral-200 bg-neutral-0 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto mb-8 max-w-2xl text-center">
            <h2 className="text-h2 text-navy-900">Compare Virtual Office tiers</h2>
            <p className="mt-2 text-sm text-slate-500">
              Every tier activates instantly in our demo checkout.
            </p>
          </div>
          <PricingSection plans={plans} showComparison />
        </div>
      </section>
    </>
  );
}
