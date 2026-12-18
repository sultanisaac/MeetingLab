import bcrypt from 'bcryptjs';
import {
  DEMO_ADMIN_EMAIL,
  DEMO_PASSWORD,
  DEMO_TENANT_EMAIL,
  PPN_RATE,
} from '@/domain/constants';
import {
  addDaysToDateWib,
  buildBookingCode,
  buildInvoiceNumber,
  getJakartaNowParts,
} from '@/domain/format';
import { getMemberHourlyRateIdr } from '@/domain/pricing';
import type {
  Booking,
  Company,
  DemoEmail,
  Invoice,
  Lead,
  Location,
  MailCategory,
  MailItem,
  MailStatus,
  NotificationItem,
  Plan,
  PlanId,
  Room,
  Subscription,
  User,
} from '@/domain/schemas';

export interface SeedDataset {
  plans: Plan[];
  locations: Location[];
  rooms: Room[];
  companies: Company[];
  users: User[];
  subscriptions: Subscription[];
  bookings: Booking[];
  mail: MailItem[];
  invoices: Invoice[];
  leads: Lead[];
  notifications: NotificationItem[];
  outbox: DemoEmail[];
}

/** Deterministic PRNG (Mulberry32) so seeded demo data is rich yet reproducible */
function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let cachedDemoPasswordHash: string | null = null;
function getDemoPasswordHash(): string {
  if (!cachedDemoPasswordHash) {
    cachedDemoPasswordHash = bcrypt.hashSync(DEMO_PASSWORD, 10);
  }
  return cachedDemoPasswordHash;
}

