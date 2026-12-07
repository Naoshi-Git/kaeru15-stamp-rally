import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/map.css';
import './styles/animations.css';
import './styles/stamp-press.css';
import './styles/opening-pwa.css';

import {
  canAnimate,
  escapeHtml,
  formatTimeHM,
  HAPTIC_PATTERNS,
  isHapticSupported,
  launchRichConfetti,
  playLockOnSound,
  playStampCardAnimation,
  playStampSound,
  stopConfetti,
  triggerCompleteCardShimmer,
  triggerHaptic,
  unlockAudioContext
} from './components/celebration';
import { playOpeningSplash, shouldPlayOpening } from './components/openingSplash';
import { createPwaInstallController } from './components/pwaInstall';
import { createStampPressController } from './components/stampPressModal';
import { createStampVisualElement, getMascotAssetForProgress } from './components/stampVisual';
import { createVenueMapController, type VenueMapController } from './components/venueMap';
import {
  CHEER_MESSAGES,
  DEFAULT_PLAYER_NAMES,
  EVENT_INFO,
  getSpotById,
  getStaffPasscodes,
  resolveSpotFromInput,
  SPOTS,
  type HighlightItem,
  type SpotConfig,
  type SpotId
} from './config/eventData';
import { createScannerController } from './features/scanner';
import {
  countPlayerStamps,
  createBlankStamps,
  createInitialState,
  createNewPlayer,
  getCurrentPlayer,
  getStampedSpotIdSet,
  initializePersistedState,
  persistState,
  redeemCurrentPlayer,
  stampAllSiblingsForSpot,
  stampSpot,
  type AppTab,
  type PrizeStatusMode,
  type StampRecord
} from './state/store';

const MODAL_IDS = [
  'scannerModal',
  'spotModal',
  'playersModal',
  'settingsModal',
  'staffAuthModal',
  'staffModal'
] as const;

type ModalId = (typeof MODAL_IDS)[number];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

const state = createInitialState(prefersReducedMotion);
const venueMap: VenueMapController = createVenueMapController();
const pwaInstall = createPwaInstallController();
const stampPress = createStampPressController(document.getElementById('stampPressHost') ?? document.body);

let daisenMapMounted = false;
let accessMapMounted = false;
let activeModalId: ModalId | null = null;
let lastTriggerEl: HTMLElement | null = null;
let toastTimer: number | null = null;
let nameSaveTimer: number | null = null;
let pendingDeleteIdx: number | null = null;
let pendingDeleteTimer: number | null = null;
let scannerExpectedSpotId: SpotId | null = null;

function isMotionAllowed(): boolean {
  return canAnimate(state.motionEnabled);
}

function isHapticAllowed(): boolean {
  return state.hapticEnabled;
}

function showToast(msg: string): void {
  const bar = document.getElementById('toastBar');
  if (!bar) return;
  bar.textContent = msg;
  bar.classList.add('is-visible');
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => bar.classList.remove('is-visible'), 3400);
}

/* --- Modal Manager with Focus Trap, Return Focus & Scroll Lock --- */
function openModal(id: ModalId): void {
  if (activeModalId && activeModalId !== id) {
    closeModal(activeModalId, false);
  }
  const modal = document.getElementById(id);
  if (!modal) return;

  if (!lastTriggerEl && document.activeElement instanceof HTMLElement) {
    lastTriggerEl = document.activeElement;
  }

  modal.classList.add('is-open');
  activeModalId = id;
  document.body.classList.add('is-modal-open');
  document.querySelector('.app-shell')?.setAttribute('inert', '');

  requestAnimationFrame(() => {
    const focusables = modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    if (focusables.length > 0) {
      focusables[0].focus();
    }
  });
}

function closeModal(id: ModalId, restoreFocus = true): void {
  const modal = document.getElementById(id);
  if (!modal || !modal.classList.contains('is-open')) return;

  if (id === 'scannerModal') scanner.stop();
  modal.classList.remove('is-open');

  if (activeModalId === id) {
    activeModalId = null;
  }

  const anyOpen = MODAL_IDS.some((mid) =>
    document.getElementById(mid)?.classList.contains('is-open')
  );
  if (!anyOpen) {
    document.body.classList.remove('is-modal-open');
    document.querySelector('.app-shell')?.removeAttribute('inert');
    if (restoreFocus && lastTriggerEl) {
      lastTriggerEl.focus();
      lastTriggerEl = null;
    }
  }
}

function handleModalFocusTrap(e: KeyboardEvent): void {
  if (!activeModalId) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeModal(activeModalId);
    return;
  }
  if (e.key !== 'Tab') return;

  const modal = document.getElementById(activeModalId);
  if (!modal) return;
  const focusables = Array.from(modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null
  );
  if (focusables.length === 0) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/* --- Static SSOT Content Hydration (Runs Once) --- */
