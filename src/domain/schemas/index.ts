import { z } from 'zod';

export const userRoleSchema = z.enum(['tenant_owner', 'tenant_member', 'admin']);
export type UserRole = z.infer<typeof userRoleSchema>;

export const notificationPrefsSchema = z.object({
  emailOnMailArrival: z.boolean().default(true),
  emailOnBookingConfirm: z.boolean().default(true),
  emailOnInvoice: z.boolean().default(true),
  whatsappAlerts: z.boolean().default(false),
});

export const userSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  passwordHash: z.string().min(1),
  name: z.string().min(1),
  phone: z.string().default(''),
  role: userRoleSchema,
  companyId: z.string().nullable().default(null),
  permissions: z.object({
    canBookRooms: z.boolean().default(true),
    canManageBilling: z.boolean().default(false),
  }),
  notificationPrefs: notificationPrefsSchema,
  createdAt: z.string(),
});
export type User = z.infer<typeof userSchema>;

export const sessionSchema = z.object({
  token: z.string().min(1),
  userId: z.string().min(1),
  role: userRoleSchema,
  companyId: z.string().nullable(),
  createdAt: z.string(),
  expiresAt: z.string(),
});
export type SessionRecord = z.infer<typeof sessionSchema>;

export const companyStatusSchema = z.enum(['active', 'past_due', 'guest', 'cancelled']);
export type CompanyStatus = z.infer<typeof companyStatusSchema>;

export const companySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  npwp: z.string().optional().default(''),
  industry: z.string().default('Technology & Digital'),
  addressLocationId: z.string().default('loc-kebon-sirih'),
  planId: z.enum(['starter', 'business', 'enterprise']).nullable().default(null),
  subscriptionId: z.string().nullable().default(null),
  status: companyStatusSchema.default('guest'),
  domicileNumber: z.string().default(''),
  createdAt: z.string(),
});
export type Company = z.infer<typeof companySchema>;

export const planIdSchema = z.enum(['starter', 'business', 'enterprise']);
export type PlanId = z.infer<typeof planIdSchema>;

export const billingCycleSchema = z.enum(['monthly', 'yearly']);
export type BillingCycle = z.infer<typeof billingCycleSchema>;

export const planSchema = z.object({
  id: planIdSchema,
  name: z.string(),
  tagline: z.string(),
  badge: z.string().optional(),
  monthlyPriceIdr: z.number().int().nonnegative(),
  yearlyPriceIdr: z.number().int().nonnegative(),
  includedMeetingHours: z.number().nonnegative(),
  includedScans: z.number().int().nullable(), // null = unlimited
  memberRoomDiscount: z.number().min(0).max(1),
  seatsIncluded: z.number().int().positive(),
  domicileSupport: z.boolean(),
  packageHandling: z.boolean(),
  callAnswering: z.boolean(),
  pkpReadyDocs: z.boolean(),
  features: z.array(z.string()),
});
export type Plan = z.infer<typeof planSchema>;

export const subscriptionStatusSchema = z.enum([
  'active',
  'past_due',
  'retrying',
  'cancelled',
]);
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>;

export const subscriptionSchema = z.object({
  id: z.string().min(1),
  companyId: z.string().min(1),
  planId: planIdSchema,
  cycle: billingCycleSchema,
  status: subscriptionStatusSchema,
  currentPeriodStart: z.string(),
  currentPeriodEnd: z.string(),
  nextBillingDate: z.string(),
  paymentMethodSummary: z.string().default('QRIS / Virtual Account (Xendit)'),
  externalPlanId: z.string().optional(),
  retryCount: z.number().int().nonnegative().default(0),
  cancelAtPeriodEnd: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Subscription = z.infer<typeof subscriptionSchema>;

export const locationSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  buildingName: z.string().min(1),
  streetAddress: z.string().min(1),
  district: z.string().min(1),
  city: z.string().default('Jakarta Pusat'),
  postalCode: z.string(),
  floorLabel: z.string(),
  hours: z.string(),
  phone: z.string(),
  transit: z.array(
    z.object({
      mode: z.enum(['MRT', 'KRL', 'TransJakarta']),
      station: z.string(),
      walkMinutes: z.number().int().positive(),
    }),
  ),
  coordinates: z.object({
    mapX: z.number(),
    mapY: z.number(),
  }),
  description: z.string(),
});
export type Location = z.infer<typeof locationSchema>;

