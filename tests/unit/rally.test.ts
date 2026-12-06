import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveSpotFromInput, SPOTS } from '../../src/data/spots';
import {
  countPlayerStamps,
  createInitialState,
  createNewPlayer,
  getCurrentPlayer,
  hydrateState,
  redeemCurrentPlayer,
  serializeState,
  stampSpot
} from '../../src/store/rallyStore';

describe('Spot resolution (QR token, passcode, URL query)', () => {
  it('resolves all 4 spots by passcode, token, and URL param', () => {
    expect(resolveSpotFromInput('2801')?.id).toBe('ennichi');
    expect(resolveSpotFromInput('KAERU-SPOT-2')?.id).toBe('shinsa');
    expect(resolveSpotFromInput('https://naoshi-git.github.io/kaeru15-stamp-rally/?spot=booth')?.id).toBe('booth');
    expect(resolveSpotFromInput('#spot=kitchen')?.id).toBe('kitchen');
    expect(resolveSpotFromInput('9999')).toBeNull();
    expect(resolveSpotFromInput('')).toBeNull();
  });
});

describe('RallyStore state, multi-player, and redemption', () => {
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

    stampSpot(state, 'shinsa', 'code');
    stampSpot(state, 'booth', 'qr');
    expect(redeemCurrentPlayer(state)).toBeNull();

    const fourth = stampSpot(state, 'kitchen', 'qr');
    expect(fourth.totalCount).toBe(SPOTS.length);

    const voucher = redeemCurrentPlayer(state);
    expect(voucher).not.toBeNull();
    expect(voucher?.ticketNo).toMatch(/^KR15-\d{3}$/);
    expect(voucher?.prizeType).toBe('first10');
  });

  it('isolates progress across sibling profiles and migrates legacy v2 state', () => {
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

    // Legacy v2 migration (prizeQuotaRemaining -> prizeStatus)
    const legacy = createInitialState(true);
    hydrateState(legacy, {
      players: [{ id: 'p1', name: 'たろう', stamps: { ennichi: { stampedAt: '2027-02-28T01:00:00Z' } } }],
      prizeQuotaRemaining: 0
    });
    expect(legacy.prizeStatus).toBe('umaibo');
    expect(legacy.players[0].name).toBe('たろう');
    expect(countPlayerStamps(legacy.players[0])).toBe(1);
  });
});

describe('Visitor-facing copy hygiene (Zero Dev jargon / dummy URLs)', () => {
  it('contains no Dev-only wording or example domains in index.html', () => {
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
      'デバッグ'
    ];
    for (const term of forbidden) {
      expect(html, `Unexpected dev term found in index.html: ${term}`).not.toContain(term);
    }
  });
});
