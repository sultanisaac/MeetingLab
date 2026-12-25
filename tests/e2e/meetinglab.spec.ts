import { expect, test } from '@playwright/test';

function getFutureWibDate(daysAhead: number): string {
  const now = new Date();
  const future = new Date(now.getTime() + daysAhead * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(future);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

test.describe('MeetingLab Core End-to-End Flows', () => {
  test('1. Pricing Yearly toggle + Register -> choose Business plan -> mock Xendit pay -> Portal', async ({
    page,
  }) => {
    // Verify Pricing Monthly <-> Yearly toggle updates cycle and checkout amount
    await page.goto('/pricing');
    await page.getByTestId('billing-toggle-yearly').click();
    await expect(page.getByText('Rp 6.500.000')).toBeVisible();
    await expect(page.getByTestId('select-plan-business')).toHaveAttribute(
      'href',
      '/checkout/plan/business?cycle=yearly',
    );

    // Register a brand-new tenant choosing Business plan
    const uniqueEmail = `founder.${Date.now()}@sinyalkarya.demo`;
    await page.goto('/register');

    await page.getByLabel('Full name').fill('Sinta Wulandari');
    await page.getByLabel('Work email').fill(uniqueEmail);
    await page.getByLabel('Phone / WhatsApp').fill('+62 812 9988 7766');
    await page.getByLabel('Password (min 8 chars)').fill('SecurePass123!');
    await page.getByTestId('register-next-step2').click();

    await page.getByLabel('Company / PT / CV Name').fill('PT Sinyal Karya E2E');
    await page.getByLabel('Company NPWP (optional)').fill('09.888.777.1-021.000');
    await page.getByTestId('register-next-step3').click();

    await page.getByTestId('register-plan-business').click();
    await page.getByTestId('register-submit').click();

    // Lands on Business plan checkout
    await expect(page).toHaveURL(/\/checkout\/plan\/business\?cycle=monthly/);
    await page.getByTestId('plan-checkout-pay-btn').click();

    // Mock Xendit Test Simulator -> Simulate success
    await expect(page).toHaveURL(/\/pay\/mock\//);
    await expect(page.getByTestId('mock-pay-amount')).toHaveText('Rp 721.500');
    await page.getByTestId('mock-pay-success').click();

    // Lands in Tenant Portal with onboarding banner and active Business plan
    await expect(page).toHaveURL(/\/portal\?onboarding=1/);
    await expect(page.getByTestId('portal-onboarding-banner')).toBeVisible();
    await expect(page.getByTestId('portal-plan-name')).toHaveText('Business');
  });

  test('2. Book a room -> 10m hold prevents double-booking in 2nd browser -> mock pay -> visible in Portal', async ({
    browser,
  }) => {
    const tenantContext = await browser.newContext();
    const otherUserContext = await browser.newContext();

    try {
      const pageA = await tenantContext.newPage();
      const pageB = await otherUserContext.newPage();

      // Log in as Demo Tenant
      await pageA.goto('/login');
      await pageA.getByTestId('demo-login-tenant').click();
      await expect(pageA).toHaveURL(/\/portal/);

      // Open /book for Kebon Sirih Focus Pod Alpha 28 days ahead (within 12-month window & guaranteed open)
      const targetDate = getFutureWibDate(28);
      const targetDate2 = getFutureWibDate(29);
      await pageA.goto(`/book?room=room-kbs-01&date=${targetDate}`);

      // Verify full interactive month calendar synced to the target date's month
      await expect(pageA.getByTestId('booking-calendar')).toBeVisible();
      await expect(pageA.getByTestId(`date-cell-${targetDate}`)).toHaveAttribute(
        'data-selected',
        'true',
      );

      // Select nearest hours (14:00-15:00 & 15:00-16:00) PLUS a separate hour (17:00-18:00) on Day 1
      await expect(pageA.getByTestId('slot-14:00')).toContainText('14:00-15:00');
      await pageA.getByTestId('slot-14:00').click();
      await pageA.getByTestId('slot-15:00').click();
      await pageA.getByTestId('slot-17:00').click();
      await expect(pageA.getByTestId('slot-14:00')).toHaveAttribute('data-slot-status', 'selected');
      await expect(pageA.getByTestId('slot-15:00')).toHaveAttribute('data-slot-status', 'selected');
      await expect(pageA.getByTestId('slot-17:00')).toHaveAttribute('data-slot-status', 'selected');

      // Switch to Day 2 on the calendar -> Day 1 MUST persist in Booking Summary & stay marked on calendar!
      const [y2, m2, d2] = targetDate2.split('-');
      await pageA.getByTestId('calendar-input-day').fill(d2);
      await pageA.getByTestId('calendar-input-month').fill(m2);
      await pageA.getByTestId('calendar-input-year').fill(y2);
      await pageA.getByTestId('calendar-jump-submit').click();
      await expect(pageA.getByTestId(`date-cell-${targetDate2}`)).toHaveAttribute(
        'data-selected',
        'true',
      );
      await expect(pageA.getByTestId('slot-10:00')).toHaveAttribute('data-slot-status', 'available');
      await pageA.getByTestId('slot-10:00').click();

      // Verify Booking Summary holds BOTH dates (2 dates, 4 h total), then remove just Day 1's 17:00-18:00 block
      const summary = pageA.getByTestId('booking-summary');
      await expect(summary).toContainText('2 dates selected');
      await expect(summary).toContainText('Total: 4 h');
      await pageA.getByTestId(`summary-remove-${targetDate}-1020`).click();
      await expect(summary).toContainText('Total: 3 h');
      await pageA.getByTestId('booking-next-step2').click();

      // Verify remaining monthly quota is surfaced, toggle quota off so Xendit mock checkout runs
      await expect(pageA.getByText(/left this month/i)).toBeVisible();
      await pageA.getByLabel('Meeting title').fill('E2E Boardroom Pitch Review');
      await pageA.getByTestId('toggle-apply-quota').click();

      // Lock slots (acquires SET NX 10-minute holds across BOTH Day 1 and Day 2!)
      await pageA.getByTestId('booking-lock-step3').click();
      await expect(pageA.getByTestId('hold-countdown-banner')).toBeVisible();

      // Second independent browser checks Day 1 -> 14:00 & 15:00 HELD, while 16:00 & removed 17:00 stay OPEN!
      await pageB.goto(`/book?room=room-kbs-01&date=${targetDate}`);
      await expect(pageB.getByTestId('slot-14:00')).toHaveAttribute('data-slot-status', 'held');
      await expect(pageB.getByTestId('slot-14:00')).toBeDisabled();
      await expect(pageB.getByTestId('slot-15:00')).toHaveAttribute('data-slot-status', 'held');
      await expect(pageB.getByTestId('slot-16:00')).toHaveAttribute('data-slot-status', 'available');
      await expect(pageB.getByTestId('slot-17:00')).toHaveAttribute('data-slot-status', 'available');

      // Second independent browser checks Day 2 -> 10:00 is HELD!
      await pageB.goto(`/book?room=room-kbs-01&date=${targetDate2}`);
      await expect(pageB.getByTestId('slot-10:00')).toHaveAttribute('data-slot-status', 'held');

      // User A completes payment via Mock Xendit Simulator
      await pageA.getByTestId('booking-submit-pay').click();
      await expect(pageA).toHaveURL(/\/pay\/mock\//);
      await pageA.getByTestId('mock-pay-success').click();

      // Booking confirmation page lists BOTH dates & sessions + .ics link -> verify in Portal Bookings
      await expect(pageA).toHaveURL(/\/book\/success\//);
      await expect(pageA.getByText('Your room is locked in')).toBeVisible();
      await expect(pageA.getByText('14:00–16:00 WIB')).toBeVisible();
      await expect(pageA.getByText('10:00–11:00 WIB')).toBeVisible();
      await expect(pageA.getByRole('link', { name: /Add to calendar/i })).toBeVisible();

      await pageA.goto('/portal/bookings');
      await expect(pageA.getByText('E2E Boardroom Pitch Review (Session 1/2)')).toBeVisible();
      await expect(pageA.getByText('E2E Boardroom Pitch Review (Session 2/2)')).toBeVisible();
    } finally {
      await tenantContext.close();
      await otherUserContext.close();
    }
  });

  test('3. Admin logs incoming mail & simulates billing cycle -> Tenant sees mail, notification & retrying invoice', async ({
    browser,
  }) => {
    const adminContext = await browser.newContext();
    const tenantContext = await browser.newContext();

    try {
      const adminPage = await adminContext.newPage();
      const tenantPage = await tenantContext.newPage();

      // Log in as Admin
      await adminPage.goto('/login');
      await adminPage.getByTestId('demo-login-admin').click();
      await expect(adminPage).toHaveURL(/\/admin/);
      await expect(adminPage.getByText('Live Room Timeline & Check-In')).toBeVisible();

      // Log a unique incoming mail item for PT Nusantara Kreatif Digital
      const uniqueSubject = `E2E DJP Verification ${Date.now()}`;
      await adminPage.getByLabel('Sender').fill('KPP Pratama Jakarta Pusat');
      await adminPage.getByLabel('Item description').fill(uniqueSubject);
      await adminPage.getByTestId('admin-log-mail-submit').click();
      await expect(adminPage.getByText(/Mail logged & tenant notified/i)).toBeVisible();

      // Run "Simulate next billing cycle" in Demo Controls
      await adminPage.goto('/admin/demo');
      await adminPage.getByTestId('demo-sim-billing-cycle').click();
      await expect(adminPage.getByText(/Billing cycle simulated/i).first()).toBeVisible();

      // Now Tenant logs in and verifies instant mail item, Copy Address card, scan workflow, and simulated retry invoice
      await tenantPage.goto('/login');
      await tenantPage.getByTestId('demo-login-tenant').click();
      await expect(tenantPage).toHaveURL(/\/portal/);
      await expect(tenantPage.getByTestId('portal-notif-count')).toBeVisible();
      await expect(tenantPage.getByTestId('portal-address-card')).toBeVisible();

      // Verify Admin Mailroom Queue (/admin/mail) shows the newly logged mail item
      await adminPage.goto('/admin/mail');
      await expect(adminPage.locator('table').getByText(uniqueSubject).first()).toBeVisible();

      // Mail & Packages: item appears immediately & scan works
      await tenantPage.goto('/portal/mail');
      await expect(tenantPage.getByText(uniqueSubject).first()).toBeVisible();
      await tenantPage.getByText(uniqueSubject).first().click();
      await tenantPage.getByTestId('mail-action-scan').click();
      await expect(tenantPage.getByText(/Digital PDF Scan Available/i)).toBeVisible();

      // Billing: simulated failed->retrying renewal appears in Portal -> Billing
      await tenantPage.goto('/portal/billing');
      await expect(tenantPage.getByText(/Recurring payment retry/i)).toBeVisible();

      // Admin Room CMS: dedicated edit page (/admin/rooms/[id]/edit) -> upload PNG to Vercel Blob CDN + edit rating/badge -> verify live on /rooms -> revert (tests Blob del() cleanup)
      await adminPage.goto('/admin/rooms');
      await adminPage.getByTestId('admin-edit-room-room-kbs-03').click();
      await expect(adminPage).toHaveURL(/\/admin\/rooms\/room-kbs-03\/edit$/);
      await adminPage.getByTestId('room-photo-tab-upload').click();
      const tinyPng = Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        'base64',
      );
      await adminPage.locator('#room-photo-upload-input').setInputFiles({
        name: 'boardroom-e2e.png',
        mimeType: 'image/png',
        buffer: tinyPng,
      });
      await expect(
        adminPage.getByText(/Uploaded to Vercel Blob CDN|Stored in Redis/i),
      ).toBeVisible();
      await adminPage.getByLabel('Room name *').fill('Boardroom B · Meridian VIP');
      await adminPage.getByLabel('Rating (1.0–5.0)').fill('5.0');
      await adminPage.getByLabel('Highlight badge (optional)').fill('Pitch Ready');
      await adminPage.getByTestId('room-editor-save').click();
      await expect(adminPage).toHaveURL(/\/admin\/rooms$/);
      await expect(
        adminPage.locator('table').getByText(/Boardroom B · Meridian VIP/i).first(),
      ).toBeVisible();

      await adminPage.goto('/rooms');
      await expect(adminPage.getByText('Boardroom B · Meridian VIP')).toBeVisible();
      await expect(adminPage.getByText('Pitch Ready').first()).toBeVisible();
      await expect(
        adminPage.getByAltText('Boardroom B · Meridian VIP meeting room at MeetingLab Kebon Sirih'),
      ).toHaveAttribute('src', /public\.blob\.vercel-storage\.com|^data:image\//);

      // Revert back to preset on dedicated edit page so cleanupOrphanedVercelBlob() deletes the E2E blob file cleanly
      await adminPage.goto('/admin/rooms/room-kbs-03/edit');
      await adminPage.getByRole('button', { name: /Revert to preset/i }).click();
      await adminPage.getByTestId('room-editor-save').click();
      await expect(adminPage).toHaveURL(/\/admin\/rooms$/);

      // Cleanly reset demo data at end of test suite
      await adminPage.goto('/admin/demo');
      await adminPage.getByTestId('demo-reset-data').click();
      await expect(adminPage.getByText(/Demo data reset/i).first()).toBeVisible({ timeout: 35_000 });
    } finally {
      await adminContext.close();
      await tenantContext.close();
    }
  });

  test('4. Marketing, mobile 375px viewport, reduced motion & zero console/hydration errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const route of ['/', '/virtual-office', '/rooms', '/pricing', '/locations', '/contact', '/book']) {
      const response = await page.goto(route);
      expect(response?.status()).toBeLessThan(400);
      // Verify zero horizontal overflow on 375px mobile
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${route} at 375px`).toBe(false);
    }

    // Verify full Month Calendar works cleanly on 375px mobile (/book is currently loaded)
    await expect(page.getByTestId('booking-calendar')).toBeVisible();
    const tomorrowDate = getFutureWibDate(1);
    await page.getByTestId('calendar-quick-tomorrow').click();
    await expect(page.getByTestId(`date-cell-${tomorrowDate}`)).toHaveAttribute(
      'data-selected',
      'true',
    );

    // Verify typing an exact date 6 months ahead (DD / MM / YYYY) jumps calendar smoothly on mobile
    const sixMonthsDate = getFutureWibDate(180);
    const [sixY, sixM, sixD] = sixMonthsDate.split('-');
    await page.getByTestId('calendar-input-day').fill(sixD);
    await page.getByTestId('calendar-input-month').fill(sixM);
    await page.getByTestId('calendar-input-year').fill(sixY);
    await page.getByTestId('calendar-jump-submit').click();
    await expect(page.getByTestId(`date-cell-${sixMonthsDate}`)).toHaveAttribute(
      'data-selected',
      'true',
    );

    // Verify invalid calendar date (31/02) displays inline error
    await page.getByTestId('calendar-input-day').fill('31');
    await page.getByTestId('calendar-input-month').fill('02');
    await page.getByTestId('calendar-input-year').fill(sixY);
    await page.getByTestId('calendar-jump-submit').click();
    await expect(page.getByTestId('calendar-typed-error')).toBeVisible();

    // Verify picking a slot & clicking Reset all in Booking Summary works cleanly on 375px mobile
    await expect(page.getByTestId('slot-09:00')).toHaveAttribute('data-slot-status', 'available');
    await page.getByTestId('slot-09:00').click();
    await expect(page.getByTestId('summary-reset-all')).toBeVisible();
    await page.getByTestId('summary-reset-all').click();
    await expect(page.getByTestId('summary-reset-all')).toHaveCount(0);

    const calBox = await page.getByTestId('booking-calendar').boundingBox();
    expect(calBox && calBox.width <= 375, 'Calendar exceeded 375px mobile viewport').toBe(true);
    const hasMobileCalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2,
    );
    expect(hasMobileCalOverflow, 'Horizontal overflow on /book mobile calendar').toBe(false);

    // Verify sticky header stays pinned at top when scrolling down on Public page
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 600));
    const publicHeaderTop = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(publicHeaderTop, 'Public sticky header scrolled away').toBeGreaterThanOrEqual(-1);
    expect(publicHeaderTop, 'Public sticky header scrolled away').toBeLessThanOrEqual(2);

    // Verify Demo Inbox floating button opens cleanly on mobile
    await page.getByTestId('demo-inbox-trigger').click();
    await expect(page.getByText('MeetingLab Demo Inbox')).toBeVisible();
    await page.getByRole('button', { name: 'Close Demo Inbox' }).click();

    // Verify 375px mobile zero-overflow across ALL Tenant Portal pages (using 1-click Demo Banner switcher!)
    await page.getByTestId('demo-switch-tenant').click();
    await expect(page).toHaveURL(/\/portal/);
    for (const portalRoute of [
      '/portal',
      '/portal/mail',
      '/portal/bookings',
      '/portal/usage',
      '/portal/billing',
      '/portal/documents',
      '/portal/team',
      '/portal/settings',
    ]) {
      const response = await page.goto(portalRoute);
      expect(response?.status()).toBeLessThan(400);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${portalRoute} at 375px`).toBe(false);
    }

    // Verify sticky header stays pinned at top when scrolling down on Tenant Portal
    await page.goto('/portal');
    await page.evaluate(() => window.scrollTo(0, 600));
    const portalHeaderTop = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(portalHeaderTop, 'Portal sticky header scrolled away').toBeGreaterThanOrEqual(-1);
    expect(portalHeaderTop, 'Portal sticky header scrolled away').toBeLessThanOrEqual(2);

    // Verify 375px mobile zero-overflow across ALL Admin pages (using 1-click Demo Banner switcher!)
    await page.getByTestId('demo-switch-admin').click();
    await expect(page).toHaveURL(/\/admin/);
    for (const adminRoute of [
      '/admin',
      '/admin/mail',
      '/admin/tenants',
      '/admin/rooms',
      '/admin/rooms/room-kbs-03/edit',
      '/admin/leads',
      '/admin/revenue',
      '/admin/demo',
    ]) {
      const response = await page.goto(adminRoute);
      expect(response?.status()).toBeLessThan(400);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2,
      );
      expect(hasOverflow, `Horizontal overflow detected on ${adminRoute} at 375px`).toBe(false);
    }

    // Verify sticky header stays pinned at top when scrolling down on Admin Console
    await page.goto('/admin');
    await page.evaluate(() => window.scrollTo(0, 600));
    const adminHeaderTop = await page.locator('header').first().evaluate((el) => el.getBoundingClientRect().top);
    expect(adminHeaderTop, 'Admin sticky header scrolled away').toBeGreaterThanOrEqual(-1);
    expect(adminHeaderTop, 'Admin sticky header scrolled away').toBeLessThanOrEqual(2);

    // Verify EN <-> ID (Bahasa Indonesia) language switcher across Home & all public subpages
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByTestId('locale-toggle-id').click();
    await expect(
      page.getByRole('heading', { name: /Alamat Jakarta Pusat/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Tiga pilar ruang kerja/i }),
    ).toBeVisible();

    await page.goto('/rooms');
    await expect(
      page.getByRole('heading', { name: /Booking ruang meeting per jam dalam WIB/i }),
    ).toBeVisible();

    await page.goto('/pricing');
    await expect(
      page.getByRole('heading', { name: /Harga transparan untuk ruang kerja terbaik Jakarta/i }),
    ).toBeVisible();

    await page.goto('/virtual-office');
    await expect(
      page.getByRole('heading', { name: /Alamat bisnis bergengsi Jakarta Pusat/i }),
    ).toBeVisible();

    await page.goto('/locations');
    await expect(
      page.getByRole('heading', { name: /Tiga alamat Jakarta Pusat yang terhubung MRT/i }),
    ).toBeVisible();

    await page.goto('/contact');
    await expect(
      page.getByRole('heading', { name: /Jadwalkan tur 20 menit di Jakarta Pusat/i }),
    ).toBeVisible();

    await page.goto('/');
    await page.getByTestId('locale-toggle-en').click();
    await expect(
      page.getByRole('heading', { name: /Your Jakarta address/i }),
    ).toBeVisible();

    // Verify hero media stays in static-image mode under reduced-motion / constrained mode
    const heroMediaReduced = page.getByTestId('hero-media-background');
    await expect(heroMediaReduced).toHaveAttribute('data-media-mode', 'image');
    await expect(heroMediaReduced.locator('video')).toHaveCount(0);

    // Verify adaptive hero media mounts video on desktop with normal motion & good connection
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(heroMediaReduced.locator('video source')).toHaveAttribute(
      'src',
      '/Homepage/Hero-section/Hero-section.mp4',
    );
    const heroVideoHead = await page.request.head('/Homepage/Hero-section/Hero-section.mp4');
    expect(heroVideoHead.status()).toBe(200);

    // Verify vOffice-style Hero Search Bar & live Google Maps embed on desktop
    await expect(page.getByTestId('jakarta-google-map')).toBeVisible();
    const heroSearch = page.getByTestId('hero-workspace-search');
    await expect(heroSearch).toBeVisible();
    await page.getByTestId('hero-tab-virtual_office').click();
    await page.getByTestId('hero-tab-rooms').click();
    await heroSearch.getByLabel('Central Jakarta Hub').selectOption('loc-menteng');
    await page.getByTestId('hero-search-submit').click();
    await expect(page).toHaveURL(/\/rooms\?location=loc-menteng/);

    expect(consoleErrors, `Unexpected console/page errors: ${consoleErrors.join(' | ')}`).toEqual(
      [],
    );
  });
});