export const roomTypeSchema = z.enum([
  'focus_pod',
  'huddle',
  'boardroom',
  'pitch_theater',
  'event_lab',
]);
export type RoomType = z.infer<typeof roomTypeSchema>;

export const roomSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  code: z.string().min(1),
  locationId: z.string().min(1),
  name: z.string().min(1),
  type: roomTypeSchema,
  capacity: z.number().int().positive(),
  hourlyRateIdr: z.number().int().positive(),
  memberHourlyRateIdr: z.number().int().positive(),
  amenities: z.array(z.string()),
  description: z.string(),
  floorPosition: z.object({
    zone: z.string(),
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  }),
  imageVariant: z.enum(['focus', 'huddle', 'boardroom', 'theater', 'event']),
  imageUrl: z.string().max(320_000).optional(),
  rating: z.number().min(1).max(5).default(4.8),
  reviewCount: z.number().int().min(0).default(24),
  featuredBadge: z.string().max(40).optional(),
  active: z.boolean().default(true),
});
export type Room = z.infer<typeof roomSchema>;

export const roomImageUrlSchema = z
  .string()
  .max(320_000, 'Compressed image exceeds 240 KB limit for Redis storage.')
  .refine(
    (val) => {
      if (!val) return true;
      return (
        val.startsWith('/images/') ||
        val.startsWith('https://') ||
        val.startsWith('http://') ||
        /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/.test(val)
      );
    },
    'Image must be a valid https:// URL, local preset, or uploaded JPG/PNG/WebP photo.',
  );

export const adminRoomSaveInputSchema = z.object({
  roomId: z.string().min(1).optional(),
  locationId: z.string().min(1, 'Select a Central Jakarta hub'),
  code: z.string().trim().min(3, 'Room code is required').max(24),
  name: z.string().trim().min(2, 'Room name is required').max(80),
  type: roomTypeSchema,
  capacity: z.number().int().min(1, 'Minimum 1 person').max(200),
  hourlyRateIdr: z.number().int().min(50_000, 'Minimum rate is Rp 50.000/h').max(25_000_000),
  description: z.string().trim().min(10, 'Add a short room description').max(400),
  amenities: z.array(z.string().trim().min(1).max(60)).min(1, 'Add at least 1 amenity').max(14),
  rating: z.number().min(1).max(5),
  reviewCount: z.number().int().min(0).max(9999),
  featuredBadge: z.string().trim().max(40).optional().or(z.literal('')),
  imageVariant: z.enum(['focus', 'huddle', 'boardroom', 'theater', 'event']),
  imageUrl: roomImageUrlSchema.optional().or(z.literal('')),
  active: z.boolean(),
});
export type AdminRoomSaveInput = z.infer<typeof adminRoomSaveInputSchema>;

export const bookingStatusSchema = z.enum([
  'pending_payment',
  'confirmed',
  'checked_in',
  'completed',
  'cancelled',
  'expired',
]);
export type BookingStatus = z.infer<typeof bookingStatusSchema>;

export const bookingAddOnSchema = z.object({
  addOnId: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  unitPriceIdr: z.number().int().nonnegative(),
  totalIdr: z.number().int().nonnegative(),
});

