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
}

async function run() {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage']
  });

  const errors = [];
  try {
    // 1. iPhone SE (375x667) layout & Furigana CLS check
    {
      const ctx = await browser.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, serviceWorkers: LIVE_URL ? 'allow' : 'block' });
      await attachLocalDistRoute(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`375 pageerror: ${e.message}`));
      page.on('console', (m) => {
        if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) {
          errors.push(`375 console.error: ${m.text()}`);
        }
      });

      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.stamp-cell');
      await wait(180);

      const overflow375 = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflow375) throw new Error('Horizontal overflow detected at 375px width');

      // Check Furigana ON/OFF does not shift header or ledger height
      const beforeTop = await page.evaluate(() => document.querySelector('.ledger-card')?.getBoundingClientRect().top ?? 0);
      await page.click('#btnToggleFurigana');
      await wait(120);
      const afterTop = await page.evaluate(() => document.querySelector('.ledger-card')?.getBoundingClientRect().top ?? 0);
      if (Math.abs(beforeTop - afterTop) > 2) {
        throw new Error(`Furigana toggle caused layout shift: before=${beforeTop}, after=${afterTop}`);
      }
      await page.click('#btnToggleFurigana');
      await wait(120);

      await page.screenshot({ path: path.join(SHOT_DIR, 'after_375_rally.png'), fullPage: false });
      await ctx.close();
      console.log('PASS: 375px viewport, zero horizontal overflow, zero Furigana CLS');
    }

    // 2. iPhone 16 (393x852) full user journey
    {
      const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, serviceWorkers: LIVE_URL ? 'allow' : 'block' });
      await attachLocalDistRoute(ctx);
      const page = await ctx.newPage();
      page.on('pageerror', (e) => errors.push(`393 pageerror: ${e.message}`));

      await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('.stamp-cell');
      await wait(180);
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_rally.png'), fullPage: false });

      // Auto-stamp via QR URL query (?spot=ennichi)
      await page.goto(`${BASE_URL}?spot=ennichi`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#spotModal.is-open');
      await page.click('#btnCloseSpotModal');
      const cnt1 = await page.textContent('#stampCountText');
      if (cnt1 !== '1') throw new Error(`Expected count 1 after URL stamp, got ${cnt1}`);

      // Stamp remaining 3 spots via 4-digit passcode
      for (const code of ['2802', '2803', '2804']) {
        await page.click('#btnPrimaryCta');
        await page.waitForSelector('#scannerModal.is-open');
        await page.fill('#passcodeInput', code);
        await page.click('#passcodeForm button[type="submit"]');
        await page.waitForSelector('#spotModal.is-open');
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

      // Switch to Map tab and check both Daisen Park map & 3-venue transit guide
      await page.click('#nav-map');
      await wait(450);
      const overflowMap = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflowMap) throw new Error('Horizontal overflow detected on Daisen map view');
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_map.png'), fullPage: true });

      await page.click('#btnShowCityMap');
      await wait(450);
      const overflowAccess = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      if (overflowAccess) throw new Error('Horizontal overflow detected on 3-venue access view');
      await page.screenshot({ path: path.join(SHOT_DIR, 'after_393_access.png'), fullPage: true });

      // Switch to Voucher tab and complete staff hold-to-redeem flow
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

      // Multi-player sibling add & switch
      await page.click('#btnOpenPlayers');
      await page.waitForSelector('#playersModal.is-open');
      await page.click('#btnModalAddPlayer');
      await wait(150);
      await page.click('#btnClosePlayersModal');
      const siblingName = await page.textContent('#headerPlayerName');
      if (siblingName !== 'ふたりめ') throw new Error(`Expected ふたりめ, got ${siblingName}`);

      // Staff menu auth & QR poster rendering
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
      console.log('PASS: 393px full E2E flow (URL QR, 4-digit codes, 4 PNG stamps, 4/4 celebration, Daisen map, 3-venue transit, hold-to-redeem, siblings, staff QR)');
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
