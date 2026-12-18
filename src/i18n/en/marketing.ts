export const marketingCopy = {
  hero: {
    eyebrow: 'CENTRAL JAKARTA · MENTENG · KEBON SIRIH · THAMRIN',
    headline: 'Your Jakarta address. Your meeting room. One login.',
    subheadline:
      'MeetingLab runs like software, not a landlord. Pick a Central Jakarta Virtual Office tier, book boardrooms by the hour in WIB, automate Xendit billing, and track every letter or package from one portal.',
    primaryCta: 'Book a room',
    secondaryCta: 'See plans',
  },
  stats: [
    { value: 1240, suffix: '+', label: 'Meetings hosted this year' },
    { value: 320, suffix: '', label: 'PT & CV entities registered' },
    { value: 99.4, suffix: '%', label: 'Same-hour mail log SLA' },
    { value: 3, suffix: '', label: 'Central Jakarta hubs' },
  ],
  services: [
    {
      code: 'LAB-01',
      title: 'Virtual Office & Domicile',
      description:
        'A verifiable Central Jakarta address in Menteng, Kebon Sirih, or Thamrin with building domicile letters, OSS readiness, and PKP-ready compliance support.',
      href: '/virtual-office',
      cta: 'Explore Virtual Office',
    },
    {
      code: 'LAB-02',
      title: 'Hourly Meeting Rooms',
      description:
        'Book acoustic Focus Pods, 8-seat Boardrooms, Pitch Theaters, or our 40-seat Event Lab in 30-minute WIB increments—with 20% member discounts and monthly included hours.',
      href: '/rooms',
      cta: 'Browse 14 rooms',
    },
    {
      code: 'LAB-03',
      title: 'Smart Mail & Package Lab',
      description:
        'No more chasing receptionists on WhatsApp. Every tax notice, bank token, and courier package triggers an instant portal signal with 1-click scan or GoSend forwarding.',
      href: '/portal/mail',
      cta: 'Preview mailroom flow',
    },
  ],
  howItWorks: [
    {
      step: '01',
      code: 'PLAN',
      title: 'Choose your Jakarta tier',
      description:
        'Pick Starter Address, Business, or Enterprise Lab—monthly or yearly (2 months free)—or book rooms pay-as-you-go as a guest.',
    },
    {
      step: '02',
      code: 'BOOK',
      title: 'Lock rooms in 30-min WIB slots',
      description:
        'See live availability across Menteng, Kebon Sirih, and Thamrin. Select contiguous hours, apply your included monthly quota, and add coffee or AV kits.',
    },
    {
      step: '03',
      code: 'PAY',
      title: 'Pay & auto-renew via Xendit',
      description:
        'Settle instantly via QRIS, BCA/Mandiri/BNI/BRI Virtual Account, e-wallets, or card. Invoices with PPN 11% generate automatically.',
    },
    {
      step: '04',
      code: 'SIGNAL',
      title: 'Manage mail, quota & docs in one login',
      description:
        'Get live mail drop alerts, request 300 DPI PDF scans, download domicile letters, reschedule rooms, and track billing from your Tenant Portal.',
    },
  ],
  testimonials: [
    {
      quote:
        'Before MeetingLab, our finance team chased three different WhatsApp numbers just to find out if a DJP letter had arrived. Now it lands in our portal within fifteen minutes with a scan button.',
      author: 'Dimas Pratama',
      role: 'Co-Founder & COO',
      company: 'PT Nusantara Kreatif Digital',
      location: 'Kebon Sirih',
    },
    {
      quote:
        'We host LP reviews three minutes from MRT Bundaran HI without paying for a 300-sqm lease. Our 8-hour Business quota and 20% member rate paid for the plan in week two.',
      author: 'Clara Tanuwijaya',
      role: 'Managing Partner',
      company: 'PT Prana Kapital Ventura',
      location: 'Thamrin',
    },
    {
      quote:
        'Setting up a Menteng domicile for corporate clients used to mean stacks of paper invoices. Xendit auto-renewal and instant PDF receipts let our legal ops stay completely lean.',
      author: 'Ayu Kusumawardhani',
      role: 'Senior Partner',
      company: 'PT Mahardika Konsultan Hukum',
      location: 'Menteng',
    },
  ],
  faqs: [
    {
      q: 'Can I use a MeetingLab address to register a PT, CV, or apply for PKP?',
      a: 'Yes. All three Central Jakarta hubs (Menteng, Kebon Sirih, Thamrin) are commercial-zoned office buildings. Business and Enterprise Lab plans include Building Domicile Confirmation letters; Enterprise Lab adds PKP-ready compliance support and inspection room coordination.',
    },
    {
      q: 'How do included meeting room hours and the 20% member rate work?',
      a: 'Every Virtual Office tier includes monthly meeting hours (2 h on Starter, 8 h on Business, 20 h on Enterprise Lab). At checkout you can toggle applying your remaining hours down to 30-minute granularity. Any hours beyond your quota are billed automatically at 20% off standard rates.',
    },
    {
      q: 'What happens when a tax letter, bank token, or package arrives for my company?',
      a: 'Our lobby concierge logs the item in MeetingLab Admin with sender, category, and tracking ID. Your team receives an instant portal notification and email alert—from there you can request a digital scan, dispatch GoSend forwarding, or schedule desk pickup.',
    },
    {
      q: 'How are room holds and double-booking prevented during checkout?',
      a: 'The moment you proceed to review & pay, MeetingLab locks every selected 30-minute slot atomically for 10 minutes with a live countdown timer. No other customer can book those slots while you complete QRIS or Virtual Account payment.',
    },
    {
      q: 'Can I switch between Monthly and Yearly billing or upgrade later?',
      a: 'Yes. Yearly billing gives you 2 months free (10x monthly rate). You can upgrade, downgrade, or switch cycles inside Portal → Billing with an instant proration preview before confirming.',
    },
  ],
} as const;