function getHighlightIconSvg(id: HighlightItem['id']): string {
  if (id === 'booth') {
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#C9171E" stroke-width="2.2"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  }
  if (id === 'soodori') {
    return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2D4B22" stroke-width="2.2"><circle cx="12" cy="8" r="5"/><path d="M3 21v-2a7 7 0 0 1 14 0v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
  }
  return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#8C331E" stroke-width="2.2"><rect x="3" y="11" width="18" height="10" rx="1"/><path d="M12 3l9 8H3l9-8z"/></svg>';
}

function renderStaticEventData(): void {
  const badge = document.getElementById('secretEditionBadge');
  if (badge) badge.textContent = EVENT_INFO.dateBadge;

  const title = document.getElementById('siteTitle');
  if (title) title.innerHTML = EVENT_INFO.nameRubyHtml;

  const footerText = document.getElementById('footerOrganizerText');
  if (footerText) {
    footerText.textContent = `しゅさい：${EVENT_INFO.organizer}（${EVENT_INFO.admission}）`;
  }

  const snsCard = document.getElementById('snsLinkCard') as HTMLAnchorElement | null;
  const snsTitle = document.getElementById('snsTitleText');
  if (snsCard) snsCard.href = EVENT_INFO.instagramUrl;
  if (snsTitle) snsTitle.textContent = `こうしきInstagram ${EVENT_INFO.instagramHandle}`;

  const highlightsHost = document.getElementById('highlightsList');
  if (highlightsHost) {
    highlightsHost.innerHTML = EVENT_INFO.highlights
      .map(
        (item) => `
        <div class="fun-item">
          <div class="fun-icon" aria-hidden="true">${getHighlightIconSvg(item.id)}</div>
          <div>
            <h3 class="fun-title has-ruby">${item.titleHtml}</h3>
            <p class="fun-desc has-ruby">${item.descHtml}</p>
          </div>
        </div>`
      )
      .join('');
  }

  const prizeGuide = document.getElementById('prizeGuideBody');
  if (prizeGuide) {
    prizeGuide.innerHTML = `
      <div class="prize-tier-list">
        <div class="prize-tier-item">
          <span class="prize-tier-badge is-highlight">はやいもの勝ち ${EVENT_INFO.prize.firstLimit}にん</span>
          <div class="prize-tier-text">${EVENT_INFO.prize.firstPrizeName}</div>
        </div>
        <div class="prize-tier-item">
          <span class="prize-tier-badge">${EVENT_INFO.prize.firstLimit + 1}にんめ〜</span>
          <div class="prize-tier-text">${EVENT_INFO.prize.secondPrizeName}（なくなりしだい おわり）</div>
        </div>
      </div>
      <p class="prize-note">
        もらえるばしょ：大仙公園 <strong>${EVENT_INFO.prize.redemptionPlace}</strong><br>
        ※ひとり 1かいまで。かぞく・きょうだいのぶんは、みぎうえの「だれが あそぶ？」から きりかえて みせてね。
      </p>`;
  }
}

/* --- Incremental View Renderers --- */
function syncMotionClass(): void {
  document.body.classList.toggle('reduce-motion', !isMotionAllowed());
}

function renderHeader(): void {
  syncMotionClass();
  document.body.classList.toggle('furigana-off', !state.furigana);

  const fBtn = document.getElementById('btnToggleFurigana');
  const fLbl = document.getElementById('furiganaBtnLabel');
  if (fBtn) fBtn.setAttribute('aria-pressed', String(state.furigana));
  if (fLbl) fLbl.textContent = state.furigana ? 'ふりがな ON' : 'ふりがな OFF';

  const player = getCurrentPlayer(state);
  const nameEl = document.getElementById('headerPlayerName');
  const avatarEl = document.getElementById('headerPlayerAvatar') as HTMLImageElement | null;
  if (nameEl) nameEl.textContent = player.name;
  if (avatarEl) avatarEl.dataset.colorIdx = String(player.colorIndex);

  const motionBtn = document.getElementById('btnToggleMotion') as HTMLButtonElement | null;
  const soundBtn = document.getElementById('btnToggleSound') as HTMLButtonElement | null;
  const hapticBtn = document.getElementById('btnToggleHaptic') as HTMLButtonElement | null;
  const motionLbl = document.getElementById('labelMotionState');
  const soundLbl = document.getElementById('labelSoundState');
  const hapticLbl = document.getElementById('labelHapticState');
  const hapticSupported = isHapticSupported();

  if (motionBtn) motionBtn.setAttribute('aria-pressed', String(state.motionEnabled));
  if (soundBtn) soundBtn.setAttribute('aria-pressed', String(state.soundEnabled));
  if (motionLbl) motionLbl.textContent = state.motionEnabled ? 'ON' : 'OFF';
  if (soundLbl) soundLbl.textContent = state.soundEnabled ? 'ON' : 'OFF';
  if (hapticBtn && hapticLbl) {
    if (hapticSupported) {
      hapticBtn.disabled = false;
      hapticBtn.setAttribute('aria-pressed', String(state.hapticEnabled));
      hapticLbl.textContent = state.hapticEnabled ? 'ON' : 'OFF';
    } else {
      hapticBtn.disabled = true;
      hapticBtn.setAttribute('aria-pressed', 'false');
      hapticLbl.textContent = '非対応端末';
    }
  }
}

function renderNavigationAndCta(): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const isComplete = count >= SPOTS.length;

  document.querySelectorAll<HTMLButtonElement>('.nav-item-btn').forEach((btn) => {
    btn.setAttribute('aria-selected', String(btn.dataset.tab === state.activeTab));
  });

  (['rally', 'map', 'voucher'] as AppTab[]).forEach((tab) => {
    document.getElementById(`panel-${tab}`)?.classList.toggle('is-active', state.activeTab === tab);
  });

  const navBadge = document.getElementById('navVoucherBadge');
  if (navBadge) {
    const showBadge = isComplete && !player.redeemed;
    navBadge.hidden = !showBadge;
    navBadge.classList.toggle('is-pulsing', showBadge);
  }

  const ctaBtn = document.getElementById('btnPrimaryCta');
  const ctaLabel = document.getElementById('primaryCtaLabel');
  if (ctaBtn && ctaLabel) {
    const goVoucher = isComplete && !player.redeemed && state.activeTab !== 'voucher';
    ctaLabel.textContent = goVoucher ? 'ごほうびを もらう！' : 'QRコードを よみとる';
    ctaBtn.classList.toggle('dads-btn-primary', goVoucher);
    ctaBtn.classList.toggle('dads-btn-vermilion', !goVoucher);
  }
}

