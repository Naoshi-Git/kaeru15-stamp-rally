import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { shouldPlayOpening } from '../../src/components/openingSplash';
import { resolveSpotFromInput, SPOTS } from '../../src/config/eventData';
import {
  countPlayerStamps,
  createInitialState,
  createNewPlayer,
  getCurrentPlayer,
  hydrateState,
  redeemCurrentPlayer,
  serializeState,
  stampSpot
} from '../../src/state/store';

describe('Spot resolution (QR token, passcode, URL query, legacy aliases)', () => {
  it('resolves all 4 spots by passcode, token, URL param, and legacy IDs', () => {
    expect(resolveSpotFromInput('2801')?.id).toBe('ennichi');
    expect(resolveSpotFromInput('KAERU-SPOT-2')?.id).toBe('stage');
    expect(resolveSpotFromInput('https://matsuri-fes.github.io/kaeru-stamp-rally/?spot=yosakoi')?.id).toBe('yosakoi');
    expect(resolveSpotFromInput('https://naoshi-git.github.io/kaeru15-stamp-rally/?spot=yosakoi')?.id).toBe('yosakoi');
    expect(resolveSpotFromInput('#spot=kitchen')?.id).toBe('kitchen');
    // Legacy QR ID aliases remain supported
    expect(resolveSpotFromInput('?spot=shinsa')?.id).toBe('stage');
    expect(resolveSpotFromInput('?spot=booth')?.id).toBe('yosakoi');
    expect(resolveSpotFromInput('9999')).toBeNull();
    expect(resolveSpotFromInput('')).toBeNull();
  });

  it('defines distinct transparent PNG stamp visuals for all 4 spots', () => {
    const paths = new Set(SPOTS.map((s) => s.stampVisual.imagePath));
    expect(paths.size).toBe(4);
    for (const spot of SPOTS) {
      expect(spot.stampVisual.imagePath).toMatch(/^images\/stamps\/stamp-[a-z]+\.png$/);
      const diskPath = path.resolve(process.cwd(), 'public', spot.stampVisual.imagePath);
      expect(fs.existsSync(diskPath), `Missing stamp PNG: ${diskPath}`).toBe(true);
    }
  });
});

describe('Store state, multi-player, and redemption', () => {
  it('prevents duplicate stamping and unlocks redemption only at 4/4', () => {
    const state = createInitialState(true);
    expect(countPlayerStamps(getCurrentPlayer(state))).toBe(0);
    expect(redeemCurrentPlayer(state)).toBeNull();

    const first = stampSpot(state, 'ennichi', 'qr');
    expect(first.newlyStamped).toBe(true);
    expect(first.totalCount).toBe(1);

    const dup = stampSpot(state, 'ennichi', 'code');
    expect(dup.newlyStamped).toBe(false);
    expect(dup.totalCount).toBe(1);

    stampSpot(state, 'stage', 'code');
    stampSpot(state, 'yosakoi', 'qr');
    expect(redeemCurrentPlayer(state)).toBeNull();

    const fourth = stampSpot(state, 'kitchen', 'qr');
    expect(fourth.totalCount).toBe(SPOTS.length);

    const voucher = redeemCurrentPlayer(state);
    expect(voucher).not.toBeNull();
    expect(voucher?.ticketNo).toMatch(/^KR15-\d{3}$/);
    expect(voucher?.prizeType).toBe('first10');
  });

  it('isolates progress across sibling profiles and restores cleanly', () => {
    const state = createInitialState(true);
    stampSpot(state, 'ennichi', 'qr');
    state.players.push(createNewPlayer(1, 'ふたりめ'));
    state.currentPlayerIndex = 1;
    expect(countPlayerStamps(getCurrentPlayer(state))).toBe(0);

    const serialized = serializeState(state);
    const restored = createInitialState(true);
    hydrateState(restored, JSON.parse(serialized));
    expect(restored.players).toHaveLength(2);
    expect(countPlayerStamps(restored.players[0])).toBe(1);
    expect(countPlayerStamps(restored.players[1])).toBe(0);
  });
});

describe('Code quality & visitor-facing copy hygiene', () => {
  it('contains no Dev-only wording, overly stiff jargon, or inline styles in index.html', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
    const forbidden = [
      'IndexedDB',
      'localStorage',
      'キャッシュ',
      '自動保存OK',
      '運営テスト',
      'matsuri-fes.example',
      'TODO',
      'FIXME',
      'デバッグ',
      '巡回スタンプ台帳',
      '景品引換証'
    ];
    for (const term of forbidden) {
      expect(html, `Unexpected term found in index.html: ${term}`).not.toContain(term);
    }
    expect(html).not.toMatch(/\sstyle="/);
  });

  it('uses zero !important overrides across custom stylesheets', () => {
    const stylesDir = path.resolve(process.cwd(), 'src/styles');
    for (const file of fs.readdirSync(stylesDir)) {
      if (!file.endsWith('.css')) continue;
      const css = fs.readFileSync(path.join(stylesDir, file), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
      expect(css, `Found !important in ${file}`).not.toContain('!important');
    }
  });
});

describe('UX enhancements (NFC via, haptic setting, opening splash, rich mascot GIF)', () => {
  it('persists hapticEnabled and nfc stamp source across serialize/hydrate', () => {
    const state = createInitialState(true);
    state.hapticEnabled = false;
    stampSpot(state, 'ennichi', 'nfc');

    const restored = createInitialState(true);
    hydrateState(restored, JSON.parse(serializeState(state)));
    expect(restored.hapticEnabled).toBe(false);
    expect(restored.players[0].stamps.ennichi?.via).toBe('nfc');
  });

  it('skips opening splash on URL spot deep links or reduced motion', () => {
    expect(shouldPlayOpening(true, true)).toBe(false);
    expect(shouldPlayOpening(false, false)).toBe(false);
  });

  it('provides an upgraded rich mascot-dance.gif asset', () => {
    const gifPath = path.resolve(process.cwd(), 'public/assets/mascot-dance.gif');
    expect(fs.existsSync(gifPath)).toBe(true);
    const stat = fs.statSync(gifPath);
    expect(stat.size).toBeGreaterThan(50000);
    expect(stat.size).toBeLessThan(400000);
  });
});
