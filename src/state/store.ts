import { DEFAULT_PLAYER_NAMES, PLAYER_COLORS, SPOTS, type SpotId } from '../config/eventData';

export interface StampRecord {
  stampedAt: string;
  via: 'qr' | 'code' | 'nfc' | 'family' | 'staff';
}

export interface RedemptionRecord {
  redeemedAt: string;
  ticketNo: string;
  prizeType: 'first10' | 'umaibo';
}

export interface PlayerProfile {
  id: string;
  name: string;
  colorIndex: number;
  stamps: Record<SpotId, StampRecord | null>;
  redeemed: RedemptionRecord | null;
}

export type PrizeStatusMode = 'first10' | 'few_left' | 'umaibo' | 'ended';
export type AppTab = 'rally' | 'map' | 'voucher';
export type MapViewMode = 'park' | 'city';

export interface RallyState {
  schemaVersion: number;
  players: PlayerProfile[];
  currentPlayerIndex: number;
  furigana: boolean;
  soundEnabled: boolean;
  motionEnabled: boolean;
  hapticEnabled: boolean;
  prizeStatus: PrizeStatusMode;
  activeTab: AppTab;
  activeMapMode: MapViewMode;
  cheerIdx: number;
}

export const STORAGE_KEY = 'kaeru15_stamp_rally_v4';
const IDB_NAME = 'KaeruMatsuri15DB';
const IDB_STORE = 'appStateStore';
const IDB_TIMEOUT_MS = 600;

export function createBlankStamps(): Record<SpotId, StampRecord | null> {
  return { ennichi: null, stage: null, yosakoi: null, kitchen: null };
}

export function createNewPlayer(index: number, customName?: string): PlayerProfile {
  const safeIndex = Math.max(0, index);
  return {
    id: `p_${Date.now()}_${safeIndex}_${Math.floor(Math.random() * 1000)}`,
    name: customName || DEFAULT_PLAYER_NAMES[safeIndex] || `${safeIndex + 1}にんめ`,
    colorIndex: safeIndex % PLAYER_COLORS.length,
    stamps: createBlankStamps(),
    redeemed: null
  };
}

export function createInitialState(prefersReducedMotion = false): RallyState {
  return {
    schemaVersion: 4,
    players: [createNewPlayer(0, DEFAULT_PLAYER_NAMES[0])],
    currentPlayerIndex: 0,
    furigana: true,
    soundEnabled: false,
    motionEnabled: !prefersReducedMotion,
    hapticEnabled: true,
    prizeStatus: 'first10',
    activeTab: 'rally',
    activeMapMode: 'park',
    cheerIdx: 0
  };
}

export function getCurrentPlayer(state: RallyState): PlayerProfile {
  if (!state.players.length) {
    state.players = [createNewPlayer(0, DEFAULT_PLAYER_NAMES[0])];
    state.currentPlayerIndex = 0;
  }
  if (state.currentPlayerIndex < 0 || state.currentPlayerIndex >= state.players.length) {
    state.currentPlayerIndex = 0;
  }
  return state.players[state.currentPlayerIndex];
}

export function countPlayerStamps(player: PlayerProfile): number {
  return SPOTS.reduce((acc, sp) => acc + (player.stamps[sp.id] ? 1 : 0), 0);
}

export function getStampedSpotIdSet(player: PlayerProfile): ReadonlySet<SpotId> {
  const set = new Set<SpotId>();
  for (const sp of SPOTS) {
    if (player.stamps[sp.id]) set.add(sp.id);
  }
  return set;
}

export function serializeState(state: RallyState): string {
  return JSON.stringify({
    schemaVersion: 4,
    players: state.players,
    currentPlayerIndex: state.currentPlayerIndex,
    furigana: state.furigana,
    soundEnabled: state.soundEnabled,
    motionEnabled: state.motionEnabled,
    hapticEnabled: state.hapticEnabled,
    prizeStatus: state.prizeStatus
  });
}