function renderHeroProgress(highlightNewSegment = false): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const safeName = escapeHtml(player.name);
  const animateAllowed = isMotionAllowed();

  const img = document.getElementById('mascotDisplayImg') as HTMLImageElement | null;
  if (img) {
    const src = getMascotAssetForProgress(count, animateAllowed);
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
  }

  const countEl = document.getElementById('stampCountText');
  if (countEl) countEl.textContent = String(count);

  document.querySelectorAll<HTMLElement>('#progressSegments .progress-seg').forEach((seg, idx) => {
    const filled = idx < count;
    seg.classList.toggle('is-filled', filled);
    if (highlightNewSegment && idx === count - 1 && animateAllowed) {
      seg.classList.remove('is-just-filled');
      requestAnimationFrame(() => seg.classList.add('is-just-filled'));
    }
  });

  const speech = document.getElementById('mascotSpeechText');
  if (speech) {
    if (player.redeemed) {
      speech.innerHTML = `<strong>${safeName}</strong>、ごほうび ゲット おめでとうケロ！さいごの <ruby>総<rt>そう</rt></ruby><ruby>踊<rt>おど</rt></ruby>りも たのしもう！`;
    } else if (count === 0) {
      speech.innerHTML = `<strong>${safeName}</strong>、4つの スポットは どこから スタートしても OKケロ！`;
    } else if (count === 1) {
      speech.innerHTML = `やったね <strong>${safeName}</strong>！1つ め ゲットケロ！あと 3つ さがそう！`;
    } else if (count === 2) {
      speech.innerHTML = `ナイス！はんぶん あつまったケロ！<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>や キッチンカーも たのしんでね！`;
    } else if (count === 3) {
      speech.innerHTML = '<strong>リーチ！あと 1つ</strong>で コンプリートケロ！ごほうびまで もうすこし！';
    } else {
      speech.innerHTML =
        '<strong>4つ ぜんぶ あつめたよ！おめでとうケロ！</strong>よさこいブースで チケットを みせてね！';
    }
  }

  const badge = document.getElementById('prizeBadgePill');
  const stripText = document.getElementById('prizeStripText');
  if (badge && stripText) {
    if (state.prizeStatus === 'first10') {
      badge.textContent = 'ごほうび あり！';
      stripText.innerHTML = 'はやいもの勝ち10にん おかし／<span class="nowrap">うまいぼう2ほん！</span>';
    } else if (state.prizeStatus === 'few_left') {
      badge.textContent = 'のこりわずか';
      stripText.innerHTML = 'おかしセット まもなく終了・<span class="nowrap">うまいぼう2ほん！</span>';
    } else if (state.prizeStatus === 'umaibo') {
      badge.textContent = 'ごほうび あり！';
      stripText.textContent = '4つ あつめると「うまいぼう 2ほん」プレゼント！';
    } else {
      badge.textContent = 'おわりました';
      stripText.textContent = 'ごほうびは おわりました・きねんスタンプ かいさい中！';
    }
  }

  const celSlot = document.getElementById('completeCelebrationSlot');
  if (celSlot) {
    if (count >= SPOTS.length) {
      const base = import.meta.env.BASE_URL || './';
      celSlot.hidden = false;
      celSlot.innerHTML = `
        <div class="celebration-banner">
          <img class="celebration-bg-img" src="${base}assets/celebration-bg.webp" alt="" aria-hidden="true">
          <div class="celebration-inner">
            <img class="celebration-frog" src="${base}assets/frog-award.webp" alt="" width="62" height="62">
            <div class="celebration-copy">
              <div class="celebration-title">
                ${player.redeemed ? 'コンプリート＆ごほうび ゲット！' : '4つ ぜんぶ あつめたよ！おめでとう！'}
              </div>
              <div class="celebration-sub">
                ${player.redeemed ? 'あそんでくれて ありがとう！' : 'よさこいブースで ごほうびチケットを みせてね！'}
              </div>
            </div>
          </div>
        </div>`;
    } else {
      celSlot.hidden = true;
      celSlot.innerHTML = '';
    }
  }
}

function renderStampGrid(justStampedSpotId?: SpotId): void {
  const player = getCurrentPlayer(state);
  const grid = document.getElementById('stampGrid');
  if (!grid) return;

  const animateAllowed = isMotionAllowed();
  const fragment = document.createDocumentFragment();

  for (const sp of SPOTS) {
    const rec = player.stamps[sp.id];
    const isStamped = Boolean(rec);
    const animateThis = isStamped && justStampedSpotId === sp.id && animateAllowed;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `stamp-cell${isStamped ? ' is-stamped' : ''}`;
    btn.dataset.spotCard = sp.id;

    const cellTop = document.createElement('div');
    cellTop.className = 'cell-top';
    cellTop.innerHTML = `
      <span class="spot-num-pill">SPOT ${sp.num}</span>
      <span class="spot-status-tag">${isStamped ? 'ゲット！' : 'まだだよ'}</span>`;

    const stage = document.createElement('div');
    stage.className = 'seal-stage';

    if (isStamped) {
      stage.appendChild(createStampVisualElement(sp, { size: 'card', animate: animateThis }));
    } else {
      stage.innerHTML = `
        <div class="uncollected-box">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <span class="uncollected-text">ヒントをみる</span>
        </div>`;
    }

    const cellBottom = document.createElement('div');
    cellBottom.className = 'cell-bottom';
    cellBottom.innerHTML = `
      <span class="spot-name has-ruby">${sp.nameHtml}</span>
      <span class="cell-arrow" aria-hidden="true">▶</span>`;

    btn.append(cellTop, stage, cellBottom);
    btn.addEventListener('click', () => openSpotDetailModal(sp.id, false));
    fragment.appendChild(btn);

    if (animateThis) {
      playStampCardAnimation(btn, animateAllowed);
    }
  }

  grid.replaceChildren(fragment);
}

/* --- Venue Map Integration (Strict Contract) --- */
function syncMapView(): void {
  const parkContainer = document.getElementById('parkMapContainer');
  const cityContainer = document.getElementById('cityMapContainer');
  const btnPark = document.getElementById('btnShowParkMap');
  const btnCity = document.getElementById('btnShowCityMap');

  const isPark = state.activeMapMode === 'park';
  if (parkContainer) parkContainer.hidden = !isPark;
  if (cityContainer) cityContainer.hidden = isPark;
  if (btnPark) btnPark.classList.toggle('is-selected', isPark);
  if (btnCity) btnCity.classList.toggle('is-selected', !isPark);

  const player = getCurrentPlayer(state);
  const stampedSet = getStampedSpotIdSet(player);

  if (daisenMapMounted) {
    venueMap.updateDaisenStamps(stampedSet);
  }

  if (state.activeTab !== 'map') return;

  if (isPark) {
    const daisenHost = document.getElementById('daisenMapHost');
    if (daisenHost && !daisenMapMounted) {
      venueMap.mountDaisenMap(daisenHost, stampedSet, {
        onSelectSpot: (spotId) => openSpotDetailModal(spotId, false)
      });
      daisenMapMounted = true;
    }
  } else {
    const accessHost = document.getElementById('accessMapHost');
    if (accessHost && !accessMapMounted) {
      venueMap.mountAccessMap(accessHost);
      accessMapMounted = true;
    }
  }

  requestAnimationFrame(() => venueMap.invalidateSize());
}

/* --- Voucher View (With Child Accidental-Tap Prevention) --- */
function bindHoldToRedeem(
  chk: HTMLInputElement,
  btn: HTMLButtonElement,
  labelEl: HTMLElement,
  onConfirmed: () => void
): void {
  const HOLD_MS = 1400;
  let holdTimer: number | null = null;
  let completed = false;

  const resetHold = () => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
    btn.classList.remove('is-holding');
    if (!completed) {
      labelEl.textContent = 'ながおし（1.5びょう）で わたしました';
    }
  };

  chk.addEventListener('change', () => {
    btn.disabled = !chk.checked;
    if (!chk.checked) resetHold();
  });

  const startHold = () => {
    if (btn.disabled || completed) return;
    btn.classList.add('is-holding');
    labelEl.textContent = 'そのまま ながおし中…';
    holdTimer = window.setTimeout(() => {
      completed = true;
      btn.classList.remove('is-holding');
      onConfirmed();
    }, HOLD_MS);
  };

  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startHold();
  });
  btn.addEventListener('pointerup', resetHold);
  btn.addEventListener('pointerleave', resetHold);
  btn.addEventListener('pointercancel', resetHold);

  // Accessible keyboard fallback (2-step Enter/Space confirmation)
  let kbArmed = false;
  btn.addEventListener('keydown', (e) => {
    if (btn.disabled || completed) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!kbArmed) {
        kbArmed = true;
        labelEl.textContent = 'もういちど おすと かんりょうします';
      } else {
        completed = true;
        onConfirmed();
      }
    }
  });
}

