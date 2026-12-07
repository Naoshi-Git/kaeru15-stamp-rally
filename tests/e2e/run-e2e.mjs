import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import QRCode from 'qrcode';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SHOT_DIR = path.resolve(process.cwd(), 'tests/e2e/screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const LIVE_URL = process.env.E2E_URL || '';
const BASE_ORIGIN = 'https://naoshi-git.github.io';
const BASE_PATH = '/kaeru15-stamp-rally/';
const BASE_URL = LIVE_URL || `${BASE_ORIGIN}${BASE_PATH}`;

// 1x1 light beige PNG tile for deterministic online OSM map testing in CI
const MOCK_OSM_TILE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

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
  await context.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await context.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // Serve mock OSM tiles so we test REAL online Leaflet map, pin clicks, and popup containment!
  await context.route('https://tile.openstreetmap.org/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: MOCK_OSM_TILE_PNG
    });
  });
}

async function completeInteractiveStampPress(page, captureShotName) {
  await page.waitForSelector('#stampPressModal.is-open');
  await wait(160);
  if (captureShotName) {
    await page.screenshot({ path: path.join(SHOT_DIR, captureShotName), fullPage: false });
  }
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
    // 1. iPhone SE (375x667): minimal opening splash, zoom/selection lock, header safe-area order, zero CLS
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
      await wait(620);

      // Verify minimal major-app opening splash (no glitter particles, has organizer credit)
      const openingCheck = await page.evaluate(() => ({
        particles: document.querySelectorAll('.opening-splash__particle').length,
        hasFooterOrg: Boolean(document.querySelector('.opening-splash__org')?.textContent?.includes('祭りFES実行委員会'))
      }));
      if (openingCheck.particles !== 0 || !openingCheck.hasFooterOrg) {
        throw new Error(`Opening splash structure mismatch: ${JSON.stringify(openingCheck)}`);
      }
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_375_opening.png'), fullPage: false });

      await page.click('.opening-splash');
      await page.waitForSelector('.opening-splash', { state: 'detached' });
      await page.waitForSelector('.stamp-cell');
      await wait(160);

      // Verify zoom & text-selection lock + header sits above matsuri-bunting (Dynamic Island safe)
      const uxGuards = await page.evaluate(() => {
        const vp = document.querySelector('meta[name="viewport"]')?.getAttribute('content') || '';
        const bodySel = getComputedStyle(document.body).userSelect;
        const inpSel = getComputedStyle(document.getElementById('passcodeInput')).userSelect;
        const headerRect = document.querySelector('.site-header').getBoundingClientRect();
        const buntingRect = document.querySelector('.matsuri-bunting').getBoundingClientRect();
        return { vp, bodySel, inpSel, headerTop: headerRect.top, buntingTop: buntingRect.top };
      });
      if (!uxGuards.vp.includes('user-scalable=no')) {
        throw new Error(`Viewport missing user-scalable=no: ${uxGuards.vp}`);
      }
      if (uxGuards.bodySel !== 'none' || uxGuards.inpSel !== 'text') {
        throw new Error(`Text selection rules invalid: ${JSON.stringify(uxGuards)}`);
      }
      if (uxGuards.headerTop >= uxGuards.buntingTop) {
        throw new Error(`Header should sit above matsuri-bunting for Dynamic Island safety: ${JSON.stringify(uxGuards)}`);
      }

      const overflow375 = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      if (overflow375) throw new Error('Horizontal overflow detected at 375px width');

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
      console.log('PASS: 375px viewport, minimal opening, zoom/selection lock, safe header order, zero CLS');
    }

    // 2. iPhone 16 (393x852): FULL user journey including ALL map pins & popups, route diagram, settings spacing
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
      const splash = page.locator('.opening-splash');
      if (await splash.isVisible().catch(() => false)) {
        await splash.click();
        await page.waitForSelector('.opening-splash', { state: 'detached' });
      }
      await page.waitForSelector('.stamp-cell');
      await wait(180);

      // Verify Web NFC button is completely removed
      const webNfcCount = await page.locator('#scannerNfcWrap').count();
      if (webNfcCount !== 0) throw new Error('Web NFC DOM should be removed');

      // A. Spot mismatch test -> retry -> interactive stamp press
      await page.click('[data-spot-card="ennichi"]');
      await page.waitForSelector('#spotModal.is-open');
      await page.click('#btnModalCodeNow');
      await page.waitForSelector('#scannerModal.is-open');
      await page.fill('#passcodeInput', '2802');
      await page.click('#passcodeForm button[type="submit"]');
      await page.waitForSelector('#scannerMismatchBox:not([hidden])');
      await page.click('#btnMismatchRetryExpected');
      await page.fill('#passcodeInput', '2801');
      await page.click('#passcodeForm button[type="submit"]');
      await completeInteractiveStampPress(page, 'after_393_stamp_press.png');
      await page.click('#btnCloseSpotModal');

      // B. NFC URL deep-link (?spot=stage&via=nfc)
      await page.goto(`${BASE_URL}?spot=stage&via=nfc`, { waitUntil: 'domcontentloaded' });
      await completeInteractiveStampPress(page, null);
      await page.click('#btnCloseSpotModal');

      // C1. Spot 3 via REAL QR image decode -> verify 2-phase human-paced animation (Analyzing 1.1s -> Verified 0.85s -> Stamp Press)
      {
        const qrBuf = await QRCode.toBuffer('KAERU-SPOT-3', { width: 320, margin: 2 });
        await page.click('#btnPrimaryCta');
        await page.waitForSelector('#scannerModal.is-open');
        await page.setInputFiles('#qrFileInput', {
          name: 'spot3-qr.png',
          mimeType: 'image/png',
          buffer: qrBuf
        });
        // Phase 1: Analyzing
        await page.waitForSelector('#scannerStage.is-qr-analyzing', { timeout: 3000 });
        await wait(350);
        const phase1Text = await page.textContent('#scannerLockLabel');
        if (!phase1Text?.includes('よみこみ中')) {
          throw new Error(`Expected Phase 1 analyzing text, got: ${phase1Text}`);
        }
        await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_qr_analyzing.png'), fullPage: false });

        // Phase 2: Verified spot reveal
        await page.waitForSelector('#scannerStage.is-qr-verified', { timeout: 3000 });
        await wait(250);
        const phase2Text = await page.textContent('#scannerLockLabel');
        if (!phase2Text?.includes('よさこいブース')) {
          throw new Error(`Expected Phase 2 verified spot text, got: ${phase2Text}`);
        }
        await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_qr_verified.png'), fullPage: false });

        // Hands off cleanly to interactive stamp press modal
        await completeInteractiveStampPress(page, null);
        await page.click('#btnCloseSpotModal');
      }

      // C2. Spot 4 via common CTA 4-digit passcode
      {
        await page.click('#btnPrimaryCta');
        await page.waitForSelector('#scannerModal.is-open');
        await page.fill('#passcodeInput', '2804');
        await page.click('#passcodeForm button[type="submit"]');
        await completeInteractiveStampPress(page, null);
        await page.click('#btnCloseSpotModal');
      }

      const cnt4 = await page.textContent('#stampCountText');
      if (cnt4 !== '4') throw new Error(`Expected count 4, got ${cnt4}`);

      // D. Map tab: Daisen Park illustration-only map + tap an SVG spot to verify full user flow
      await page.click('#nav-map');
      await wait(350);
      const hasParkLeaflet = await page.locator('#daisenMapHost .leaflet-container').count();
      if (hasParkLeaflet !== 0) throw new Error('Daisen Park map should not use Leaflet');
      await page.click('#daisenMapHost [data-spot-id="ennichi"]');
      await page.waitForSelector('#spotModal.is-open');
      await page.click('#btnCloseSpotModal');

      // E. 3-Venue Access Map (OSM-ONLY): verify NO offline banner, NO tile switcher, NO polylines, AND ALL 3 popups fit inside map frame!
      await page.click('#btnShowCityMap');
      await wait(600);

      const mapChecks = await page.evaluate(() => ({
        tileSwitcherCount: document.querySelectorAll('.vmap-tile-bar').length,
        offlineVisible: (() => {
          const b = document.querySelector('#accessMapHost .vmap-banner');
          return b ? getComputedStyle(b).display !== 'none' : false;
        })(),
        polylineCount: document.querySelectorAll('#accessMapHost path.leaflet-interactive').length,
        venuePinCount: document.querySelectorAll('#accessMapHost .vmap-venue-pin').length
      }));
      if (mapChecks.tileSwitcherCount !== 0) throw new Error('Tile switcher should be removed');
      if (mapChecks.offlineVisible) throw new Error('Offline banner must NOT be visible when online');
      if (mapChecks.polylineCount !== 0) throw new Error(`Expected 0 polylines, got ${mapChecks.polylineCount}`);
      if (mapChecks.venuePinCount !== 3) throw new Error(`Expected 3 venue pins, got ${mapChecks.venuePinCount}`);

      // Click EVERY venue pin and assert popup is 100% contained within the map frame!
      const pinLocators = page.locator('#accessMapHost .vmap-venue-pin');
      for (let i = 0; i < 3; i += 1) {
        await pinLocators.nth(i).click({ force: true });
        await wait(420); // allow Leaflet autoPan to finish
        const bounds = await page.evaluate(() => {
          const mapEl = document.querySelector('#accessMapHost .vmap-leaflet-host');
          const popEl = document.querySelector('#accessMapHost .leaflet-popup');
          if (!mapEl || !popEl) return null;
          const m = mapEl.getBoundingClientRect();
          const p = popEl.getBoundingClientRect();
          return { m, p };
        });
        if (!bounds) throw new Error(`Popup did not open for venue pin index ${i}`);
        const { m, p } = bounds;
        if (p.top < m.top - 2 || p.bottom > m.bottom + 2 || p.left < m.left - 2 || p.right > m.right + 2) {
          throw new Error(`Popup clipped outside map frame for pin ${i}: map=${JSON.stringify(m)} popup=${JSON.stringify(p)}`);
        }
        if (i === 2) {
          // Screenshot main venue popup contained cleanly inside OSM map frame
          await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_osm_popup.png'), fullPage: false });
        }
      }

      // Toggle to Route diagram mode: verify offline banner stays hidden & walk chip has clean 10px radius
      await page.click('#accessMapHost .vmap-mode-btn:has-text("路線図")');
      await wait(250);
      const routeChecks = await page.evaluate(() => {
        const b = document.querySelector('#accessMapHost .vmap-banner');
        const walkChip = document.querySelector('.vmap-route-step-chip--multiline');
        return {
          offlineVisible: b ? getComputedStyle(b).display !== 'none' : false,
          walkRadius: walkChip ? getComputedStyle(walkChip).borderRadius : ''
        };
      });
      if (routeChecks.offlineVisible) throw new Error('Offline banner must remain hidden in manual route mode');
      if (routeChecks.walkRadius !== '10px') throw new Error(`Expected 10px walk chip radius, got ${routeChecks.walkRadius}`);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_access_route.png'), fullPage: true });

      // F. Settings modal: verify ZERO overlap between PWA install card and stamp storage info box!
      await page.click('#btnOpenSettings');
      await page.waitForSelector('#settingsModal.is-open');
      await wait(160);
      const settingsSpacing = await page.evaluate(() => {
        const pwa = document.querySelector('#pwaSettingsHost')?.getBoundingClientRect();
        const info = document.querySelector('#settingsModal .settings-info-box')?.getBoundingClientRect();
        return pwa && info ? { gap: info.top - pwa.bottom } : null;
      });
      if (!settingsSpacing || settingsSpacing.gap < 12) {
        throw new Error(`Settings PWA card and info box overlap or lack spacing: ${JSON.stringify(settingsSpacing)}`);
      }
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_settings.png'), fullPage: false });
      await page.click('#btnCloseSettingsModal');

      // G. Voucher hold-to-redeem, sibling switch, staff QR
      await page.click('#nav-voucher');
      await wait(200);
      await page.click('details.staff-verify-accordion summary');
      await page.check('#chkStaffConfirm');
      const holdBtn = page.locator('#btnCompleteRedeem');
      const box = await holdBtn.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await wait(1650);
      await page.mouse.up();
      await wait(200);
      if ((await page.textContent('#voucherStatusPill')) !== 'もらったよ！') {
        throw new Error('Redeem failed');
      }

      await page.click('#btnOpenPlayers');
      await page.waitForSelector('#playersModal.is-open');
      await page.click('#btnModalAddPlayer');
      await wait(150);
      await page.click('#btnClosePlayersModal');
      if ((await page.textContent('#headerPlayerName')) !== 'ふたりめ') {
        throw new Error('Sibling switch failed');
      }

      await page.click('#btnStaffLoginTrigger');
      await page.waitForSelector('#staffAuthModal.is-open');
      await page.fill('#staffPasswordInput', '0228');
      await page.click('#staffAuthForm button[type="submit"]');
      await page.waitForSelector('#staffModal.is-open');
      await page.waitForSelector('#staff-qr-ennichi');
      if ((await page.locator('#qrPosterGrid canvas').count()) !== 4) {
        throw new Error('Staff QR poster count mismatch');
      }
      await page.click('#btnCloseStaffModal');

      await ctx.close();
      console.log('PASS: 393px FULL E2E flow (all 3 OSM popups contained, zero offline banner when online, route walk chip 10px, settings spacing >= 12px, mismatch, press, NFC URL, redeem, siblings, staff QR)');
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
