import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SHOT_DIR = path.resolve(process.cwd(), 'tests/e2e/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const LIVE_URL = process.env.E2E_URL || '';
const BASE_ORIGIN = 'https://naoshi-git.github.io';
const BASE_PATH = '/kaeru15-stamp-rally/';
const BASE_URL = LIVE_URL || `${BASE_ORIGIN}${BASE_PATH}`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.webmanifest': 'application/manifest+json'
};

function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function attachLocalDistRoute(context) {
  if (LIVE_URL) return;
  await context.route(`${BASE_ORIGIN}${BASE_PATH}**`, async (route) => {
    const reqUrl = new URL(route.request().url());
    let relPath = reqUrl.pathname.slice(BASE_PATH.length);
    if (!relPath || relPath.endsWith('/')) relPath += 'index.html';
    const fullPath = path.join(DIST_DIR, relPath);
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      const ext = path.extname(fullPath).toLowerCase();
      await route.fulfill({
        status: 200,
        contentType: MIME[ext] || 'application/octet-stream',
        body: fs.readFileSync(fullPath)
      });
    } else {
      await route.fulfill({ status: 404, body: 'Not found' });
    }
  });
  // Block external font & map tile requests during offline CI test so fallback rendering is verified deterministically
  await context.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await context.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await context.route('https://cyberjapandata.gsi.go.jp/**', (r) => r.abort());
  await context.route('https://*.basemaps.cartocdn.com/**', (r) => r.abort());
  await context.route('https://tile.openstreetmap.org/**', (r) => r.abort());
}

async function completeInteractiveStampPress(page, captureShotName) {
  await page.waitForSelector('#stampPressModal.is-open');
  await wait(160);
  if (captureShotName) {
    await page.screenshot({ path: path.join(SHOT_DIR, captureShotName), fullPage: false });
  }
  // Use the interactive hold-to-press button (750ms hold + 700ms commit display)
  const pressBtn = page.locator('#btnStampPressHold');
  const box = await pressBtn.boundingBox();
  if (!box) throw new Error('Stamp press hold button not found');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await wait(900);
  await page.mouse.up();
  await page.waitForSelector('#spotModal.is-open', { timeout: 5000 });
}