function renderVoucher(): void {
  const player = getCurrentPlayer(state);
  const count = countPlayerStamps(player);
  const safeName = escapeHtml(player.name);
  const card = document.getElementById('voucherCard');
  const pill = document.getElementById('voucherStatusPill');
  const body = document.getElementById('voucherBodyContent');
  if (!card || !pill || !body) return;

  card.classList.remove('is-complete-shimmer');

  if (count < SPOTS.length) {
    card.classList.add('is-locked');
    pill.textContent = `あと${SPOTS.length - count}こ`;
    body.innerHTML = `
      <p class="voucher-lead">
        あと<strong>${SPOTS.length - count}つ</strong> スタンプを あつめると、<strong>${safeName}</strong>の ごほうびチケットが ひらくよ！
      </p>
      <button type="button" id="btnVoucherBackToRally" class="dads-btn dads-btn-outline">
        <span>スタンプちょうに もどる</span>
      </button>`;
    document.getElementById('btnVoucherBackToRally')?.addEventListener('click', () => {
      switchTab('rally');
    });
    return;
  }

  card.classList.remove('is-locked');

  if (player.redeemed) {
    pill.textContent = 'もらったよ！';
    const prizeLabel =
      player.redeemed.prizeType === 'umaibo'
        ? EVENT_INFO.prize.secondPrizeName
        : EVENT_INFO.prize.firstPrizeName;
    body.innerHTML = `
      <div class="voucher-redeemed-box">
        <div class="voucher-redeemed-title">★ ごほうび ゲット！ ★</div>
        <div class="voucher-redeemed-detail">${safeName}｜${prizeLabel}</div>
        <div class="voucher-redeemed-ticket tabular-nums">
          ばんごう：${player.redeemed.ticketNo}（${formatTimeHM(player.redeemed.redeemedAt)}）
        </div>
      </div>`;
    return;
  }

  if (state.prizeStatus === 'ended') {
    pill.textContent = 'コンプリート！';
    body.innerHTML = `
      <div class="voucher-ended-box">
        <div class="voucher-ended-title">祝・${safeName} 4つ ぜんぶ あつめたよ！</div>
        <p class="voucher-ended-desc">
          きょうの ごほうびは おわりましたが、コンプリートおめでとう！あそんでくれて ありがとう！
        </p>
      </div>`;
    return;
  }

  pill.textContent = 'もらえるよ！';
  if (isMotionAllowed()) {
    requestAnimationFrame(() => card.classList.add('is-complete-shimmer'));
  }

  const currentPrizeText =
    state.prizeStatus === 'umaibo'
      ? EVENT_INFO.prize.secondPrizeName
      : `${EVENT_INFO.prize.firstPrizeName}（はやいもの勝ち${EVENT_INFO.prize.firstLimit}にん）／${EVENT_INFO.prize.firstLimit + 1}にんめ〜 ${EVENT_INFO.prize.secondPrizeName}`;

  body.innerHTML = `
    <div class="voucher-owner-banner">
      <img src="${import.meta.env.BASE_URL || './'}assets/frog-award.webp" alt="" width="44" height="44">
      <div class="voucher-owner-copy">
        <div class="voucher-owner-name">${safeName} の ごほうびチケット</div>
        <div class="voucher-owner-prize">${currentPrizeText}</div>
      </div>
    </div>
    <p class="voucher-instruction">
      <strong>${EVENT_INFO.prize.redemptionPlace}</strong>の スタッフに この がめんを みせてね！
    </p>
    <p class="voucher-caution">
      ※したの スタッフかくにんは スタッフが おすよ。じぶんでは ひらかないでね！
    </p>
    <details class="staff-verify-accordion">
      <summary class="staff-verify-summary">スタッフのかたへ（おわたし確認）</summary>
      <div class="staff-verify-inner">
        <label class="dads-checkbox-label" for="chkStaffConfirm">
          <input type="checkbox" id="chkStaffConfirm">
          <span>【スタッフ確認】ごほうびを おわたししました</span>
        </label>
        <button type="button" id="btnCompleteRedeem" class="dads-btn dads-btn-primary hold-redeem-btn" disabled>
          <span class="hold-redeem-fill" aria-hidden="true"></span>
          <span id="holdRedeemLabel" class="hold-redeem-label">ながおし（1.5びょう）で わたしました</span>
        </button>
      </div>
    </details>`;

  const chk = document.getElementById('chkStaffConfirm') as HTMLInputElement | null;
  const btnRedeem = document.getElementById('btnCompleteRedeem') as HTMLButtonElement | null;
  const holdLbl = document.getElementById('holdRedeemLabel');
  if (chk && btnRedeem && holdLbl) {
    bindHoldToRedeem(chk, btnRedeem, holdLbl, () => {
      const rec = redeemCurrentPlayer(state);
      if (rec) {
        playStampSound(true, state.soundEnabled);
        triggerHaptic(HAPTIC_PATTERNS.redeem, isHapticAllowed());
        launchRichConfetti('complete', isMotionAllowed());
        renderNavigationAndCta();
        renderHeroProgress();
        renderVoucher();
        showToast(`${player.name}の ごほうび ゲット！おめでとう！`);
      }
    });
  }
}

function renderAllViews(justStampedSpotId?: SpotId): void {
  renderHeader();
  renderNavigationAndCta();
  renderHeroProgress(Boolean(justStampedSpotId));
  renderStampGrid(justStampedSpotId);
  renderVoucher();
  syncMapView();
}

function switchTab(tab: AppTab): void {
  state.activeTab = tab;
  renderNavigationAndCta();
  syncMapView();
  window.scrollTo({ top: 0, behavior: isMotionAllowed() ? 'smooth' : 'auto' });
}

/* --- Stamping Flow & Celebrations --- */
function triggerMascotHop(): void {
  const img = document.getElementById('mascotDisplayImg');
  if (!img || !isMotionAllowed()) return;
  img.classList.remove('is-popping');
  requestAnimationFrame(() => img.classList.add('is-popping'));
}