export const bookingSchema = z.object({
  id: z.string().min(1),
  bookingCode: z.string().min(1),
  roomId: z.string().min(1),
  locationId: z.string().min(1),
  companyId: z.string().nullable(),
  userId: z.string().min(1),
  bookerName: z.string().min(1),
  bookerEmail: z.string().email(),
  dateWib: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startMinute: z.number().int(),
  endMinute: z.number().int(),
  durationMinutes: z.number().int().positive(),
  title: z.string().min(1),
  attendees: z.number().int().positive(),
  guestEmails: z.array(z.string().email()).default([]),
  addOns: z.array(bookingAddOnSchema).default([]),
  quotaHoursApplied: z.number().nonnegative().default(0),
  subtotalIdr: z.number().int().nonnegative(),
  memberDiscountIdr: z.number().int().nonnegative().default(0),
  quotaDiscountIdr: z.number().int().nonnegative().default(0),
  taxIdr: z.number().int().nonnegative(),
  totalIdr: z.number().int().nonnegative(),
  status: bookingStatusSchema,
  invoiceId: z.string().nullable().default(null),
  holdId: z.string().nullable().default(null),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Booking = z.infer<typeof bookingSchema>;

export const slotHoldSchema = z.object({
  holdId: z.string().min(1),
  roomId: z.string().min(1),
  dateWib: z.string(),
  slots: z.array(z.string()),
  userId: z.string(),
  bookingId: z.string().optional(),
  expiresAt: z.string(),
});
export type SlotHold = z.infer<typeof slotHoldSchema>;

export const mailCategorySchema = z.enum([
  'letter',
  'package',
  'government_tax',
  'bank',
  'courier',
]);
export type MailCategory = z.infer<typeof mailCategorySchema>;

export const mailStatusSchema = z.enum([
  'arrived',
  'scan_requested',
  'scanned',
  'forward_requested',
  'forwarded',
  'pickup_ready',
  'collected',
  'archived',
]);
export type MailStatus = z.infer<typeof mailStatusSchema>;

export const mailItemSchema = z.object({
  id: z.string().min(1),
  companyId: z.string().min(1),
  locationId: z.string().min(1),
  category: mailCategorySchema,
  sender: z.string().min(1),
  subject: z.string().min(1),
  trackingNumber: z.string().optional(),
  weightGrams: z.number().int().positive().optional(),
  receivedAt: z.string(),
  status: mailStatusSchema,
  envelopeVariant: z.enum(['official', 'kraft', 'box', 'bank', 'courier']).default('official'),
  photoUrl: roomImageUrlSchema.optional(),
  notes: z.string().optional(),
  scanSummary: z.string().optional(),
  forwardAddress: z.string().optional(),
  forwardFeeIdr: z.number().int().nonnegative().optional(),
  loggedByAdminId: z.string().optional(),
  updatedAt: z.string(),
});
export type MailItem = z.infer<typeof mailItemSchema>;

export const invoiceStatusSchema = z.enum(['pending', 'paid', 'overdue', 'failed', 'expired']);
export type InvoiceStatus = z.infer<typeof invoiceStatusSchema>;

export const invoiceTypeSchema = z.enum([
  'booking',
  'subscription',
  'renewal',
  'overage',
  'mail_forwarding',
  'plan_upgrade',
]);
export type InvoiceType = z.infer<typeof invoiceTypeSchema>;

export const invoiceLineItemSchema = z.object({
  description: z.string(),
  quantity: z.number(),
  unitPriceIdr: z.number().int(),
  amountIdr: z.number().int(),
});

export const invoiceSchema = z.object({
  id: z.string().min(1),
  invoiceNumber: z.string().min(1),
  companyId: z.string().nullable(),
  userId: z.string().min(1),
  billedToName: z.string(),
  billedToEmail: z.string().email(),
  type: invoiceTypeSchema,
  referenceId: z.string(),
  lineItems: z.array(invoiceLineItemSchema),
  subtotalIdr: z.number().int().nonnegative(),
  taxIdr: z.number().int().nonnegative(),
  totalIdr: z.number().int().nonnegative(),
  status: invoiceStatusSchema,
  dueDate: z.string(),
  paidAt: z.string().nullable().default(null),
  paymentChannel: z.string().nullable().default(null),
  externalPaymentId: z.string().nullable().default(null),
  createdAt: z.string(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

export const notificationSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  type: z.enum(['mail', 'booking', 'billing', 'system', 'team']),
  title: z.string(),
  body: z.string(),
  href: z.string(),
  read: z.boolean().default(false),
  createdAt: z.string(),
});
export type NotificationItem = z.infer<typeof notificationSchema>;

export const leadStatusSchema = z.enum(['new', 'contacted', 'toured', 'converted']);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

export const leadSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().min(5),
  companyName: z.string().min(1),
  preferredLocationId: z.string().optional(),
  interest: z.enum(['virtual_office', 'meeting_rooms', 'enterprise_lab', 'tour']),
  preferredTourDate: z.string().optional(),
  message: z.string().default(''),
  status: leadStatusSchema.default('new'),
  createdAt: z.string(),
});
export type Lead = z.infer<typeof leadSchema>;

export const demoEmailTemplateSchema = z.enum([
  'booking_confirmation',
  'invoice',
  'payment_receipt',
  'mail_arrived',
  'password_reset',
  'team_invite',
  'subscription_activated',
  'payment_retry',
]);
export type DemoEmailTemplate = z.infer<typeof demoEmailTemplateSchema>;

export const demoEmailSchema = z.object({
  id: z.string().min(1),
  to: z.string().email(),
  subject: z.string(),
  template: demoEmailTemplateSchema,
  previewText: z.string(),
  bodyLines: z.array(z.string()),
  ctaLabel: z.string().optional(),
  ctaHref: z.string().optional(),
  metadata: z.record(z.string(), z.string()).default({}),
  createdAt: z.string(),
});
export type DemoEmail = z.infer<typeof demoEmailSchema>;

export const mockPaymentSessionSchema = z.object({
  paymentId: z.string().min(1),
  externalId: z.string().min(1),
  invoiceId: z.string().min(1),
  invoiceNumber: z.string().min(1),
  kind: z.enum(['booking', 'subscription', 'invoice']),
  referenceId: z.string(),
  planId: planIdSchema.optional(),
  billingCycle: billingCycleSchema.optional(),
  amountIdr: z.number().int().nonnegative(),
  payerEmail: z.string().email(),
  payerName: z.string(),
  description: z.string(),
  successRedirectUrl: z.string(),
  failureRedirectUrl: z.string(),
  status: z.enum(['pending', 'paid', 'failed', 'expired']).default('pending'),
  expiresAt: z.string(),
  createdAt: z.string(),
});
export type MockPaymentSession = z.infer<typeof mockPaymentSessionSchema>;

// Input validation schemas shared between client forms and Server Actions
export const loginInputSchema = z.object({
  email: z.string().email('Enter a valid work email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerInputSchema = z.object({
  name: z.string().min(2, 'Enter your full name.'),
  email: z.string().email('Enter a valid work email address.'),
  phone: z.string().min(8, 'Enter a valid phone number.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  companyName: z.string().min(2, 'Enter your company or entity name.'),
  npwp: z.string().optional().default(''),
  industry: z.string().min(2, 'Select an industry.'),
  addressLocationId: z.string().default('loc-kebon-sirih'),
  selectedPlanId: z.enum(['guest', 'starter', 'business', 'enterprise']).default('business'),
  billingCycle: billingCycleSchema.default('monthly'),
});

export const contactLeadInputSchema = z.object({
  name: z.string().min(2, 'Please enter your name.'),
  email: z.string().email('Enter a valid email address.'),
  phone: z.string().min(8, 'Enter a reachable phone or WhatsApp number.'),
  companyName: z.string().min(2, 'Enter your company name.'),
  preferredLocationId: z.string().optional(),
  interest: z.enum(['virtual_office', 'meeting_rooms', 'enterprise_lab', 'tour']),
  preferredTourDate: z.string().optional(),
  message: z.string().max(1000).optional().default(''),
});

export const logMailInputSchema = z.object({
  companyId: z.string().min(1, 'Select a tenant company.'),
  locationId: z.string().min(1, 'Select a location.'),
  category: mailCategorySchema,
  sender: z.string().min(2, 'Enter the sender name or institution.'),
  subject: z.string().min(2, 'Enter a brief item description.'),
  trackingNumber: z.string().optional().default(''),
  notes: z.string().optional().default(''),
  envelopeVariant: z.enum(['official', 'kraft', 'box', 'bank', 'courier']).default('official'),
  photoUrl: roomImageUrlSchema.optional().or(z.literal('')),
});