async function run() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  const errors = [];
  try {
    // 1. iPhone SE (375x667) layout, opening splash & Furigana CLS check
    {
      const ctx = await browser.newContext({
        viewport: { width: 375, height: 667 },
        deviceScaleFactor: 2,
        serviceWorkers: LIVE_URL ? 'allow' : 'block'
      });
      await attachLocalDistRoute(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`375 pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) {
          errors.push(`375 console.error: ${m.text()}`);
        }
      });

      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.opening-splash');
      await wait(350);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_375_opening.png'), fullPage: false });
      // Tap to skip opening splash
      await page.click('.opening-splash');
      await page.waitForSelector('.opening-splash', { state: 'detached' });

      await page.waitForSelector('.stamp-cell');
      await wait(180);

      const overflow375 = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      if (overflow375) throw new Error('Horizontal overflow detected at 375px width');

      // Check Furigana ON/OFF does not shift header or ledger height
      const beforeTop = await page.evaluate(
        () => document.querySelector('.ledger-card')?.getBoundingClientRect().top ?? 0
      );
      await page.click('#btnToggleFurigana');
      await wait(120);
      const afterTop = await page.evaluate(
        () => document.querySelector('.ledger-card')?.getBoundingClientRect().top ?? 0
      );
      if (Math.abs(beforeTop - afterTop) > 2) {
        throw new Error(`Furigana toggle caused layout shift: before=${beforeTop}, after=${afterTop}`);
      }
      await page.click('#btnToggleFurigana');
      await wait(120);

      await page.screenshot({ path: path.join(SHOT_DIR, 'after_375_rally.png'), fullPage: false });
      await ctx.close();
      console.log('PASS: 375px viewport, opening splash, zero horizontal overflow, zero Furigana CLS');
    }

    // 2. iPhone 16 (393x852) full user journey with new UX features
    {
      const ctx = await browser.newContext({
        viewport: { width: 393, height: 852 },
        deviceScaleFactor: 2,
        serviceWorkers: LIVE_URL ? 'allow' : 'block'
      });
      await attachLocalDistRoute(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`393 pageerror: ${e.message}`));

      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      // Skip opening splash
      const splash = page.locator('.opening-splash');
      if (await splash.isVisible().catch(() => false)) {
        await splash.click();
        await page.waitForSelector('.opening-splash', { state: 'detached' });
      }
      await page.waitForSelector('.stamp-cell');
      await wait(180);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_rally.png'), fullPage: false });

      // A. Spot mismatch test: Open SPOT 01 (ennichi) -> scan/code -> enter 2802 (stage) -> verify mismatch card!
      await page.click('[data-spot-card="ennichi"]');
      await page.waitForSelector('#spotModal.is-open');
      await page.click('#btnModalCodeNow');
      await page.waitForSelector('#scannerModal.is-open');
      await page.fill('#passcodeInput', '2802');
      await page.click('#passcodeForm button[type="submit"]');
      await page.waitForSelector('#scannerMismatchBox:not([hidden])');
      await wait(120);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_mismatch.png'), fullPage: false });

      // Retry expected spot (ennichi -> 2801) -> interactive stamp press!
      await page.click('#btnMismatchRetryExpected');
      await page.fill('#passcodeInput', '2801');
      await page.click('#passcodeForm button[type="submit"]');
      await completeInteractiveStampPress(page, 'after_393_stamp_press.png');
      await page.click('#btnCloseSpotModal');
      const cnt1 = await page.textContent('#stampCountText');
      if (cnt1 !== '1') throw new Error(`Expected count 1 after interactive press, got ${cnt1}`);

      // B. NFC/QR URL deep-link (?spot=stage&via=nfc) -> opens interactive stamp press!
      await page.goto(`${BASE_URL}?spot=stage&via=nfc`, { waitUntil: 'domcontentloaded' });
      await completeInteractiveStampPress(page, null);
      await page.click('#btnCloseSpotModal');
      const cnt2 = await page.textContent('#stampCountText');
      if (cnt2 !== '2') throw new Error(`Expected count 2 after NFC URL stamp, got ${cnt2}`);

      // C. Stamp remaining 2 spots via common bottom CTA (no mismatch restriction!)
      for (const code of ['2803', '2804']) {
        await page.click('#btnPrimaryCta');
        await page.waitForSelector('#scannerModal.is-open');
        await page.fill('#passcodeInput', code);
        await page.click('#passcodeForm button[type="submit"]');
        await completeInteractiveStampPress(page, null);
        await page.click('#btnCloseSpotModal');
      }

      const cnt4 = await page.textContent('#stampCountText');
      if (cnt4 !== '4') throw new Error(`Expected count 4, got ${cnt4}`);
      const celVisible = await page.isVisible('#completeCelebrationSlot .celebration-banner');
      if (!celVisible) throw new Error('Celebration banner not visible at 4/4');

      // Verify all 4 transparent PNG stamp images loaded properly
      const loadedStampImgs = await page.evaluate(() => {
        const imgs = Array.from(document.querySelectorAll('#stampGrid .stamp-visual__img'));
        return imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
      });
      if (loadedStampImgs !== 4) {
        throw new Error(`Expected 4 loaded stamp PNG images, got ${loadedStampImgs}`);
      }

      await wait(350);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_complete.png'), fullPage: true });

      // D. Switch to Map tab: Daisen Park illustration-only map (NO real map / GPS button)
      await page.click('#nav-map');
      await wait(450);
      const hasParkLeaflet = await page.locator('#daisenMapHost .leaflet-container').count();
      if (hasParkLeaflet !== 0) {
        throw new Error('Expected Daisen Park map to use illustration-only view (no Leaflet map)');
      }
      const overflowMap = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      if (overflowMap) throw new Error('Horizontal overflow detected on Daisen map view');
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_map.png'), fullPage: true });

      // E. 3-venue access map & larger transit guide
      await page.click('#btnShowCityMap');
      await wait(450);
      const overflowAccess = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      if (overflowAccess) throw new Error('Horizontal overflow detected on 3-venue access view');
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_access.png'), fullPage: true });

      // F. Settings modal (Haptic toggle, Replay Opening, PWA Install Guide)
      await page.click('#btnOpenSettings');
      await page.waitForSelector('#settingsModal.is-open');
      await wait(160);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_settings.png'), fullPage: false });
      await page.click('#btnCloseSettingsModal');

      // G. Voucher tab and staff hold-to-redeem flow
      await page.click('#nav-voucher');
      await wait(220);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_voucher.png'), fullPage: false });

      await page.click('details.staff-verify-accordion summary');
      await page.check('#chkStaffConfirm');
      const holdBtn = page.locator('#btnCompleteRedeem');
      const box = await holdBtn.boundingBox();
      if (!box) throw new Error('Hold redeem button bounding box not found');
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await wait(1650);
      await page.mouse.up();
      await wait(200);

      const redeemedText = await page.textContent('#voucherStatusPill');
      if (redeemedText !== 'もらったよ！') throw new Error(`Expected もらったよ！, got ${redeemedText}`);

      // H. Multi-player sibling add & switch
      await page.click('#btnOpenPlayers');
      await page.waitForSelector('#playersModal.is-open');
      await page.click('#btnModalAddPlayer');
      await wait(150);
      await page.click('#btnClosePlayersModal');
      const siblingName = await page.textContent('#headerPlayerName');
      if (siblingName !== 'ふたりめ') throw new Error(`Expected ふたりめ, got ${siblingName}`);

      // I. Staff menu auth & QR poster rendering
      await page.click('#btnStaffLoginTrigger');
      await page.waitForSelector('#staffAuthModal.is-open');
      await page.fill('#staffPasswordInput', '0228');
      await page.click('#staffAuthForm button[type="submit"]');
      await page.waitForSelector('#staffModal.is-open');
      await page.waitForSelector('#staff-qr-ennichi');
      const qrCount = await page.locator('#qrPosterGrid canvas').count();
      if (qrCount !== 4) throw new Error(`Expected 4 QR canvases, got ${qrCount}`);
      await page.click('#btnCloseStaffModal');

      await ctx.close();
      console.log(
        'PASS: 393px full E2E flow (opening, mismatch alert, interactive stamp press, NFC URL, 4/4 celebration, illust-only park map, 3-venue transit, PWA settings, redeem, siblings, staff QR)'
      );
    }

    if (errors.length > 0) {
      throw new Error(`Console/Page errors detected:\n${errors.join('\n')}`);
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('E2E FAILED:', err);
  process.exit(1);
});