function initiateStampFlow(spot: SpotConfig, via: 'qr' | 'code' | 'nfc'): void {
  const player = getCurrentPlayer(state);
  if (player.stamps[spot.id]) {
    showToast(`${player.name}は「${spot.shortName}」を ゲットずみだよ！`);
    openSpotDetailModal(spot.id, false);
    return;
  }

  stampPress.open({
    spot,
    playerName: player.name,
    via,
    animateAllowed: isMotionAllowed(),
    soundEnabled: state.soundEnabled,
    hapticEnabled: isHapticAllowed(),
    onStamped: () => {
      awardStamp(spot.id, via);
    }
  });
}

function awardStamp(spotId: SpotId, via: StampRecord['via']): void {
  const spot = getSpotById(spotId);
  if (!spot) return;

  const { newlyStamped, totalCount, player } = stampSpot(state, spot.id, via);
  const animateAllowed = isMotionAllowed();

  if (newlyStamped) {
    const isComplete = totalCount >= SPOTS.length;
    renderAllViews(spot.id);
    triggerMascotHop();
    playStampSound(isComplete, state.soundEnabled);
    if (isComplete || via === 'staff' || via === 'family') {
      triggerHaptic(isComplete ? HAPTIC_PATTERNS.complete : HAPTIC_PATTERNS.stampImpact, isHapticAllowed());
    }
    launchRichConfetti(isComplete ? 'complete' : 'stamp', animateAllowed);

    if (isComplete) {
      triggerCompleteCardShimmer(document.getElementById('stampGrid'), animateAllowed);
    }

    showToast(
      isComplete
        ? `やったー！${player.name}が 4つ ぜんぶ あつめたよ！`
        : `${player.name}に「${spot.shortName}」スタンプを おしたよ！（${totalCount}/4）`
    );
    openSpotDetailModal(spot.id, true);
  } else {
    showToast(`${player.name}は「${spot.shortName}」を ゲットずみだよ！`);
    openSpotDetailModal(spot.id, false);
  }
}

/* --- Spot Detail Modal --- */
function openSpotDetailModal(spotId: SpotId, justStamped: boolean): void {
  const spot = getSpotById(spotId);
  if (!spot) return;
  const player = getCurrentPlayer(state);
  const rec = player.stamps[spot.id];
  const isStamped = Boolean(rec);
  const count = countPlayerStamps(player);

  const title = document.getElementById('spotModalTitle');
  const body = document.getElementById('spotModalBody');
  if (!title || !body) return;

  title.textContent = `SPOT ${spot.num}｜${spot.shortName}`;
  body.replaceChildren();

  if (justStamped) {
    const congrats = document.createElement('div');
    congrats.className = 'spot-modal-congrats';
    congrats.textContent = `${player.name}に スタンプを おしたよ！（${count} / ${SPOTS.length}）`;
    body.appendChild(congrats);
  }

  if (isStamped && rec) {
    const stampBox = document.createElement('div');
    stampBox.className = 'spot-modal-stamp-box';
    stampBox.appendChild(
      createStampVisualElement(spot, {
        size: 'modal',
        animate: justStamped && isMotionAllowed()
      })
    );
    const timeEl = document.createElement('div');
    timeEl.className = 'spot-modal-time tabular-nums';
    timeEl.textContent = `${formatTimeHM(rec.stampedAt)} ゲットずみ！`;
    stampBox.appendChild(timeEl);
    body.appendChild(stampBox);

    const unstampedOthers = state.players.filter((p) => !p.stamps[spot.id]);
    if (unstampedOthers.length > 0) {
      const siblingBox = document.createElement('div');
      siblingBox.className = 'spot-modal-box';
      siblingBox.innerHTML = `
        <div class="spot-modal-sibling-prompt">いっしょにいる みんなにも おす？</div>
        <button type="button" id="btnStampAllSiblings" class="dads-btn dads-btn-primary dads-btn--compact">
          <span>みんな（あと${unstampedOthers.length}にん）にも まとめておす</span>
        </button>`;
      body.appendChild(siblingBox);
    }
  } else {
    const hintBox = document.createElement('div');
    hintBox.className = 'spot-modal-box';
    hintBox.innerHTML = `
      <div class="spot-modal-box-title">ばしょの ヒント</div>
      <p class="spot-modal-box-text has-ruby">${spot.hintHtml}</p>`;
    body.appendChild(hintBox);
  }

  const descEl = document.createElement('p');
  descEl.className = 'spot-modal-desc has-ruby';
  descEl.innerHTML = spot.descHtml;
  body.appendChild(descEl);

  const actions = document.createElement('div');
  actions.className = 'spot-modal-actions';

  if (!isStamped) {
    actions.innerHTML = `
      <button type="button" id="btnModalScanNow" class="dads-btn dads-btn-vermilion">
        <span>QRコードを よみとる</span>
      </button>
      <button type="button" id="btnModalCodeNow" class="dads-btn dads-btn-primary dads-btn--compact">
        <span>4けたの すうじを いれる</span>
      </button>
      <button type="button" id="btnModalJumpMap" class="dads-btn dads-btn-outline dads-btn--compact">
        <span>マップで ばしょを みる</span>
      </button>`;
  } else if (count >= SPOTS.length && !player.redeemed) {
    actions.innerHTML = `
      <button type="button" id="btnModalGoVoucher" class="dads-btn dads-btn-primary">
        <span>ごほうびを もらいにいこう！</span>
      </button>`;
  } else {
    const nextUncollected = SPOTS.find((s) => !player.stamps[s.id]);
    actions.innerHTML = `
      ${
        nextUncollected
          ? `<button type="button" id="btnModalNextSpot" class="dads-btn dads-btn-primary dads-btn--compact">
              <span>つぎは「${escapeHtml(nextUncollected.shortName)}」を さがそう！</span>
            </button>`
          : ''
      }
      <button type="button" id="btnModalCloseDone" class="dads-btn dads-btn-outline dads-btn--compact">
        <span>スタンプちょうに もどる</span>
      </button>`;
  }

  body.appendChild(actions);
  openModal('spotModal');

  document.getElementById('btnStampAllSiblings')?.addEventListener('click', () => {
    const updated = stampAllSiblingsForSpot(state, spot.id);
    if (updated > 0) {
      launchRichConfetti('stamp', isMotionAllowed());
      renderAllViews();
      openSpotDetailModal(spot.id, false);
      showToast(`みんなの スタンプちょうに「${spot.shortName}」を おしたよ！`);
    }
  });

  document.getElementById('btnModalScanNow')?.addEventListener('click', () => {
    closeModal('spotModal', false);
    openScannerModal(false, spot.id);
  });

  document.getElementById('btnModalCodeNow')?.addEventListener('click', () => {
    closeModal('spotModal', false);
    openScannerModal(true, spot.id);
  });

  document.getElementById('btnModalJumpMap')?.addEventListener('click', () => {
    closeModal('spotModal');
    state.activeMapMode = 'park';
    switchTab('map');
  });

  document.getElementById('btnModalGoVoucher')?.addEventListener('click', () => {
    closeModal('spotModal');
    switchTab('voucher');
  });

  document.getElementById('btnModalNextSpot')?.addEventListener('click', () => {
    const nextUncollected = SPOTS.find((s) => !player.stamps[s.id]);
    if (nextUncollected) {
      openSpotDetailModal(nextUncollected.id, false);
    }
  });

  document.getElementById('btnModalCloseDone')?.addEventListener('click', () => closeModal('spotModal'));
}