export const SEED_PLANS: Plan[] = [
  {
    id: 'starter',
    name: 'Starter Address',
    tagline: 'Establish a credible Jakarta Pusat business address with instant mail alerts.',
    monthlyPriceIdr: 350_000,
    yearlyPriceIdr: 3_500_000,
    includedMeetingHours: 2,
    includedScans: 2,
    memberRoomDiscount: 0.2,
    seatsIncluded: 1,
    domicileSupport: false,
    packageHandling: false,
    callAnswering: false,
    pkpReadyDocs: false,
    features: [
      'Prestigious Central Jakarta business address',
      'Real-time mail arrival notifications in portal',
      '2 digital envelope scans per month',
      '2 meeting room hours included monthly',
      'Online booking & automated Xendit invoicing',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    tagline: 'Everything growing Indonesian PTs need for client meetings, mail, and domicile.',
    badge: 'Most Popular',
    monthlyPriceIdr: 650_000,
    yearlyPriceIdr: 6_500_000,
    includedMeetingHours: 8,
    includedScans: null,
    memberRoomDiscount: 0.2,
    seatsIncluded: 3,
    domicileSupport: true,
    packageHandling: true,
    callAnswering: false,
    pkpReadyDocs: false,
    features: [
      'Everything in Starter Address',
      'Unlimited on-demand mail & document scans',
      'Courier & package handling with GoSend forwarding',
      '8 meeting room hours included monthly',
      'Domicile letter (SKDP/building confirmation) support',
      '20% member rate on all extra meeting hours',
    ],
  },
  {
    id: 'enterprise',
    name: 'Enterprise Lab',
    tagline: 'High-frequency client teams needing dedicated reception, phone line, and PKP docs.',
    badge: 'PKP Ready',
    monthlyPriceIdr: 1_250_000,
    yearlyPriceIdr: 12_500_000,
    includedMeetingHours: 20,
    includedScans: null,
    memberRoomDiscount: 0.2,
    seatsIncluded: 5,
    domicileSupport: true,
    packageHandling: true,
    callAnswering: true,
    pkpReadyDocs: true,
    features: [
      'Everything in Business',
      'Dedicated 021 Jakarta number & bilingual call answering',
      '20 meeting room hours included monthly',
      '5 team member portal seats with role permissions',
      'Priority room booking & VIP lobby reception',
      'PKP-ready compliance & tax inspection room access',
    ],
  },
];

export const SEED_LOCATIONS: Location[] = [
  {
    id: 'loc-menteng',
    slug: 'menteng',
    name: 'MeetingLab Menteng',
    shortName: 'Menteng',
    buildingName: 'Menara Cendana Suites',
    streetAddress: 'Jl. Teuku Umar Kav. 48, Floor 12',
    district: 'Menteng',
    city: 'Jakarta Pusat',
    postalCode: '10350',
    floorLabel: 'Level 12 · Heritage Diplomatic Quarter',
    hours: 'Mon–Sat · 08:00–20:00 WIB',
    phone: '+62 21 5089 1201',
    transit: [
      { mode: 'KRL', station: 'Stasiun Gondangdia', walkMinutes: 6 },
      { mode: 'TransJakarta', station: 'Halte Cut Meutia', walkMinutes: 4 },
      { mode: 'MRT', station: 'MRT Bundaran HI', walkMinutes: 11 },
    ],
    coordinates: { mapX: 64, mapY: 58 },
    description:
      'Quiet tree-lined diplomatic enclave suited for legal briefings, board reviews, and confidential investor pitches.',
  },
  {
    id: 'loc-kebon-sirih',
    slug: 'kebon-sirih',
    name: 'MeetingLab Kebon Sirih',
    shortName: 'Kebon Sirih',
    buildingName: 'Gedung Meridian Axis',
    streetAddress: 'Jl. Kebon Sirih Barat No. 112, Floor 9',
    district: 'Kebon Sirih',
    city: 'Jakarta Pusat',
    postalCode: '10340',
    floorLabel: 'Level 9 · Flagship Command Floor',
    hours: 'Mon–Sat · 08:00–20:00 WIB',
    phone: '+62 21 5089 1202',
    transit: [
      { mode: 'KRL', station: 'Stasiun Gondangdia', walkMinutes: 5 },
      { mode: 'TransJakarta', station: 'Halte Balai Kota', walkMinutes: 4 },
      { mode: 'MRT', station: 'MRT Bundaran HI', walkMinutes: 9 },
    ],
    coordinates: { mapX: 50, mapY: 36 },
    description:
      'Our flagship Central Jakarta hub linking government ministries, commercial banks, and creative founders on one floor.',
  },
  {
    id: 'loc-thamrin',
    slug: 'thamrin',
    name: 'MeetingLab Thamrin',
    shortName: 'Thamrin',
    buildingName: 'Wisma Sinyal Karya',
    streetAddress: 'Jl. M.H. Thamrin Kav. 84, Floor 18',
    district: 'Thamrin',
    city: 'Jakarta Pusat',
    postalCode: '10240',
    floorLabel: 'Level 18 · Skyline Executive Wing',
    hours: 'Mon–Sat · 08:00–20:00 WIB',
    phone: '+62 21 5089 1203',
    transit: [
      { mode: 'MRT', station: 'MRT Bundaran HI', walkMinutes: 3 },
      { mode: 'TransJakarta', station: 'Halte Sarinah', walkMinutes: 4 },
      { mode: 'MRT', station: 'MRT Dukuh Atas BNI', walkMinutes: 10 },
    ],
    coordinates: { mapX: 34, mapY: 64 },
    description:
      'Steps from MRT Bundaran HI with panoramic skyline boardrooms and a 40-seat Event Lab built for launches and town halls.',
  },
];

export const SEED_ROOMS: Room[] = [
  // Kebon Sirih (5 rooms — flagship floorplan)
  {
    id: 'room-kbs-01',
    slug: 'kebon-sirih-focus-pod-alpha',
    code: 'MTG-KBS-01',
    locationId: 'loc-kebon-sirih',
    name: 'Focus Pod Alpha',
    type: 'focus_pod',
    capacity: 2,
    hourlyRateIdr: 90_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(90_000),
    amenities: ['Acoustic Soundproofing', '1 Gbps Fiber Wi-Fi', '27" USB-C Monitor', 'Power & USB-C Hub'],
    description:
      'Acoustic 2-person lab booth tuned for confidential investor calls, candidate interviews, and focused deep work.',
    floorPosition: { zone: 'North Wing', x: 6, y: 10, w: 22, h: 30 },
    imageVariant: 'focus',
    rating: 4.8,
    reviewCount: 41,
    active: true,
  },
  {
    id: 'room-kbs-02',
    slug: 'kebon-sirih-huddle-signal',
    code: 'MTG-KBS-02',
    locationId: 'loc-kebon-sirih',
    name: 'Huddle Signal 4',
    type: 'huddle',
    capacity: 4,
    hourlyRateIdr: 150_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(150_000),
    amenities: ['55" 4K Display', 'Magnetic Glass Whiteboard', '1 Gbps Fiber Wi-Fi', 'Complimentary Brewed Coffee'],
    description:
      'Compact 4-seat sprint studio built for product reviews, partner syncs, and fast commercial sign-offs.',
    floorPosition: { zone: 'North Wing', x: 31, y: 10, w: 28, h: 30 },
    imageVariant: 'huddle',
    rating: 4.9,
    reviewCount: 54,
    active: true,
  },
  {
    id: 'room-kbs-03',
    slug: 'kebon-sirih-boardroom-b',
    code: 'MTG-KBS-03',
    locationId: 'loc-kebon-sirih',
    name: 'Boardroom B · Meridian',
    type: 'boardroom',
    capacity: 8,
    hourlyRateIdr: 275_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(275_000),
    amenities: ['75" 4K Display', 'Poly Studio Video Bar', 'Tabletop Power Pods', 'Glass Whiteboard', 'Lobby Reception'],
    description:
      'Signature 8-seat Central Jakarta boardroom with acoustic oak paneling, dual-mic conferencing, and curated lighting.',
    floorPosition: { zone: 'East Suite', x: 62, y: 10, w: 32, h: 38 },
    imageVariant: 'boardroom',
    rating: 4.9,
    reviewCount: 86,
    featuredBadge: 'Most Booked',
    active: true,
  },
  {
    id: 'room-kbs-04',
    slug: 'kebon-sirih-pitch-theater',
    code: 'MTG-KBS-04',
    locationId: 'loc-kebon-sirih',
    name: 'Pitch Theater Meridian',
    type: 'pitch_theater',
    capacity: 16,
    hourlyRateIdr: 450_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(450_000),
    amenities: ['98" Presentation Screen', 'Dual 4K PTZ Cameras', 'Wireless Clicker & Mic', 'Espresso Bar Access', 'VIP Reception'],
    description:
      '16-seat executive pitch room designed for Series A decks, enterprise procurement demos, and board workshops.',
    floorPosition: { zone: 'South Lab', x: 6, y: 52, w: 48, h: 38 },
    imageVariant: 'theater',
    rating: 5.0,
    reviewCount: 39,
    featuredBadge: 'Pitch Favorite',
    active: true,
  },
  {
    id: 'room-kbs-05',
    slug: 'kebon-sirih-boardroom-a',
    code: 'MTG-KBS-05',
    locationId: 'loc-kebon-sirih',
    name: 'Boardroom A · Axis',
    type: 'boardroom',
    capacity: 8,
    hourlyRateIdr: 275_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(275_000),
    amenities: ['65" 4K Display', 'Logitech Rally Bar', 'Acoustic Curtains', '1 Gbps Fiber Wi-Fi', 'Coffee Service'],
    description:
      'Sunlit corner boardroom overlooking Kebon Sirih with one-cable USB-C casting and instant receptionist support.',
    floorPosition: { zone: 'South East', x: 58, y: 54, w: 36, h: 36 },
    imageVariant: 'boardroom',
    rating: 4.8,
    reviewCount: 62,
    active: true,
  },

  // Menteng (5 rooms)
  {
    id: 'room-mnt-01',
    slug: 'menteng-focus-pod-cendana',
    code: 'MTG-MNT-01',
    locationId: 'loc-menteng',
    name: 'Focus Pod Cendana',
    type: 'focus_pod',
    capacity: 2,
    hourlyRateIdr: 90_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(90_000),
    amenities: ['Acoustic Soundproofing', '1 Gbps Fiber Wi-Fi', 'Ring Light & Webcam Mount', 'Power Hub'],
    description:
      'Quiet 2-person Menteng pod tailored for telehealth consultations, legal calls, and remote board dial-ins.',
    floorPosition: { zone: 'West Pavilion', x: 6, y: 12, w: 22, h: 28 },
    imageVariant: 'focus',
    rating: 4.8,
    reviewCount: 29,
    active: true,
  },
  {
    id: 'room-mnt-02',
    slug: 'menteng-huddle-teuku',
    code: 'MTG-MNT-02',
    locationId: 'loc-menteng',
    name: 'Huddle Studio Teuku',
    type: 'huddle',
    capacity: 4,
    hourlyRateIdr: 150_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(150_000),
    amenities: ['55" 4K Display', 'Whiteboard Wall', '1 Gbps Fiber Wi-Fi', 'Artisan Tea & Coffee'],
    description:
      'Refined 4-seat studio framed by Menteng greenery—built for client discovery and agency kickoffs.',
    floorPosition: { zone: 'West Pavilion', x: 31, y: 12, w: 26, h: 28 },
    imageVariant: 'huddle',
    rating: 4.9,
    reviewCount: 44,
    active: true,
  },
  {
    id: 'room-mnt-03',
    slug: 'menteng-boardroom-diplomat',
    code: 'MTG-MNT-03',
    locationId: 'loc-menteng',
    name: 'Boardroom Diplomat',
    type: 'boardroom',
    capacity: 8,
    hourlyRateIdr: 275_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(275_000),
    amenities: ['75" 4K Display', 'Poly Video Conferencing', 'Privacy Frosted Glass', 'Concierge Escort', '1 Gbps Fiber Wi-Fi'],
    description:
      'Private 8-seat boardroom prized by corporate counsel, family offices, and M&A advisory teams.',
    floorPosition: { zone: 'Central Wing', x: 60, y: 12, w: 34, h: 36 },
    imageVariant: 'boardroom',
    rating: 5.0,
    reviewCount: 73,
    featuredBadge: 'Executive Suite',
    active: true,
  },
  {
    id: 'room-mnt-04',
    slug: 'menteng-pitch-room-taman',
    code: 'MTG-MNT-04',
    locationId: 'loc-menteng',
    name: 'Pitch Theater Taman',
    type: 'pitch_theater',
    capacity: 16,
    hourlyRateIdr: 450_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(450_000),
    amenities: ['85" 4K Display', 'Hybrid Conference Audio', 'Modular U-Shape Seating', 'Catering Staging Counter'],
    description:
      'Flexible 16-seat presentation hall for quarterly business reviews, strategy offsites, and partner summits.',
    floorPosition: { zone: 'South Terrace', x: 6, y: 50, w: 50, h: 40 },
    imageVariant: 'theater',
    rating: 4.9,
    reviewCount: 31,
    active: true,
  },
  {
    id: 'room-mnt-05',
    slug: 'menteng-huddle-gondangdia',
    code: 'MTG-MNT-05',
    locationId: 'loc-menteng',
    name: 'Huddle Gondangdia',
    type: 'huddle',
    capacity: 4,
    hourlyRateIdr: 150_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(150_000),
    amenities: ['50" 4K Display', 'Glass Whiteboard', 'USB-C Dock', '1 Gbps Fiber Wi-Fi'],
    description:
      'Bright 4-seat room six minutes from Gondangdia station for rapid project syncs and tax consultant meetings.',
    floorPosition: { zone: 'East Corner', x: 60, y: 54, w: 34, h: 36 },
    imageVariant: 'huddle',
    rating: 4.7,
    reviewCount: 27,
    active: true,
  },

  // Thamrin (4 rooms)
  {
    id: 'room-thm-01',
    slug: 'thamrin-focus-pod-sky',
    code: 'MTG-THM-01',
    locationId: 'loc-thamrin',
    name: 'Focus Pod Skyline',
    type: 'focus_pod',
    capacity: 2,
    hourlyRateIdr: 90_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(90_000),
    amenities: ['Acoustic Soundproofing', '1 Gbps Fiber Wi-Fi', '27" Monitor', 'Ergonomic Task Seating'],
    description:
      'High-floor 2-person pod three minutes from MRT Bundaran HI for crisp calls between downtown meetings.',
    floorPosition: { zone: 'North Sky', x: 6, y: 10, w: 22, h: 30 },
    imageVariant: 'focus',
    rating: 4.8,
    reviewCount: 35,
    active: true,
  },
  {
    id: 'room-thm-02',
    slug: 'thamrin-huddle-bundaran',
    code: 'MTG-THM-02',
    locationId: 'loc-thamrin',
    name: 'Huddle Bundaran',
    type: 'huddle',
    capacity: 4,
    hourlyRateIdr: 150_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(150_000),
    amenities: ['55" 4K Display', 'Whiteboard Wall', '1 Gbps Fiber Wi-Fi', 'Specialty Coffee Bar'],
    description:
      'Glass-walled 4-seat huddle room with Thamrin skyline views and frictionless HDMI/USB-C wireless sharing.',
    floorPosition: { zone: 'North Sky', x: 31, y: 10, w: 26, h: 30 },
    imageVariant: 'huddle',
    rating: 4.9,
    reviewCount: 48,
    active: true,
  },
  {
    id: 'room-thm-03',
    slug: 'thamrin-boardroom-sinyal',
    code: 'MTG-THM-03',
    locationId: 'loc-thamrin',
    name: 'Boardroom Sinyal 18',
    type: 'boardroom',
    capacity: 8,
    hourlyRateIdr: 275_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(275_000),
    amenities: ['75" 4K Display', 'Dual Ceiling Array Mics', '4K Tracking Camera', 'Skyline Views', 'VIP Greeting'],
    description:
      'Executive 8-seat boardroom overlooking Bundaran HI—engineered for C-suite negotiations and regional video calls.',
    floorPosition: { zone: 'East Skyline', x: 60, y: 10, w: 34, h: 34 },
    imageVariant: 'boardroom',
    rating: 4.9,
    reviewCount: 79,
    featuredBadge: 'Skyline View',
    active: true,
  },
  {
    id: 'room-thm-04',
    slug: 'thamrin-event-lab-40',
    code: 'MTG-THM-04',
    locationId: 'loc-thamrin',
    name: 'Event Lab 40 · Thamrin',
    type: 'event_lab',
    capacity: 40,
    hourlyRateIdr: 950_000,
    memberHourlyRateIdr: getMemberHourlyRateIdr(950_000),
    amenities: [
      '4K Laser Projection Wall',
      '2 Handheld + 2 Lapel Mics',
      'Livestream Switcher',
      'Dedicated Event Host',
      '40-Seat Theater / Classroom Setup',
    ],
    description:
      'Flagship 40-seat Thamrin event space for product launches, press briefings, founder demo days, and corporate trainings.',
    floorPosition: { zone: 'Grand Lab', x: 6, y: 48, w: 88, h: 42 },
    imageVariant: 'event',
    rating: 5.0,
    reviewCount: 22,
    featuredBadge: '40-Pax Flagship',
    active: true,
  },
];

const TENANT_COMPANY_TEMPLATES: Array<{
  id: string;
  name: string;
  industry: string;
  planId: PlanId;
  locationId: string;
  ownerName: string;
  ownerEmail: string;
  npwp: string;
}> = [
  {
    id: 'comp-nusantara',
    name: 'PT Nusantara Kreatif Digital',
    industry: 'Digital Product & SaaS',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Dimas Pratama',
    ownerEmail: DEMO_TENANT_EMAIL,
    npwp: '09.412.883.1-021.000',
  },
  {
    id: 'comp-aksara',
    name: 'PT Aksara FinTech Solusi',
    industry: 'Financial Technology',
    planId: 'enterprise',
    locationId: 'loc-thamrin',
    ownerName: 'Siti Rahmawati',
    ownerEmail: 'siti@aksarafintech.demo',
    npwp: '08.731.402.5-022.000',
  },
  {
    id: 'comp-cakrawala',
    name: 'PT Cakrawala Logistik Nusantara',
    industry: 'Supply Chain & Logistics',
    planId: 'enterprise',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Hendra Wijaya',
    ownerEmail: 'hendra@cakrawalalogistik.demo',
    npwp: '07.224.918.3-021.000',
  },
  {
    id: 'comp-senja',
    name: 'CV Senja Arsitektur Studio',
    industry: 'Architecture & Interior',
    planId: 'business',
    locationId: 'loc-menteng',
    ownerName: 'Larissa Putri',
    ownerEmail: 'larissa@senjaarsitektur.demo',
    npwp: '06.519.224.8-023.000',
  },
  {
    id: 'comp-bintang',
    name: 'PT Bintang Medika Analitika',
    industry: 'HealthTech & Diagnostics',
    planId: 'enterprise',
    locationId: 'loc-menteng',
    ownerName: 'dr. Arif Santoso',
    ownerEmail: 'arif@bintangmedika.demo',
    npwp: '09.104.776.2-023.000',
  },
  {
    id: 'comp-gelora',
    name: 'PT Gelora Energi Hijau',
    industry: 'Clean Energy & ESG',
    planId: 'business',
    locationId: 'loc-thamrin',
    ownerName: 'Rizal Hakim',
    ownerEmail: 'rizal@geloraenergi.demo',
    npwp: '08.662.193.4-022.000',
  },
  {
    id: 'comp-mahardika',
    name: 'PT Mahardika Konsultan Hukum',
    industry: 'Legal & Corporate Advisory',
    planId: 'enterprise',
    locationId: 'loc-menteng',
    ownerName: 'Ayu Kusumawardhani',
    ownerEmail: 'ayu@mahardikalegal.demo',
    npwp: '07.881.309.1-023.000',
  },
  {
    id: 'comp-samudra',
    name: 'PT Samudra Data Persada',
    industry: 'Cloud & Data Engineering',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Kevin Halim',
    ownerEmail: 'kevin@samudradata.demo',
    npwp: '09.335.612.7-021.000',
  },
  {
    id: 'comp-karsa',
    name: 'PT Karsa Niaga Mandiri',
    industry: 'B2B Commerce',
    planId: 'starter',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Fajar Nugroho',
    ownerEmail: 'fajar@karsaniaga.demo',
    npwp: '05.410.882.9-021.000',
  },
  {
    id: 'comp-prana',
    name: 'PT Prana Kapital Ventura',
    industry: 'Venture Capital',
    planId: 'enterprise',
    locationId: 'loc-thamrin',
    ownerName: 'Clara Tanuwijaya',
    ownerEmail: 'clara@pranakapital.demo',
    npwp: '08.994.201.6-022.000',
  },
  {
    id: 'comp-lintas',
    name: 'PT Lintas Awan Teknologi',
    industry: 'Cybersecurity & DevOps',
    planId: 'business',
    locationId: 'loc-thamrin',
    ownerName: 'Bagus Setiawan',
    ownerEmail: 'bagus@lintasawan.demo',
    npwp: '09.772.145.3-022.000',
  },
  {
    id: 'comp-kencana',
    name: 'CV Kencana Rasa Kuliner',
    industry: 'F&B Brand Group',
    planId: 'starter',
    locationId: 'loc-menteng',
    ownerName: 'Maya Kartika',
    ownerEmail: 'maya@kencanarasa.demo',
    npwp: '06.120.994.5-023.000',
  },
  {
    id: 'comp-nawa',
    name: 'PT Nawa Media Komunika',
    industry: 'PR & Brand Strategy',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Taufik Hidayat',
    ownerEmail: 'taufik@nawamedia.demo',
    npwp: '07.619.044.2-021.000',
  },
  {
    id: 'comp-veritas',
    name: 'PT Veritas Pajak & Audit',
    industry: 'Accounting & Tax',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Dewi Anggraini',
    ownerEmail: 'dewi@veritaspajak.demo',
    npwp: '08.402.719.8-021.000',
  },
  {
    id: 'comp-surya',
    name: 'PT Surya Agritech Indonesia',
    industry: 'AgriTech',
    planId: 'business',
    locationId: 'loc-menteng',
    ownerName: 'Yoga Permana',
    ownerEmail: 'yoga@suryaagritech.demo',
    npwp: '09.518.332.1-023.000',
  },
  {
    id: 'comp-harmoni',
    name: 'PT Harmoni Talenta Global',
    industry: 'Executive Search & HR',
    planId: 'starter',
    locationId: 'loc-thamrin',
    ownerName: 'Nadia Puspita',
    ownerEmail: 'nadia@harmonitalenta.demo',
    npwp: '05.887.410.4-022.000',
  },
  {
    id: 'comp-rekayasa',
    name: 'PT Rekayasa Mobilitas Listrik',
    industry: 'EV & Mobility',
    planId: 'enterprise',
    locationId: 'loc-thamrin',
    ownerName: 'Andi Gunawan',
    ownerEmail: 'andi@rekayasamobilitas.demo',
    npwp: '09.611.209.7-022.000',
  },
  {
    id: 'comp-pesona',
    name: 'CV Pesona Kriya Ekspor',
    industry: 'Export & Trade',
    planId: 'starter',
    locationId: 'loc-menteng',
    ownerName: 'Rina Marlina',
    ownerEmail: 'rina@pesonakriya.demo',
    npwp: '06.308.551.2-023.000',
  },
  {
    id: 'comp-citra',
    name: 'PT Citra Properti Terpadu',
    industry: 'PropTech & Real Estate',
    planId: 'business',
    locationId: 'loc-thamrin',
    ownerName: 'Daniel Wibowo',
    ownerEmail: 'daniel@citraproperti.demo',
    npwp: '08.245.670.3-022.000',
  },
  {
    id: 'comp-indika',
    name: 'PT Indika Edukasi Digital',
    industry: 'EdTech',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Putri Wulandari',
    ownerEmail: 'putri@indikaedukasi.demo',
    npwp: '07.903.488.6-021.000',
  },
  {
    id: 'comp-gema',
    name: 'PT Gema Konstruksi Presisi',
    industry: 'Engineering & EPC',
    planId: 'starter',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Bambang Susilo',
    ownerEmail: 'bambang@gemakonstruksi.demo',
    npwp: '05.712.905.1-021.000',
  },
  {
    id: 'comp-loka',
    name: 'PT Loka Pariwisata Kurasi',
    industry: 'Hospitality & Travel',
    planId: 'starter',
    locationId: 'loc-menteng',
    ownerName: 'Salsa Aurelia',
    ownerEmail: 'salsa@lokapariwisata.demo',
    npwp: '06.449.180.9-023.000',
  },
  {
    id: 'comp-mira',
    name: 'PT Mira Biofarmasi Nusantara',
    industry: 'Biotech & Pharma',
    planId: 'business',
    locationId: 'loc-menteng',
    ownerName: 'dr. Reza Mahesa',
    ownerEmail: 'reza@mirabiofarmasi.demo',
    npwp: '08.511.792.4-023.000',
  },
  {
    id: 'comp-tunas',
    name: 'PT Tunas Pangan Lestari',
    industry: 'Food Supply Chain',
    planId: 'starter',
    locationId: 'loc-thamrin',
    ownerName: 'Eko Prasetyo',
    ownerEmail: 'eko@tunaspangan.demo',
    npwp: '05.994.316.8-022.000',
  },
  {
    id: 'comp-orbit',
    name: 'PT Orbit Otomasi Industri',
    industry: 'Industrial Robotics & IoT',
    planId: 'business',
    locationId: 'loc-kebon-sirih',
    ownerName: 'Gita Savitri',
    ownerEmail: 'gita@orbitotomasi.demo',
    npwp: '09.128.447.5-021.000',
  },
];

const MEETING_TITLES = [
  'Q4 Commercial Pipeline Review',
  'Series A Investor Sync',
  'Client Contract Finalization',
  'Product Design Sprint Kickoff',
  'Quarterly Board Advisory Call',
  'Enterprise Procurement Pitch',
  'Tax & Legal Compliance Review',
  'Partner Integration Workshop',
  'Annual Budget Alignment',
  'Go-To-Market Launch Planning',
  'Vendor Architecture Walkthrough',
  'Executive Candidate Interview',
];

const MAIL_TEMPLATES: Array<{
  category: MailCategory;
  sender: string;
  subject: string;
  variant: MailItem['envelopeVariant'];
}> = [
  {
    category: 'government_tax',
    sender: 'KPP Pratama Jakarta Menteng Satu (DJP)',
    subject: 'Surat Himbauan Pelaporan SPT Tahunan Badan',
    variant: 'official',
  },
  {
    category: 'bank',
    sender: 'PT Bank Central Asia Tbk (BCA Corporate)',
    subject: 'Corporate Giro Statement & KeyBCA Token Kit',
    variant: 'bank',
  },
  {
    category: 'bank',
    sender: 'Bank Mandiri Commercial Banking',
    subject: 'Kopra Corporate Account Welcome Pack',
    variant: 'bank',
  },
  {
    category: 'letter',
    sender: 'Notaris & PPAT Hendarto SH, MKn',
    subject: 'Salinan Akta Perubahan Perseroan & SK Kemenkumham',
    variant: 'official',
  },
  {
    category: 'package',
    sender: 'JNE Express YES · Jakarta Selatan',
    subject: 'Signed MSA Contract Binder & Company Stamp',
    variant: 'box',
  },
  {
    category: 'courier',
    sender: 'DHL Express Indonesia',
    subject: 'International Partner Agreement (Singapore HQ)',
    variant: 'courier',
  },
  {
    category: 'government_tax',
    sender: 'DPMPTSP DKI Jakarta (OSS RBA)',
    subject: 'Konfirmasi NIB & Verifikasi Domisili Usaha',
    variant: 'official',
  },
  {
    category: 'package',
    sender: 'SiCepat Ekspres',
    subject: 'Hardware Sample Kit — IoT Gateway Prototype',
    variant: 'box',
  },
  {
    category: 'letter',
    sender: 'BPJS Ketenagakerjaan Cabang Salemba',
    subject: 'Sertifikat Kepesertaan & Kartu Peserta Baru',
    variant: 'kraft',
  },
  {
    category: 'courier',
    sender: 'GoSend Instant · Sudirman',
    subject: 'Signed PO & Physical Tax Invoice (Faktur Pajak)',
    variant: 'kraft',
  },
];

const LEAD_TEMPLATES: Array<{
  name: string;
  email: string;
  phone: string;
  companyName: string;
  locationId: string;
  interest: Lead['interest'];
  status: Lead['status'];
  message: string;
}> = [
  {
    name: 'Anisa Maharani',
    email: 'anisa@velocepay.id',
    phone: '+62 812 8890 1122',
    companyName: 'PT Veloce Pembayaran Digital',
    locationId: 'loc-thamrin',
    interest: 'enterprise_lab',
    status: 'new',
    message: 'Looking for PKP-ready Virtual Office near Bundaran HI plus ~15h/month of boardrooms.',
  },
  {
    name: 'Darmawan Putra',
    email: 'darmawan@karyaarsip.co.id',
    phone: '+62 811 2245 7781',
    companyName: 'PT Karya Arsip Solusi',
    locationId: 'loc-kebon-sirih',
    interest: 'tour',
    status: 'new',
    message: 'Would like to tour Kebon Sirih Floor 9 this Thursday afternoon with our ops manager.',
  },
  {
    name: 'Michelle Hartono',
    email: 'michelle@luminahealth.id',
    phone: '+62 813 9901 4456',
    companyName: 'PT Lumina Diagnostik Sehat',
    locationId: 'loc-menteng',
    interest: 'virtual_office',
    status: 'contacted',
    message: 'Setting up a new PT PMA; need Menteng business address and mail scanning.',
  },
  {
    name: 'Bayu Kurniawan',
    email: 'bayu@sentralcargo.id',
    phone: '+62 815 7731 0098',
    companyName: 'PT Sentral Kargo Samudra',
    locationId: 'loc-kebon-sirih',
    interest: 'meeting_rooms',
    status: 'toured',
    message: 'Need recurring weekly 8-pax boardroom every Tuesday 10:00–13:00 WIB.',
  },
  {
    name: 'Steffi Wijaya',
    email: 'steffi@merakistudio.co',
    phone: '+62 812 3409 8821',
    companyName: 'CV Meraki Desain Komunika',
    locationId: 'loc-menteng',
    interest: 'virtual_office',
    status: 'converted',
    message: 'Upgrading from home address to Menteng Virtual Office on Business yearly billing.',
  },
  {
    name: 'Indra Kusuma',
    email: 'indra@panoramacapital.id',
    phone: '+62 811 9082 3311',
    companyName: 'PT Panorama Investama',
    locationId: 'loc-thamrin',
    interest: 'meeting_rooms',
    status: 'contacted',
    message: 'Hosting an LP investor summit for 35 guests in Event Lab 40 next month.',
  },
  {
    name: 'Farah Nabila',
    email: 'farah@halalcraft.id',
    phone: '+62 817 6640 2188',
    companyName: 'PT Berkah Kriya Nusantara',
    locationId: 'loc-kebon-sirih',
    interest: 'virtual_office',
    status: 'new',
    message: 'Interested in Starter Address plus PT incorporation referral.',
  },
  {
    name: 'Rendra Saputra',
    email: 'rendra@deltaai.id',
    phone: '+62 812 6012 9403',
    companyName: 'PT Delta Kecerdasan Buatan',
    locationId: 'loc-thamrin',
    interest: 'enterprise_lab',
    status: 'toured',
    message: 'Need 5 team seats, 20h room quota, and Thamrin address for enterprise RFPs.',
  },
  {
    name: 'Yuliana Tan',
    email: 'yuliana@pacifictax.id',
    phone: '+62 818 0921 5532',
    companyName: 'KAP Yuliana & Rekan',
    locationId: 'loc-menteng',
    interest: 'tour',
    status: 'contacted',
    message: 'Checking private boardroom acoustics for confidential client audits.',
  },
  {
    name: 'Gilang Ramadhan',
    email: 'gilang@kilatcommerce.id',
    phone: '+62 813 4421 7789',
    companyName: 'PT Kilat Niaga Indonesia',
    locationId: 'loc-kebon-sirih',
    interest: 'virtual_office',
    status: 'new',
    message: 'Can you forward packages via GoSend same-day to our Kemang warehouse?',
  },
  {
    name: 'Vania Lestari',
    email: 'vania@nordicmarine.id',
    phone: '+62 811 5532 9081',
    companyName: 'PT Maritim Samudra Hijau',
    locationId: 'loc-thamrin',
    interest: 'enterprise_lab',
    status: 'converted',
    message: 'Need dedicated 021 reception line and PKP compliance documentation.',
  },
  {
    name: 'Fikri Alamsyah',
    email: 'fikri@ruangcoding.id',
    phone: '+62 856 9123 4055',
    companyName: 'PT Ruang Kode Edukasi',
    locationId: 'loc-thamrin',
    interest: 'meeting_rooms',
    status: 'contacted',
    message: 'Weekend workshop pricing for Pitch Theater or Event Lab.',
  },
  {
    name: 'Novianti Salim',
    email: 'novianti@primaagro.co.id',
    phone: '+62 812 7701 3340',
    companyName: 'PT Prima Agro Makmur',
    locationId: 'loc-menteng',
    interest: 'virtual_office',
    status: 'toured',
    message: 'Comparing Business vs Enterprise plans for our Jakarta representative office.',
  },
  {
    name: 'Hafiz Pratama',
    email: 'hafiz@solusicloud.id',
    phone: '+62 819 3380 1209',
    companyName: 'PT Solusi Awan Nusantara',
    locationId: 'loc-kebon-sirih',
    interest: 'tour',
    status: 'new',
    message: 'Want to test Wi-Fi speed and video conference setup in Boardroom B.',
  },
  {
    name: 'Cindy Veronica',
    email: 'cindy@atelierkarsa.id',
    phone: '+62 812 9455 6120',
    companyName: 'PT Atelier Karsa Studio',
    locationId: 'loc-menteng',
    interest: 'virtual_office',
    status: 'contacted',
    message: 'Need domicile letter for bank account opening at BCA Menteng.',
  },
];

export function generateSeedDataset(referenceNow: Date = new Date()): SeedDataset {
  const rng = createRng(20261218);
  const nowParts = getJakartaNowParts(referenceNow);
  const todayWib = nowParts.dateWib;
  const passwordHash = getDemoPasswordHash();
  const nowIso = referenceNow.toISOString();

  const plans = SEED_PLANS;
  const locations = SEED_LOCATIONS;
  const rooms = SEED_ROOMS;

  const companies: Company[] = [];
  const users: User[] = [];
  const subscriptions: Subscription[] = [];

  // Admin account
  const adminUser: User = {
    id: 'user-admin',
    email: DEMO_ADMIN_EMAIL,
    passwordHash,
    name: 'Raka Mahendra',
    phone: '+62 21 5089 1200',
    role: 'admin',
    companyId: null,
    permissions: { canBookRooms: true, canManageBilling: true },
    notificationPrefs: {
      emailOnMailArrival: true,
      emailOnBookingConfirm: true,
      emailOnInvoice: true,
      whatsappAlerts: true,
    },
    createdAt: new Date(referenceNow.getTime() - 180 * 86400_000).toISOString(),
  };
  users.push(adminUser);

  // Build 25 tenant companies + owners + subscriptions
  TENANT_COMPANY_TEMPLATES.forEach((tpl, idx) => {
    const subId = `sub-${tpl.id}`;
    const createdDaysAgo = 40 + Math.floor(rng() * 140);
    const createdAt = new Date(referenceNow.getTime() - createdDaysAgo * 86400_000).toISOString();
    const cycle: 'monthly' | 'yearly' = idx % 3 === 1 ? 'yearly' : 'monthly';
    const periodStart = addDaysToDateWib(todayWib, -14);
    const periodEnd = addDaysToDateWib(periodStart, cycle === 'yearly' ? 365 : 30);

    const companyStatus: Company['status'] = idx === 11 || idx === 20 ? 'past_due' : 'active';
    const subStatus: Subscription['status'] =
      idx === 11 ? 'retrying' : idx === 20 ? 'past_due' : 'active';

    companies.push({
      id: tpl.id,
      name: tpl.name,
      npwp: tpl.npwp,
      industry: tpl.industry,
      addressLocationId: tpl.locationId,
      planId: tpl.planId,
      subscriptionId: subId,
      status: companyStatus,
      domicileNumber: `ML-DOM-JP-2026-${String(idx + 101).padStart(4, '0')}`,
      createdAt,
    });

    const ownerUserId = idx === 0 ? 'user-tenant-demo' : `user-owner-${idx + 1}`;
    users.push({
      id: ownerUserId,
      email: tpl.ownerEmail,
      passwordHash,
      name: tpl.ownerName,
      phone: `+62 812 ${String(1000 + idx * 37).slice(0, 4)} ${String(4100 + idx * 53).slice(0, 4)}`,
      role: 'tenant_owner',
      companyId: tpl.id,
      permissions: { canBookRooms: true, canManageBilling: true },
      notificationPrefs: {
        emailOnMailArrival: true,
        emailOnBookingConfirm: true,
        emailOnInvoice: true,
        whatsappAlerts: idx % 2 === 0,
      },
      createdAt,
    });

    const paymentMethods = [
      'BCA Virtual Account · Auto-invoice',
      'Mandiri Corporate VA · Xendit',
      'QRIS Auto-renew · Xendit',
      'Visa Corporate •••• 4821',
    ];

    subscriptions.push({
      id: subId,
      companyId: tpl.id,
      planId: tpl.planId,
      cycle,
      status: subStatus,
      currentPeriodStart: periodStart,
      currentPeriodEnd: periodEnd,
      nextBillingDate: periodEnd,
      paymentMethodSummary: paymentMethods[idx % paymentMethods.length],
      retryCount: subStatus === 'retrying' ? 1 : 0,
      cancelAtPeriodEnd: false,
      createdAt,
      updatedAt: nowIso,
    });
  });

  // Add 2 extra team members to primary demo tenant PT Nusantara Kreatif Digital
  users.push(
    {
      id: 'user-tenant-member-1',
      email: 'nadia@nusantarakreatif.demo',
      passwordHash,
      name: 'Nadia Kusuma',
      phone: '+62 813 8810 2231',
      role: 'tenant_member',
      companyId: 'comp-nusantara',
      permissions: { canBookRooms: true, canManageBilling: false },
      notificationPrefs: {
        emailOnMailArrival: true,
        emailOnBookingConfirm: true,
        emailOnInvoice: false,
        whatsappAlerts: false,
      },
      createdAt: new Date(referenceNow.getTime() - 60 * 86400_000).toISOString(),
    },
    {
      id: 'user-tenant-member-2',
      email: 'bima@nusantarakreatif.demo',
      passwordHash,
      name: 'Bima Aryanto',
      phone: '+62 811 7742 9901',
      role: 'tenant_member',
      companyId: 'comp-nusantara',
      permissions: { canBookRooms: true, canManageBilling: false },
      notificationPrefs: {
        emailOnMailArrival: false,
        emailOnBookingConfirm: true,
        emailOnInvoice: false,
        whatsappAlerts: false,
      },
      createdAt: new Date(referenceNow.getTime() - 32 * 86400_000).toISOString(),
    },
  );

  // Track room-date occupancy so zero seeded bookings ever collide
  const occupancy = new Map<string, Array<{ start: number; end: number }>>();
  function canPlace(roomId: string, dateWib: string, start: number, end: number): boolean {
    const key = `${roomId}:${dateWib}`;
    const list = occupancy.get(key) ?? [];
    return !list.some((r) => start < r.end && end > r.start);
  }
  function reserve(roomId: string, dateWib: string, start: number, end: number): void {
    const key = `${roomId}:${dateWib}`;
    const list = occupancy.get(key) ?? [];
    list.push({ start, end });
    occupancy.set(key, list);
  }

  const bookings: Booking[] = [];
  let bookingSeq = 1;

  function makeBooking(params: {
    id?: string;
    room: Room;
    company: Company;
    user: User;
    dateWib: string;
    startMinute: number;
    endMinute: number;
    title: string;
    attendees: number;
    quotaHoursApplied: number;
    status: Booking['status'];
    invoiceId?: string | null;
  }): Booking {
    const durationMinutes = params.endMinute - params.startMinute;
    const hours = durationMinutes / 60;
    const baseSub = Math.round(params.room.hourlyRateIdr * hours);
    const memberSub = Math.round(params.room.memberHourlyRateIdr * hours);
    const memberDiscountIdr = baseSub - memberSub;
    const quotaDiscountIdr = Math.round(
      params.quotaHoursApplied * params.room.memberHourlyRateIdr,
    );
    const chargeable = Math.max(0, memberSub - quotaDiscountIdr);
    const taxIdr = Math.round(chargeable * PPN_RATE);
    const totalIdr = chargeable + taxIdr;
    const seq = bookingSeq++;
    reserve(params.room.id, params.dateWib, params.startMinute, params.endMinute);

    return {
      id: params.id ?? `bk-seed-${String(seq).padStart(4, '0')}`,
      bookingCode: buildBookingCode(seq),
      roomId: params.room.id,
      locationId: params.room.locationId,
      companyId: params.company.id,
      userId: params.user.id,
      bookerName: params.user.name,
      bookerEmail: params.user.email,
      dateWib: params.dateWib,
      startMinute: params.startMinute,
      endMinute: params.endMinute,
      durationMinutes,
      title: params.title,
      attendees: Math.min(params.attendees, params.room.capacity),
      guestEmails: ['client@partner.demo'],
      addOns: [],
      quotaHoursApplied: params.quotaHoursApplied,
      subtotalIdr: chargeable,
      memberDiscountIdr,
      quotaDiscountIdr,
      taxIdr,
      totalIdr,
      status: params.status,
      invoiceId: params.invoiceId ?? null,
      holdId: null,
      createdAt: new Date(referenceNow.getTime() - (seq % 15) * 3600_000).toISOString(),
      updatedAt: nowIso,
    };
  }

  // Curated bookings for demo tenant PT Nusantara Kreatif Digital:
  // Total quota used this month = 4.5 h out of 8 h Business plan (3.5 h left!)
  const demoCompany = companies[0];
  const demoUser = users.find((u) => u.id === 'user-tenant-demo')!;
  const currentMonthPrefix = todayWib.slice(0, 7);
  const safeSameMonthPast = (daysBack: number): string => {
    const candidate = addDaysToDateWib(todayWib, -daysBack);
    return candidate.startsWith(currentMonthPrefix) ? candidate : todayWib;
  };
  const safeSameMonthFuture = (daysAhead: number): string => {
    const candidate = addDaysToDateWib(todayWib, daysAhead);
    return candidate.startsWith(currentMonthPrefix) ? candidate : todayWib;
  };

  bookings.push(
    makeBooking({
      id: 'bk-demo-1',
      room: rooms[2], // Boardroom B · Meridian
      company: demoCompany,
      user: demoUser,
      dateWib: safeSameMonthPast(4),
      startMinute: 10 * 60,
      endMinute: 12 * 60, // 2.0h
      title: 'Q4 Enterprise Partnership Review',
      attendees: 7,
      quotaHoursApplied: 2,
      status: 'completed',
    }),
    makeBooking({
      id: 'bk-demo-2',
      room: rooms[1], // Huddle Signal 4
      company: demoCompany,
      user: demoUser,
      dateWib: safeSameMonthPast(2),
      startMinute: 13 * 60 + 30,
      endMinute: 15 * 60, // 1.5h
      title: 'Product Roadmap & UX Critique',
      attendees: 4,
      quotaHoursApplied: 1.5,
      status: 'completed',
    }),
    makeBooking({
      id: 'bk-demo-3',
      room: rooms[2], // Boardroom B · Meridian
      company: demoCompany,
      user: demoUser,
      dateWib: safeSameMonthFuture(2),
      startMinute: 14 * 60,
      endMinute: 15 * 60, // 1.0h -> total quota applied this month = 4.5h (3.5h left!)
      title: 'Series A Investor Deck Dry Run',
      attendees: 6,
      quotaHoursApplied: 1,
      status: 'confirmed',
    }),
    makeBooking({
      id: 'bk-demo-4',
      room: rooms[12], // Boardroom Sinyal 18 Thamrin
      company: demoCompany,
      user: demoUser,
      dateWib: addDaysToDateWib(todayWib, 5),
      startMinute: 10 * 60,
      endMinute: 12 * 60,
      title: 'Key Account Renewal Workshop',
      attendees: 8,
      quotaHoursApplied: 0,
      status: 'confirmed',
    }),
    makeBooking({
      id: 'bk-demo-5',
      room: rooms[7], // Boardroom Diplomat Menteng
      company: demoCompany,
      user: demoUser,
      dateWib: addDaysToDateWib(todayWib, -18),
      startMinute: 9 * 60,
      endMinute: 11 * 60,
      title: 'Legal Counsel & Domicile Review',
      attendees: 5,
      quotaHoursApplied: 2,
      status: 'completed',
    }),
  );

  // Guaranteed Today Board bookings across all 3 locations (realistic busy day in Jakarta)
  const todayShowcase: Array<{
    roomIdx: number;
    companyIdx: number;
    startH: number;
    durH: number;
    title: string;
    status: Booking['status'];
  }> = [
    { roomIdx: 0, companyIdx: 7, startH: 9, durH: 1, title: 'Engineering 1:1', status: 'checked_in' },
    { roomIdx: 1, companyIdx: 12, startH: 10, durH: 1.5, title: 'Brand Campaign Sprint', status: 'checked_in' },
    { roomIdx: 2, companyIdx: 2, startH: 10, durH: 2, title: 'Logistics Partner Board Sync', status: 'checked_in' },
    { roomIdx: 2, companyIdx: 13, startH: 14, durH: 2, title: 'Annual Tax Audit Briefing', status: 'confirmed' },
    { roomIdx: 3, companyIdx: 19, startH: 13, durH: 2, title: 'EdTech Investor Pitch', status: 'confirmed' },
    { roomIdx: 4, companyIdx: 24, startH: 11, durH: 1.5, title: 'IoT Client Demo', status: 'checked_in' },
    { roomIdx: 6, companyIdx: 3, startH: 10, durH: 2, title: 'Architectural Concept Review', status: 'checked_in' },
    { roomIdx: 7, companyIdx: 6, startH: 11, durH: 2, title: 'M&A Term Sheet Negotiation', status: 'confirmed' },
    { roomIdx: 7, companyIdx: 4, startH: 15, durH: 1.5, title: 'Clinical Lab Partner Sync', status: 'confirmed' },
    { roomIdx: 8, companyIdx: 14, startH: 13, durH: 2, title: 'AgriTech Distribution Summit', status: 'confirmed' },
    { roomIdx: 11, companyIdx: 5, startH: 10, durH: 1.5, title: 'ESG Reporting Workshop', status: 'checked_in' },
    { roomIdx: 12, companyIdx: 1, startH: 9.5, durH: 2, title: 'Fintech Compliance Committee', status: 'checked_in' },
    { roomIdx: 12, companyIdx: 9, startH: 14, durH: 2, title: 'LP Quarterly Portfolio Review', status: 'confirmed' },
    { roomIdx: 13, companyIdx: 16, startH: 13, durH: 3, title: 'EV Fleet Partner Launch', status: 'confirmed' },
  ];

  for (const item of todayShowcase) {
    const room = rooms[item.roomIdx];
    const company = companies[item.companyIdx];
    const owner = users.find((u) => u.companyId === company.id && u.role === 'tenant_owner')!;
    const startMin = Math.round(item.startH * 60);
    const endMin = Math.round((item.startH + item.durH) * 60);
    if (canPlace(room.id, todayWib, startMin, endMin)) {
      bookings.push(
        makeBooking({
          room,
          company,
          user: owner,
          dateWib: todayWib,
          startMinute: startMin,
          endMinute: endMin,
          title: item.title,
          attendees: Math.max(2, Math.floor(room.capacity * 0.7)),
          quotaHoursApplied: Math.min(item.durH, 1),
          status: item.status,
        }),
      );
    }
  }

  // Generate ~185 more bookings across past 30 days & next 28 days (total ~204 bookings)
  const peakStartMinutes = [
    9 * 60,
    9 * 60 + 30,
    10 * 60,
    10 * 60,
    10 * 60 + 30,
    11 * 60,
    13 * 60,
    13 * 60 + 30,
    14 * 60,
    14 * 60,
    15 * 60,
    16 * 60,
  ];
  const durations = [60, 60, 90, 120, 120, 180];

  let attempts = 0;
  while (bookings.length < 204 && attempts < 900) {
    attempts += 1;
    const dayOffset = Math.floor(rng() * 58) - 30; // -30..+27
    if (dayOffset === 0) continue; // keep today clean with curated schedule + open slots to test
    const dateWib = addDaysToDateWib(todayWib, dayOffset);
    const room = rooms[Math.floor(rng() * rooms.length)];
    // Skip demo company (idx 0) so demo tenant quota stays exact at 4.5/8h
    const companyIdx = 1 + Math.floor(rng() * (companies.length - 1));
    const company = companies[companyIdx];
    const owner = users.find((u) => u.companyId === company.id && u.role === 'tenant_owner')!;
    const startMinute = peakStartMinutes[Math.floor(rng() * peakStartMinutes.length)];
    const dur = durations[Math.floor(rng() * durations.length)];
    const endMinute = Math.min(20 * 60, startMinute + dur);
    if (endMinute - startMinute < 60) continue;
    if (!canPlace(room.id, dateWib, startMinute, endMinute)) continue;

    let status: Booking['status'];
    if (dayOffset < 0) {
      status = rng() < 0.08 ? 'cancelled' : 'completed';
    } else {
      status = rng() < 0.06 ? 'cancelled' : 'confirmed';
    }

    bookings.push(
      makeBooking({
        room,
        company,
        user: owner,
        dateWib,
        startMinute,
        endMinute,
        title: MEETING_TITLES[Math.floor(rng() * MEETING_TITLES.length)],
        attendees: Math.max(2, Math.min(room.capacity, 2 + Math.floor(rng() * room.capacity))),
        quotaHoursApplied: rng() < 0.45 ? Math.min(2, (endMinute - startMinute) / 60) : 0,
        status,
      }),
    );
  }

  // Generate ~120 mail items (including 10 rich items for PT Nusantara Kreatif Digital)
  const mail: MailItem[] = [];
  const demoMailSpecs: Array<{
    tplIdx: number;
    hoursAgo: number;
    status: MailStatus;
    tracking?: string;
    scanSummary?: string;
    forwardAddress?: string;
    forwardFeeIdr?: number;
  }> = [
    {
      tplIdx: 0,
      hoursAgo: 2,
      status: 'arrived',
      tracking: 'POS-JKT-998120',
    },
    {
      tplIdx: 1,
      hoursAgo: 6,
      status: 'arrived',
      tracking: 'BCA-CORP-44102',
    },
    {
      tplIdx: 4,
      hoursAgo: 20,
      status: 'scan_requested',
      tracking: 'JNE-0192837465',
    },
    {
      tplIdx: 3,
      hoursAgo: 44,
      status: 'scanned',
      scanSummary:
        'Akta Perubahan No. 48 (12 pages) — Verified and scanned in 300 DPI PDF by Kebon Sirih Concierge.',
    },
    {
      tplIdx: 5,
      hoursAgo: 76,
      status: 'forwarded',
      tracking: 'DHL-SG-7782910',
      forwardAddress: 'Jl. Kemang Raya No. 42, Jakarta Selatan',
      forwardFeeIdr: 35_000,
    },
    {
      tplIdx: 6,
      hoursAgo: 120,
      status: 'scanned',
      scanSummary:
        'OSS RBA Verification Letter confirming Menara/Meridian Central Jakarta domicile.',
    },
    {
      tplIdx: 8,
      hoursAgo: 180,
      status: 'pickup_ready',
    },
    {
      tplIdx: 2,
      hoursAgo: 260,
      status: 'collected',
    },
    {
      tplIdx: 9,
      hoursAgo: 320,
      status: 'collected',
    },
    {
      tplIdx: 7,
      hoursAgo: 410,
      status: 'archived',
      tracking: 'SC-88291031',
    },
  ];

  demoMailSpecs.forEach((spec, idx) => {
    const tpl = MAIL_TEMPLATES[spec.tplIdx];
    const receivedAt = new Date(referenceNow.getTime() - spec.hoursAgo * 3600_000).toISOString();
    mail.push({
      id: `mail-demo-${idx + 1}`,
      companyId: demoCompany.id,
      locationId: demoCompany.addressLocationId,
      category: tpl.category,
      sender: tpl.sender,
      subject: tpl.subject,
      trackingNumber: spec.tracking,
      weightGrams: tpl.category === 'package' ? 420 : 45,
      receivedAt,
      status: spec.status,
      envelopeVariant: tpl.variant,
      scanSummary: spec.scanSummary,
      forwardAddress: spec.forwardAddress,
      forwardFeeIdr: spec.forwardFeeIdr,
      loggedByAdminId: adminUser.id,
      updatedAt: receivedAt,
    });
  });

  const allMailStatuses: MailStatus[] = [
    'arrived',
    'arrived',
    'scan_requested',
    'scanned',
    'scanned',
    'forwarded',
    'pickup_ready',
    'collected',
    'collected',
  ];

  for (let i = 0; i < 110; i += 1) {
    const company = companies[1 + (i % (companies.length - 1))];
    const tpl = MAIL_TEMPLATES[Math.floor(rng() * MAIL_TEMPLATES.length)];
    const hoursAgo = 3 + Math.floor(rng() * 720);
    const receivedAt = new Date(referenceNow.getTime() - hoursAgo * 3600_000).toISOString();
    const status = allMailStatuses[Math.floor(rng() * allMailStatuses.length)];
    mail.push({
      id: `mail-seed-${String(i + 1).padStart(4, '0')}`,
      companyId: company.id,
      locationId: company.addressLocationId,
      category: tpl.category,
      sender: tpl.sender,
      subject: tpl.subject,
      trackingNumber:
        tpl.category === 'package' || tpl.category === 'courier'
          ? `JKT-${100000 + i * 79}`
          : undefined,
      weightGrams: tpl.category === 'package' ? 300 + (i % 5) * 180 : 35,
      receivedAt,
      status,
      envelopeVariant: tpl.variant,
      scanSummary:
        status === 'scanned'
          ? 'High-resolution PDF scan prepared by MeetingLab Jakarta Concierge.'
          : undefined,
      loggedByAdminId: adminUser.id,
      updatedAt: receivedAt,
    });
  }

  // Generate ~82 invoices: mostly paid, a few pending (including 1 pending for demo tenant), 2 overdue
  const invoices: Invoice[] = [];
  let invSeq = 1;

  // Demo tenant invoices (3 paid subscription/booking + 1 pending so alert & "Pay now" work immediately)
  const demoInvoices: Array<{
    id: string;
    daysAgo: number;
    type: Invoice['type'];
    description: string;
    subtotalIdr: number;
    status: Invoice['status'];
    channel: string | null;
  }> = [
    {
      id: 'inv-demo-pending',
      daysAgo: 1,
      type: 'overage',
      description: 'Boardroom Sinyal 18 (2h Member Rate) + GoSend Mail Forwarding',
      subtotalIdr: 475_000,
      status: 'pending',
      channel: null,
    },
    {
      id: 'inv-demo-paid-1',
      daysAgo: 14,
      type: 'subscription',
      description: 'Business Virtual Office Plan — Monthly Cycle',
      subtotalIdr: 650_000,
      status: 'paid',
      channel: 'BCA Virtual Account',
    },
    {
      id: 'inv-demo-paid-2',
      daysAgo: 44,
      type: 'renewal',
      description: 'Business Virtual Office Plan — Monthly Renewal',
      subtotalIdr: 650_000,
      status: 'paid',
      channel: 'QRIS (Xendit)',
    },
    {
      id: 'inv-demo-paid-3',
      daysAgo: 74,
      type: 'renewal',
      description: 'Business Virtual Office Plan — Monthly Renewal',
      subtotalIdr: 650_000,
      status: 'paid',
      channel: 'BCA Virtual Account',
    },
  ];

  for (const di of demoInvoices) {
    const seq = invSeq++;
    const createdAt = new Date(referenceNow.getTime() - di.daysAgo * 86400_000).toISOString();
    const dueDate = addDaysToDateWib(todayWib, di.status === 'pending' ? 5 : -di.daysAgo);
    const taxIdr = Math.round(di.subtotalIdr * PPN_RATE);
    invoices.push({
      id: di.id,
      invoiceNumber: buildInvoiceNumber(seq),
      companyId: demoCompany.id,
      userId: demoUser.id,
      billedToName: demoCompany.name,
      billedToEmail: demoUser.email,
      type: di.type,
      referenceId: `sub-${demoCompany.id}`,
      lineItems: [
        {
          description: di.description,
          quantity: 1,
          unitPriceIdr: di.subtotalIdr,
          amountIdr: di.subtotalIdr,
        },
      ],
      subtotalIdr: di.subtotalIdr,
      taxIdr,
      totalIdr: di.subtotalIdr + taxIdr,
      status: di.status,
      dueDate,
      paidAt: di.status === 'paid' ? createdAt : null,
      paymentChannel: di.channel,
      externalPaymentId: di.status === 'paid' ? `xnd_demo_${seq}` : null,
      createdAt,
    });
  }

  // Remaining ~78 invoices across other 24 companies (2 overdue, 4 pending, rest paid)
  const channels = [
    'QRIS (Xendit)',
    'BCA Virtual Account',
    'Mandiri Virtual Account',
    'BNI Virtual Account',
    'OVO e-Wallet',
    'Visa Corporate',
  ];

  for (let i = 0; i < 78; i += 1) {
    const company = companies[1 + (i % (companies.length - 1))];
    const owner = users.find((u) => u.companyId === company.id && u.role === 'tenant_owner')!;
    const plan = plans.find((p) => p.id === company.planId) ?? plans[1];
    const seq = invSeq++;
    const daysAgo = 2 + Math.floor(rng() * 88);
    const createdAt = new Date(referenceNow.getTime() - daysAgo * 86400_000).toISOString();

    const isBookingInv = i % 3 === 0;
    const subtotalIdr = isBookingInv
      ? [220_000, 360_000, 440_000, 760_000][i % 4]
      : plan.monthlyPriceIdr;
    const taxIdr = Math.round(subtotalIdr * PPN_RATE);

    let status: Invoice['status'] = 'paid';
    if (i === 1 || i === 2) status = 'overdue';
    else if (i >= 3 && i <= 6) status = 'pending';

    invoices.push({
      id: `inv-seed-${String(seq).padStart(4, '0')}`,
      invoiceNumber: buildInvoiceNumber(seq),
      companyId: company.id,
      userId: owner.id,
      billedToName: company.name,
      billedToEmail: owner.email,
      type: isBookingInv ? 'booking' : 'renewal',
      referenceId: isBookingInv ? `bk-ref-${seq}` : `sub-${company.id}`,
      lineItems: [
        {
          description: isBookingInv
            ? 'Meeting Room Booking (Member Rate)'
            : `${plan.name} — Virtual Office Billing Cycle`,
          quantity: 1,
          unitPriceIdr: subtotalIdr,
          amountIdr: subtotalIdr,
        },
      ],
      subtotalIdr,
      taxIdr,
      totalIdr: subtotalIdr + taxIdr,
      status,
      dueDate: addDaysToDateWib(todayWib, status === 'overdue' ? -6 : status === 'pending' ? 4 : -daysAgo),
      paidAt: status === 'paid' ? createdAt : null,
      paymentChannel: status === 'paid' ? channels[i % channels.length] : null,
      externalPaymentId: status === 'paid' ? `xnd_seed_${seq}` : null,
      createdAt,
    });
  }

  // 15 Contact/Tour leads
  const leads: Lead[] = LEAD_TEMPLATES.map((tpl, idx) => ({
    id: `lead-seed-${String(idx + 1).padStart(3, '0')}`,
    name: tpl.name,
    email: tpl.email,
    phone: tpl.phone,
    companyName: tpl.companyName,
    preferredLocationId: tpl.locationId,
    interest: tpl.interest,
    preferredTourDate:
      tpl.interest === 'tour' ? addDaysToDateWib(todayWib, 2 + (idx % 5)) : undefined,
    message: tpl.message,
    status: tpl.status,
    createdAt: new Date(referenceNow.getTime() - (idx * 18 + 3) * 3600_000).toISOString(),
  }));

  // Notifications for demo tenant & admin
  const notifications: NotificationItem[] = [
    {
      id: 'notif-demo-1',
      userId: demoUser.id,
      type: 'mail',
      title: 'New tax letter arrived at Kebon Sirih',
      body: 'KPP Pratama Jakarta Menteng Satu (DJP) — Surat Himbauan Pelaporan SPT Tahunan Badan.',
      href: '/portal/mail',
      read: false,
      createdAt: new Date(referenceNow.getTime() - 2 * 3600_000).toISOString(),
    },
    {
      id: 'notif-demo-2',
      userId: demoUser.id,
      type: 'billing',
      title: 'Invoice ML-INV-2026-000001 awaiting payment',
      body: 'Rp 527.250 (incl. PPN 11%) due in 5 days. Pay instantly via QRIS or Virtual Account.',
      href: '/portal/billing',
      read: false,
      createdAt: new Date(referenceNow.getTime() - 18 * 3600_000).toISOString(),
    },
    {
      id: 'notif-demo-3',
      userId: demoUser.id,
      type: 'booking',
      title: 'Boardroom B confirmed for Series A Dry Run',
      body: 'Kebon Sirih Floor 9 · 1.0 h deducted from your Business monthly quota.',
      href: '/portal/bookings',
      read: true,
      createdAt: new Date(referenceNow.getTime() - 36 * 3600_000).toISOString(),
    },
    {
      id: 'notif-admin-1',
      userId: adminUser.id,
      type: 'system',
      title: '14 meetings scheduled across Central Jakarta today',
      body: 'Peak utilization 10:00–16:00 WIB at Kebon Sirih and Thamrin.',
      href: '/admin',
      read: false,
      createdAt: new Date(referenceNow.getTime() - 1 * 3600_000).toISOString(),
    },
  ];

  // Demo Outbox emails (shown in floating Demo Inbox)
  const outbox: DemoEmail[] = [
    {
      id: 'email-seed-1',
      to: demoUser.email,
      subject: '[MeetingLab Mail] Official letter arrived from KPP Pratama Menteng Satu',
      template: 'mail_arrived',
      previewText: 'Received at Gedung Meridian Axis, Kebon Sirih. Request a 300 DPI scan in one click.',
      bodyLines: [
        'Hi Dimas,',
        'A new official tax letter for PT Nusantara Kreatif Digital was logged at MeetingLab Kebon Sirih.',
        'Sender: KPP Pratama Jakarta Menteng Satu (DJP)',
        'Item: Surat Himbauan Pelaporan SPT Tahunan Badan',
        'Open your Tenant Portal to request a digital scan, GoSend forwarding, or desk pickup.',
      ],
      ctaLabel: 'Open Mailroom',
      ctaHref: '/portal/mail',
      metadata: { location: 'Kebon Sirih', category: 'Government / Tax' },
      createdAt: new Date(referenceNow.getTime() - 2 * 3600_000).toISOString(),
    },
    {
      id: 'email-seed-2',
      to: demoUser.email,
      subject: '[MeetingLab Billing] Invoice ML-INV-2026-000001 ready (Rp 527.250)',
      template: 'invoice',
      previewText: 'Boardroom Sinyal 18 overage + GoSend forwarding fee, inclusive of PPN 11%.',
      bodyLines: [
        'Hi Dimas,',
        'Invoice ML-INV-2026-000001 has been issued for PT Nusantara Kreatif Digital.',
        'Total due: Rp 527.250 (Subtotal Rp 475.000 + PPN 11% Rp 52.250).',
        'Pay online via Xendit QRIS, BCA/Mandiri/BNI/BRI Virtual Account, or e-wallet.',
      ],
      ctaLabel: 'Review & Pay Invoice',
      ctaHref: '/portal/billing',
      metadata: { invoice: 'ML-INV-2026-000001' },
      createdAt: new Date(referenceNow.getTime() - 24 * 3600_000).toISOString(),
    },
    {
      id: 'email-seed-3',
      to: demoUser.email,
      subject: '[MeetingLab Booking] Confirmed — Boardroom B · Meridian (MTG-KBS-03)',
      template: 'booking_confirmation',
      previewText: 'Series A Investor Deck Dry Run · 1.0 h covered by Business Plan quota.',
      bodyLines: [
        'Hi Dimas,',
        'Your room reservation at MeetingLab Kebon Sirih is confirmed.',
        'Room: Boardroom B · Meridian (MTG-KBS-03), Capacity 8 pax',
        'Quota Applied: 1.0 h from your Business monthly allowance (3.5 h remaining).',
      ],
      ctaLabel: 'View Bookings',
      ctaHref: '/portal/bookings',
      metadata: { room: 'MTG-KBS-03' },
      createdAt: new Date(referenceNow.getTime() - 36 * 3600_000).toISOString(),
    },
  ];

  return {
    plans,
    locations,
    rooms,
    companies,
    users,
    subscriptions,
    bookings,
    mail,
    invoices,
    leads,
    notifications,
    outbox,
  };
}