export function hydrateState(state: RallyState, parsed: unknown): void {
  if (!parsed || typeof parsed !== 'object') return;
  const data = parsed as Record<string, unknown>;

  if (Array.isArray(data.players) && data.players.length > 0) {
    state.players = data.players.slice(0, 5).map((rawPlayer, idx) => {
      const p = (rawPlayer && typeof rawPlayer === 'object' ? rawPlayer : {}) as Record<string, unknown>;
      const cleanStamps = createBlankStamps();

      if (p.stamps && typeof p.stamps === 'object') {
        const rawStamps = p.stamps as Record<string, unknown>;
        for (const sp of SPOTS) {
          const item = rawStamps[sp.id];
          if (item && typeof item === 'object') {
            const rec = item as Record<string, unknown>;
            cleanStamps[sp.id] = {
              stampedAt: typeof rec.stampedAt === 'string' ? rec.stampedAt : new Date().toISOString(),
              via: rec.via === 'code' || rec.via === 'nfc' || rec.via === 'family' || rec.via === 'staff' ? rec.via : 'qr'
            };
          }
        }
      }

      let redeemed: RedemptionRecord | null = null;
      if (p.redeemed && typeof p.redeemed === 'object') {
        const r = p.redeemed as Record<string, unknown>;
        redeemed = {
          redeemedAt: typeof r.redeemedAt === 'string' ? r.redeemedAt : new Date().toISOString(),
          ticketNo: typeof r.ticketNo === 'string' ? r.ticketNo : 'KR15-000',
          prizeType: r.prizeType === 'umaibo' ? 'umaibo' : 'first10'
        };
      }

      const rawColorIdx =
        typeof p.colorIndex === 'number' && Number.isInteger(p.colorIndex)
          ? Math.abs(p.colorIndex) % PLAYER_COLORS.length
          : idx % PLAYER_COLORS.length;

      return {
        id: typeof p.id === 'string' ? p.id : `p_restored_${idx}`,
        name:
          typeof p.name === 'string' && p.name.trim()
            ? p.name.trim().slice(0, 12)
            : DEFAULT_PLAYER_NAMES[idx] || `${idx + 1}にんめ`,
        colorIndex: rawColorIdx,
        stamps: cleanStamps,
        redeemed
      };
    });
  }

  if (typeof data.currentPlayerIndex === 'number') {
    state.currentPlayerIndex = Math.max(0, Math.min(state.players.length - 1, data.currentPlayerIndex));
  }
  if (typeof data.furigana === 'boolean') state.furigana = data.furigana;
  if (typeof data.soundEnabled === 'boolean') state.soundEnabled = data.soundEnabled;
  if (typeof data.motionEnabled === 'boolean') state.motionEnabled = data.motionEnabled;
  if (typeof data.hapticEnabled === 'boolean') state.hapticEnabled = data.hapticEnabled;

  if (
    data.prizeStatus === 'first10' ||
    data.prizeStatus === 'few_left' ||
    data.prizeStatus === 'umaibo' ||
    data.prizeStatus === 'ended'
  ) {
    state.prizeStatus = data.prizeStatus;
  }
}

function saveToIdb(jsonStr: string): void {
  try {
    if (typeof window === 'undefined' || !window.indexedDB) return;
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(jsonStr, STORAGE_KEY);
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
        tx.onabort = () => db.close();
      } catch {
        db.close();
      }
    };
  } catch {
    // Ignore IDB unavailability
  }
}

export function loadFromIdbAsync(): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }

    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(value);
    };

    const timer = window.setTimeout(() => finish(null), IDB_TIMEOUT_MS);

    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        try {
          const tx = db.transaction(IDB_STORE, 'readonly');
          const getReq = tx.objectStore(IDB_STORE).get(STORAGE_KEY);
          getReq.onsuccess = () => {
            const val = typeof getReq.result === 'string' ? getReq.result : null;
            db.close();
            finish(val);
          };
          getReq.onerror = () => {
            db.close();
            finish(null);
          };
        } catch {
          db.close();
          finish(null);
        }
      };
      req.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

export function persistState(state: RallyState): void {
  const jsonStr = serializeState(state);
  try {
    localStorage.setItem(STORAGE_KEY, jsonStr);
  } catch {
    // Ignore storage quota errors
  }
  saveToIdb(jsonStr);
}

export function loadStateSync(state: RallyState): boolean {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw) {
    try {
      hydrateState(state, JSON.parse(raw));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function initializePersistedState(state: RallyState): Promise<boolean> {
  if (loadStateSync(state)) return true;
  const idbRaw = await loadFromIdbAsync();
  if (!idbRaw) return false;
  try {
    hydrateState(state, JSON.parse(idbRaw));
    return true;
  } catch {
    return false;
  }
}

export function stampSpot(
  state: RallyState,
  spotId: SpotId,
  via: StampRecord['via']
): { newlyStamped: boolean; totalCount: number; player: PlayerProfile } {
  const player = getCurrentPlayer(state);
  const already = Boolean(player.stamps[spotId]);
  if (!already) {
    player.stamps[spotId] = {
      stampedAt: new Date().toISOString(),
      via
    };
    persistState(state);
  }
  return {
    newlyStamped: !already,
    totalCount: countPlayerStamps(player),
    player
  };
}

export function stampAllSiblingsForSpot(state: RallyState, spotId: SpotId): number {
  const nowIso = new Date().toISOString();
  let updated = 0;
  for (const p of state.players) {
    if (!p.stamps[spotId]) {
      p.stamps[spotId] = { stampedAt: nowIso, via: 'family' };
      updated += 1;
    }
  }
  if (updated > 0) {
    persistState(state);
  }
  return updated;
}

export function redeemCurrentPlayer(state: RallyState): RedemptionRecord | null {
  const player = getCurrentPlayer(state);
  if (countPlayerStamps(player) < SPOTS.length) return null;
  if (player.redeemed) return player.redeemed;

  const prizeType: RedemptionRecord['prizeType'] =
    state.prizeStatus === 'umaibo' ? 'umaibo' : 'first10';

  const record: RedemptionRecord = {
    redeemedAt: new Date().toISOString(),
    ticketNo: `KR15-${Math.floor(100 + Math.random() * 900)}`,
    prizeType
  };
  player.redeemed = record;
  persistState(state);
  return record;
}