/* --- Sibling / Family Switcher Modal --- */
function resetPendingDelete(): void {
  pendingDeleteIdx = null;
  if (pendingDeleteTimer !== null) {
    window.clearTimeout(pendingDeleteTimer);
    pendingDeleteTimer = null;
  }
}

function renderPlayersEditList(): void {
  const list = document.getElementById('playersEditList');
  const btnAdd = document.getElementById('btnModalAddPlayer');
  if (!list) return;

  const base = import.meta.env.BASE_URL || './';
  list.innerHTML = state.players
    .map((p, idx) => {
      const cnt = countPlayerStamps(p);
      const isCur = idx === state.currentPlayerIndex;
      const isConfirming = pendingDeleteIdx === idx;
      return `
        <div class="player-row${isCur ? ' is-current' : ''}">
          <button type="button" class="player-avatar-btn" data-select-player="${idx}" aria-label="${escapeHtml(p.name)}に きりかえる">
            <img class="player-avatar-dot" src="${base}assets/frog-mascot.webp" alt="" width="32" height="32" data-color-idx="${p.colorIndex}">
          </button>
          <input type="text" class="dads-input player-name-input" data-player-name-idx="${idx}" value="${escapeHtml(p.name)}" maxlength="12" placeholder="なまえ" aria-label="${idx + 1}にんめの なまえ">
          <button type="button" class="player-select-btn${isCur ? ' is-current' : ''}" data-select-player="${idx}">
            ${isCur ? `あそび中 ${cnt}/4` : `かえる ${cnt}/4`}
          </button>
          ${
            state.players.length > 1
              ? `<button type="button" class="player-remove-btn${isConfirming ? ' is-confirming' : ''}" data-remove-player="${idx}">
                  ${isConfirming ? 'ほんとうに けす？' : 'けす'}
                </button>`
              : ''
          }
        </div>`;
    })
    .join('');

  if (btnAdd) {
    btnAdd.hidden = state.players.length >= 5;
  }

  list.querySelectorAll<HTMLButtonElement>('[data-select-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      resetPendingDelete();
      state.currentPlayerIndex = Number(btn.dataset.selectPlayer) || 0;
      persistState(state);
      renderAllViews();
      renderPlayersEditList();
    });
  });

  list.querySelectorAll<HTMLInputElement>('[data-player-name-idx]').forEach((inp) => {
    const commitName = (immediate: boolean) => {
      const i = Number(inp.dataset.playerNameIdx);
      if (!state.players[i]) return;
      state.players[i].name = inp.value.trim() || DEFAULT_PLAYER_NAMES[i] || `${i + 1}にんめ`;
      renderHeader();
      renderHeroProgress();
      renderVoucher();
      if (nameSaveTimer !== null) window.clearTimeout(nameSaveTimer);
      if (immediate) {
        persistState(state);
      } else {
        nameSaveTimer = window.setTimeout(() => persistState(state), 250);
      }
    };

    inp.addEventListener('input', () => commitName(false));
    inp.addEventListener('change', () => commitName(true));
  });

  list.querySelectorAll<HTMLButtonElement>('[data-remove-player]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.dataset.removePlayer);
      if (state.players.length <= 1) return;

      if (pendingDeleteIdx !== i) {
        resetPendingDelete();
        pendingDeleteIdx = i;
        renderPlayersEditList();
        pendingDeleteTimer = window.setTimeout(() => {
          resetPendingDelete();
          renderPlayersEditList();
        }, 4000);
        return;
      }

      resetPendingDelete();
      state.players.splice(i, 1);
      if (state.currentPlayerIndex >= state.players.length) {
        state.currentPlayerIndex = state.players.length - 1;
      }
      persistState(state);
      renderAllViews();
      renderPlayersEditList();
    });
  });
}

/* --- QR Scanner Modal (1-Step Lock-On, Spot Mismatch Check & Web NFC) --- */
function hideScannerMismatch(): void {
  const box = document.getElementById('scannerMismatchBox');
  if (box) {
    box.hidden = true;
    box.innerHTML = '';
  }
}

function showScannerMismatch(
  detected: SpotConfig,
  expected: SpotConfig,
  via: 'qr' | 'code' | 'nfc'
): void {
  const box = document.getElementById('scannerMismatchBox');
  if (!box) return;

  triggerHaptic(HAPTIC_PATTERNS.mismatch, isHapticAllowed());
  box.hidden = false;
  box.innerHTML = `
    <div class="scanner-mismatch-card__badge">スポットが ちがうよ〜！</div>
    <p class="scanner-mismatch-card__desc">
      よみこんだのは <strong>SPOT ${escapeHtml(detected.num)}「${escapeHtml(detected.shortName)}」</strong> だよ！<br>
      いま えらんでいる「${escapeHtml(expected.shortName)}」とは べつの ばしょみたい。
    </p>
    <div class="scanner-mismatch-card__actions">
      <button type="button" id="btnMismatchStampDetected" class="dads-btn dads-btn-primary dads-btn--compact">
        <span>このまま「${escapeHtml(detected.shortName)}」をおす</span>
      </button>
      <button type="button" id="btnMismatchRetryExpected" class="dads-btn dads-btn-outline dads-btn--compact">
        <span>もういちど「${escapeHtml(expected.shortName)}」をよみとる</span>
      </button>
    </div>`;

  document.getElementById('btnMismatchStampDetected')?.addEventListener('click', () => {
    hideScannerMismatch();
    closeModal('scannerModal');
    initiateStampFlow(detected, via);
  });

  document.getElementById('btnMismatchRetryExpected')?.addEventListener('click', () => {
    hideScannerMismatch();
    const passInp = document.getElementById('passcodeInput') as HTMLInputElement | null;
    if (passInp) passInp.value = '';
    const fb = document.getElementById('scannerFeedbackMsg');
    if (fb) fb.textContent = '';
    scanner.start(expected.id);
  });
}

const scanner = createScannerController({
  modalEl: document.getElementById('scannerModal')!,
  stageEl: document.getElementById('scannerStage')!,
  videoEl: document.getElementById('qrHiddenVideo') as HTMLVideoElement,
  canvasEl: document.getElementById('qrLiveCanvas') as HTMLCanvasElement,
  statusEl: document.getElementById('cameraStatusOverlay')!,
  feedbackEl: document.getElementById('scannerFeedbackMsg')!,
  lockOverlayEl: document.getElementById('scannerLockOverlay'),
  lockPillEl: document.getElementById('scannerLockPill'),
  lockLabelEl: document.getElementById('scannerLockLabel'),
  onLockOnStart: () => {
    triggerHaptic(HAPTIC_PATTERNS.pressTick, isHapticAllowed());
  },
  onLockOnVerified: () => {
    playLockOnSound(state.soundEnabled);
    triggerHaptic(HAPTIC_PATTERNS.lockOn, isHapticAllowed());
  },
  onMismatch: (detected, expected, via) => {
    showScannerMismatch(detected, expected, via);
  },
  onDetected: (spot, via) => {
    hideScannerMismatch();
    closeModal('scannerModal');
    initiateStampFlow(spot, via);
  }
});

function openScannerModal(focusCodeInput = false, expectedSpotId: SpotId | null = null): void {
  stopConfetti();
  scannerExpectedSpotId = expectedSpotId;
  hideScannerMismatch();

  const targetBanner = document.getElementById('scannerTargetBanner');
  if (targetBanner) {
    const expectedSpot = expectedSpotId ? getSpotById(expectedSpotId) : undefined;
    if (expectedSpot) {
      targetBanner.hidden = false;
      targetBanner.textContent = `SPOT ${expectedSpot.num}「${expectedSpot.shortName}」の QR・ばんごうを よみとってね！`;
    } else {
      targetBanner.hidden = true;
      targetBanner.textContent = '';
    }
  }

  const passInp = document.getElementById('passcodeInput') as HTMLInputElement | null;
  if (passInp) passInp.value = '';
  const fb = document.getElementById('scannerFeedbackMsg');
  if (fb) fb.textContent = '';

  openModal('scannerModal');
  scanner.start(expectedSpotId);
  if (focusCodeInput && passInp) {
    requestAnimationFrame(() => passInp.focus());
  }
}

/* --- Staff Console Modal (Lazy Dynamic Import) --- */
async function openStaffConsoleModal(): Promise<void> {
  const modal = document.getElementById('staffModal');
  const posterGrid = document.getElementById('qrPosterGrid');
  const printSheet = document.getElementById('printPosterSheet');
  if (!modal || !posterGrid) return;

  const staffMod = await import('./components/staffConsole');
  await staffMod.renderStaffQrPosters(posterGrid, printSheet);
  staffMod.bindStaffConsoleEvents({
    container: modal,
    currentPrizeStatus: state.prizeStatus,
    onStampSpot: (spotId) => {
      closeModal('staffModal');
      state.activeTab = 'rally';
      awardStamp(spotId, 'staff');
    },
    onCompleteAll: () => {
      const player = getCurrentPlayer(state);
      const nowIso = new Date().toISOString();
      SPOTS.forEach((sp) => {
        if (!player.stamps[sp.id]) player.stamps[sp.id] = { stampedAt: nowIso, via: 'staff' };
      });
      player.redeemed = null;
      const lastSpotId = SPOTS[SPOTS.length - 1].id;
      persistState(state);
      closeModal('staffModal');
      state.activeTab = 'rally';
      playStampSound(true, state.soundEnabled);
      triggerHaptic(HAPTIC_PATTERNS.complete, isHapticAllowed());
      launchRichConfetti('complete', isMotionAllowed());
      renderAllViews(lastSpotId);
      triggerCompleteCardShimmer(document.getElementById('stampGrid'), isMotionAllowed());
      showToast(`${player.name}を 4つコンプリートにしました！`);
    },
    onResetCurrent: () => {
      const player = getCurrentPlayer(state);
      player.stamps = createBlankStamps();
      player.redeemed = null;
      persistState(state);
      closeModal('staffModal');
      renderAllViews();
      showToast(`${player.name}の スタンプちょうを リセットしました。`);
    },
    onPrizeStatusChange: (nextStatus: PrizeStatusMode) => {
      state.prizeStatus = nextStatus;
      persistState(state);
      renderHeroProgress();
      renderVoucher();
      showToast('ごほうびの 在庫ステータスを 更新しました。');
    }
  });
  openModal('staffModal');
}

/* --- Event Bindings --- */
function bindEvents(): void {
  document.getElementById('btnToggleFurigana')?.addEventListener('click', () => {
    state.furigana = !state.furigana;
    persistState(state);
    renderHeader();
  });

  document.getElementById('btnOpenSettings')?.addEventListener('click', () => {
    const pwaHost = document.getElementById('pwaSettingsHost');
    if (pwaHost) pwaInstall.renderIntoSettings(pwaHost);
    openModal('settingsModal');
  });
  document
    .getElementById('btnCloseSettingsModal')
    ?.addEventListener('click', () => closeModal('settingsModal'));

  document.getElementById('btnToggleMotion')?.addEventListener('click', () => {
    state.motionEnabled = !state.motionEnabled;
    persistState(state);
    renderHeader();
    renderHeroProgress();
  });

  document.getElementById('btnToggleSound')?.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    persistState(state);
    renderHeader();
    if (state.soundEnabled) playStampSound(false, true);
  });

  document.getElementById('btnToggleHaptic')?.addEventListener('click', () => {
    state.hapticEnabled = !state.hapticEnabled;
    persistState(state);
    renderHeader();
    if (state.hapticEnabled) triggerHaptic(HAPTIC_PATTERNS.tap, true);
  });

  document.getElementById('btnReplayOpening')?.addEventListener('click', () => {
    closeModal('settingsModal', false);
    void playOpeningSplash({ animateAllowed: isMotionAllowed(), force: true });
  });

  document.getElementById('btnOpenPlayers')?.addEventListener('click', () => {
    resetPendingDelete();
    renderPlayersEditList();
    openModal('playersModal');
  });
  document
    .getElementById('btnClosePlayersModal')
    ?.addEventListener('click', () => closeModal('playersModal'));
  document
    .getElementById('btnSavePlayersDone')
    ?.addEventListener('click', () => closeModal('playersModal'));

  document.getElementById('btnModalAddPlayer')?.addEventListener('click', () => {
    if (state.players.length >= 5) return;
    resetPendingDelete();
    const idx = state.players.length;
    state.players.push(createNewPlayer(idx, DEFAULT_PLAYER_NAMES[idx]));
    state.currentPlayerIndex = idx;
    persistState(state);
    renderAllViews();
    renderPlayersEditList();
  });

  document.getElementById('btnMascotCheer')?.addEventListener('click', () => {
    triggerMascotHop();
    triggerHaptic(HAPTIC_PATTERNS.tap, isHapticAllowed());
    const sp = document.getElementById('mascotSpeechText');
    if (sp) {
      sp.innerHTML = CHEER_MESSAGES[state.cheerIdx % CHEER_MESSAGES.length];
      state.cheerIdx += 1;
    }
  });

  document.getElementById('btnPrizeStrip')?.addEventListener('click', () => {
    switchTab('voucher');
  });

  document.querySelectorAll<HTMLButtonElement>('.nav-item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab as AppTab | undefined;
      if (tab) switchTab(tab);
    });
  });

  document.getElementById('btnPrimaryCta')?.addEventListener('click', () => {
    const player = getCurrentPlayer(state);
    const isComplete = countPlayerStamps(player) >= SPOTS.length;
    if (isComplete && !player.redeemed && state.activeTab !== 'voucher') {
      switchTab('voucher');
    } else {
      openScannerModal(false);
    }
  });

  document.getElementById('btnShowParkMap')?.addEventListener('click', () => {
    state.activeMapMode = 'park';
    syncMapView();
  });
  document.getElementById('btnShowCityMap')?.addEventListener('click', () => {
    state.activeMapMode = 'city';
    syncMapView();
  });

  document
    .getElementById('btnCloseScanner')
    ?.addEventListener('click', () => closeModal('scannerModal'));
  document
    .getElementById('btnCloseSpotModal')
    ?.addEventListener('click', () => closeModal('spotModal'));

  document.getElementById('qrFileInput')?.addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) scanner.decodeFile(file);
    input.value = '';
  });

  document.getElementById('passcodeForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('passcodeInput') as HTMLInputElement | null;
    const fb = document.getElementById('scannerFeedbackMsg');
    const matched = resolveSpotFromInput(inp?.value ?? '');
    if (matched) {
      const expectedSpot = scannerExpectedSpotId ? getSpotById(scannerExpectedSpotId) : undefined;
      if (expectedSpot && matched.id !== expectedSpot.id) {
        if (fb) fb.textContent = '';
        scanner.stop();
        showScannerMismatch(matched, expectedSpot, 'code');
        return;
      }
      hideScannerMismatch();
      closeModal('scannerModal');
      initiateStampFlow(matched, 'code');
    } else if (fb) {
      fb.textContent = 'ばんごうが ちがうみたい。ポスターの 4けたの すうじを もういちど みてね！';
    }
  });

  // Hidden Staff Menu Trigger (Footer link OR 5-tap on edition pill)
  const openStaffAuth = () => {
    const inp = document.getElementById('staffPasswordInput') as HTMLInputElement | null;
    const err = document.getElementById('staffAuthError');
    if (inp) inp.value = '';
    if (err) err.textContent = '';
    openModal('staffAuthModal');
  };

  document.getElementById('btnStaffLoginTrigger')?.addEventListener('click', openStaffAuth);

  let tapCount = 0;
  let tapTimer: number | null = null;
  document.getElementById('secretEditionBadge')?.addEventListener('click', () => {
    tapCount += 1;
    if (tapTimer !== null) window.clearTimeout(tapTimer);
    tapTimer = window.setTimeout(() => {
      tapCount = 0;
    }, 1600);
    if (tapCount >= 5) {
      tapCount = 0;
      openStaffAuth();
    }
  });

  document
    .getElementById('btnCloseStaffAuth')
    ?.addEventListener('click', () => closeModal('staffAuthModal'));
  document
    .getElementById('btnCloseStaffModal')
    ?.addEventListener('click', () => closeModal('staffModal'));

  document.getElementById('staffAuthForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('staffPasswordInput') as HTMLInputElement | null;
    const err = document.getElementById('staffAuthError');
    const pw = (inp?.value ?? '').trim().toLowerCase();
    if (getStaffPasscodes().includes(pw)) {
      closeModal('staffAuthModal', false);
      void openStaffConsoleModal();
    } else if (err) {
      err.textContent = 'パスコードが正しくありません。';
    }
  });

  // Backdrop click & Focus trap / Escape key
  MODAL_IDS.forEach((mId) => {
    document.getElementById(mId)?.addEventListener('click', (ev) => {
      if (ev.target === ev.currentTarget) closeModal(mId);
    });
  });

  document.addEventListener('keydown', handleModalFocusTrap);
  window.addEventListener('pointerdown', unlockAudioContext, { once: true, passive: true });
  window.addEventListener('keydown', unlockAudioContext, { once: true });
}

function checkUrlAutoStamp(): boolean {
  try {
    const query = `${window.location.search || ''}&${window.location.hash || ''}`;
    const matched = resolveSpotFromInput(query);
    if (matched) {
      const via: 'qr' | 'nfc' = /[?&#]via=nfc(?:[&#]|$)/i.test(query) ? 'nfc' : 'qr';
      state.activeTab = 'rally';
      window.history?.replaceState?.({}, document.title, window.location.pathname);
      initiateStampFlow(matched, via);
      return true;
    }
  } catch {
    // Ignore history API error
  }
  return false;
}

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    const base = import.meta.env.BASE_URL || './';
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
    });
  }
}

/* --- Bootstrap (Race-Condition Free: Hydrate BEFORE URL Auto-Stamp) --- */
async function bootstrap(): Promise<void> {
  renderStaticEventData();
  bindEvents();
  pwaInstall.init();
  await initializePersistedState(state);
  renderAllViews();
  const pwaBannerHost = document.getElementById('pwaTopBannerHost');
  if (pwaBannerHost) pwaInstall.renderTopBanner(pwaBannerHost);
  const hasUrlSpot = checkUrlAutoStamp();
  if (shouldPlayOpening(hasUrlSpot, isMotionAllowed())) {
    void playOpeningSplash({ animateAllowed: isMotionAllowed() });
  } else {
    document.documentElement.classList.remove('is-boot-splash');
  }
  registerServiceWorker();
}

void bootstrap();
