import type { SpotConfig } from '../config/eventData';
import { escapeHtml, HAPTIC_PATTERNS, playPressTickSound, triggerHaptic } from './celebration';
import { createStampVisualElement } from './stampVisual';

export interface StampPressOpenOptions {
  spot: SpotConfig;
  playerName: string;
  via: 'qr' | 'code' | 'nfc';
  animateAllowed: boolean;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  onStamped: () => void;
  onCancel?: () => void;
}

export interface StampPressController {
  open: (options: StampPressOpenOptions) => void;
  close: () => void;
  isOpen: () => boolean;
}

const SLIDE_COMMIT_THRESHOLD = 0.85;
const HOLD_DURATION_MS = 750;
const COMMIT_DISPLAY_MS = 700;
const MILESTONES = [0.25, 0.5, 0.75] as const;

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getViaLabel(via: 'qr' | 'code' | 'nfc'): string {
  if (via === 'nfc') return 'NFCタッチ';
  if (via === 'code') return '4けた番号';
  return 'QRスキャン';
}

function buildFrogStampHandleSvg(): string {
  return (
    '<svg class="stamp-press-handle__svg" viewBox="0 0 96 86" width="96" height="86" aria-hidden="true">' +
    // Wooden grip knob
    '<path d="M36 24 C34 11 40 4 48 4 C56 4 62 11 60 24 L57 38 L39 38 Z" fill="#C98A4B" stroke="#1A1A1C" stroke-width="2.6" stroke-linejoin="round"/>' +
    '<ellipse cx="48" cy="11" rx="9" ry="4.5" fill="#E3B178" opacity="0.75"/>' +
    // Wooden collar & body
    '<rect x="18" y="36" width="60" height="24" rx="8" fill="#DFAA6E" stroke="#1A1A1C" stroke-width="2.6"/>' +
    '<rect x="22" y="40" width="52" height="6" rx="3" fill="#F2CE9D" opacity="0.7"/>' +
    // Cute frog emblem on stamp body
    '<circle cx="40" cy="48" r="5" fill="#BCCD5D" stroke="#1A1A1C" stroke-width="1.8"/>' +
    '<circle cx="56" cy="48" r="5" fill="#BCCD5D" stroke="#1A1A1C" stroke-width="1.8"/>' +
    '<circle cx="40" cy="48" r="1.8" fill="#1A1A1C"/>' +
    '<circle cx="56" cy="48" r="1.8" fill="#1A1A1C"/>' +
    '<path d="M43 54 Q48 58 53 54" fill="none" stroke="#1A1A1C" stroke-width="2" stroke-linecap="round"/>' +
    // Rubber ink pad base (tinted with spot ink color via CSS variable)
    '<rect x="13" y="60" width="70" height="12" rx="4" fill="#2D4B22" stroke="#1A1A1C" stroke-width="2.4"/>' +
    '<rect class="stamp-press-handle__inkpad" x="17" y="70" width="62" height="10" rx="4" stroke="#1A1A1C" stroke-width="2.2"/>' +
    '</svg>'
  );
}

export function createStampPressController(container: HTMLElement): StampPressController {
  // Remove any stale instance in the same container
  const existing = container.querySelector('#stampPressModal');
  if (existing) existing.remove();

  const modalEl = document.createElement('div');
  modalEl.id = 'stampPressModal';
  modalEl.className = 'modal-backdrop stamp-press-backdrop';
  modalEl.setAttribute('role', 'dialog');
  modalEl.setAttribute('aria-modal', 'true');
  modalEl.setAttribute('aria-labelledby', 'stampPressTitle');
  modalEl.setAttribute('aria-hidden', 'true');

  modalEl.innerHTML = `
    <div class="modal-sheet stamp-press-sheet">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="stamp-press-head">
        <div class="stamp-press-badge-row">
          <div class="stamp-press-badges">
            <span class="stamp-press-found-badge">スポット はっけん！</span>
            <span class="stamp-press-spot-chip" id="stampPressSpotChip"></span>
          </div>
          <button type="button" class="close-btn stamp-press-close" id="btnCloseStampPress" aria-label="とじる">
            <span aria-hidden="true">✕</span>
            <span>とじる</span>
          </button>
        </div>
        <h2 class="stamp-press-title" id="stampPressTitle"></h2>
        <p class="stamp-press-guide" id="stampPressGuide">
          したに スライド または ながおしで スタンプを おそう！
        </p>
      </div>

      <div class="stamp-press-stage" id="stampPressStage">
        <div class="stamp-press-track" id="stampPressTrack">
          <div class="stamp-press-rail" aria-hidden="true">
            <div class="stamp-press-rail-fill"></div>
          </div>

          <div class="stamp-press-arrows" aria-hidden="true">
            <span class="stamp-press-arrow">▼</span>
            <span class="stamp-press-arrow">▼</span>
            <span class="stamp-press-arrow">▼</span>
          </div>

          <div
            class="stamp-press-handle"
            id="stampPressHandle"
            role="slider"
            tabindex="0"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow="0"
            aria-label="かえるはんこを したに スライドして スタンプを おす"
          >
            <span class="stamp-press-aura" aria-hidden="true"></span>
            ${buildFrogStampHandleSvg()}
            <span class="stamp-press-handle__label">したに ひっぱる</span>
          </div>

          <button
            type="button"
            class="stamp-press-target"
            id="stampPressTarget"
            aria-label="ここを ながおしして スタンプを おす"
          >
            <span class="stamp-press-target-fill" aria-hidden="true"></span>
            <span class="stamp-press-ripple" aria-hidden="true"></span>
            <span class="stamp-press-target__prompt">
              <span class="stamp-press-target__spot" id="stampPressTargetSpot"></span>
              <span class="stamp-press-target__hint" id="stampPressTargetHint">ここにおす！<br>（ながおしOK）</span>
            </span>
            <span class="stamp-press-result" id="stampPressResult"></span>
          </button>
        </div>

        <div class="stamp-press-meter-wrap">
          <div class="stamp-press-meter" aria-hidden="true">
            <div class="stamp-press-meter-fill" id="stampPressMeterFill"></div>
          </div>
          <p class="stamp-press-status" id="stampPressStatus" aria-live="polite">
            はんこを したまで ぐーっと おしこもう！
          </p>
        </div>

        <div class="stamp-press-actions">
          <button type="button" class="stamp-press-hold-btn" id="btnStampPressHold">
            <span class="stamp-press-hold-btn__fill" aria-hidden="true"></span>
            <span class="stamp-press-hold-btn__text" id="stampPressHoldText">
              ぎゅーっと ながおしで おす
            </span>
          </button>
        </div>
      </div>
    </div>
  `;

  container.appendChild(modalEl);

  const sheetEl = modalEl.querySelector<HTMLElement>('.stamp-press-sheet')!;
  const spotChipEl = modalEl.querySelector<HTMLElement>('#stampPressSpotChip')!;
  const titleEl = modalEl.querySelector<HTMLElement>('#stampPressTitle')!;
  const guideEl = modalEl.querySelector<HTMLElement>('#stampPressGuide')!;
  const stageEl = modalEl.querySelector<HTMLElement>('#stampPressStage')!;
  const trackEl = modalEl.querySelector<HTMLElement>('#stampPressTrack')!;
  const handleEl = modalEl.querySelector<HTMLElement>('#stampPressHandle')!;
  const targetEl = modalEl.querySelector<HTMLButtonElement>('#stampPressTarget')!;
  const targetSpotEl = modalEl.querySelector<HTMLElement>('#stampPressTargetSpot')!;
  const targetHintEl = modalEl.querySelector<HTMLElement>('#stampPressTargetHint')!;
  const resultEl = modalEl.querySelector<HTMLElement>('#stampPressResult')!;
  const statusEl = modalEl.querySelector<HTMLElement>('#stampPressStatus')!;
  const closeBtn = modalEl.querySelector<HTMLButtonElement>('#btnCloseStampPress')!;
  const holdBtn = modalEl.querySelector<HTMLButtonElement>('#btnStampPressHold')!;
  const holdTextEl = modalEl.querySelector<HTMLElement>('#stampPressHoldText')!;

  let currentOpts: StampPressOpenOptions | null = null;
  let openFlag = false;
  let committed = false;
  let currentProgress = 0;
  let lastMilestoneIdx = -1;
  let previousActiveEl: HTMLElement | null = null;

  // Drag state
  let activeDragPointerId: number | null = null;
  let dragStartY = 0;
  let dragMaxTravel = 120;

  // Long-press state
  let holdRafId: number | null = null;
  let holdStartTime = 0;
  let isHolding = false;

  // Commit timer
  let commitTimer: number | null = null;

  const updateTravelMetric = () => {
    const trackRect = trackEl.getBoundingClientRect();
    const handleRect = handleEl.getBoundingClientRect();
    const targetRect = targetEl.getBoundingClientRect();
    if (trackRect.height > 0 && handleRect.height > 0 && targetRect.height > 0) {
      // Distance from handle's resting center to target's center
      const handleCenterRest = handleEl.offsetTop + handleRect.height / 2;
      const targetCenter = targetEl.offsetTop + targetRect.height / 2;
      dragMaxTravel = Math.max(84, targetCenter - handleCenterRest);
      stageEl.style.setProperty('--press-travel', `${Math.round(dragMaxTravel)}px`);
    }
  };

  const setProgress = (nextProgress: number, emitFeedback: boolean) => {
    const clamped = Math.max(0, Math.min(1, nextProgress));
    currentProgress = clamped;
    stageEl.style.setProperty('--press-progress', clamped.toFixed(4));
    handleEl.setAttribute('aria-valuenow', String(Math.round(clamped * 100)));

    if (!emitFeedback || !currentOpts || committed) return;

    let reachedIdx = -1;
    for (let i = 0; i < MILESTONES.length; i += 1) {
      if (clamped >= MILESTONES[i]) reachedIdx = i;
    }

    if (reachedIdx > lastMilestoneIdx) {
      lastMilestoneIdx = reachedIdx;
      playPressTickSound(clamped, currentOpts.soundEnabled);
      triggerHaptic(reachedIdx >= 1 ? HAPTIC_PATTERNS.pressHalf : HAPTIC_PATTERNS.pressTick, currentOpts.hapticEnabled);
    }

    if (clamped >= 0.7) {
      statusEl.textContent = 'もうすこし！ぐーっと おしこんで！';
    } else if (clamped >= 0.25) {
      statusEl.textContent = 'いいかんじ！そのまま ぎゅーっと！';
    }
  };

  const cancelHold = () => {
    if (holdRafId !== null) {
      cancelAnimationFrame(holdRafId);
      holdRafId = null;
    }
    isHolding = false;
    stageEl.classList.remove('is-holding');
    holdBtn.classList.remove('is-holding');
  };

  const resetSpringBack = () => {
    if (committed) return;
    cancelHold();
    activeDragPointerId = null;
    stageEl.classList.remove('is-dragging');
    lastMilestoneIdx = -1;
    setProgress(0, false);
    if (currentOpts) {
      statusEl.textContent = currentOpts.animateAllowed
        ? 'はんこを したまで ぐーっと おしこもう！'
        : 'ボタンを タップして スタンプを おそう！';
    }
  };

  const closeInternal = (notifyCancel: boolean) => {
    if (!openFlag) return;
    const cancelCb = notifyCancel ? currentOpts?.onCancel : undefined;

    cancelHold();
    if (commitTimer !== null) {
      window.clearTimeout(commitTimer);
      commitTimer = null;
    }

    openFlag = false;
    committed = false;
    activeDragPointerId = null;
    currentOpts = null;

    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    stageEl.classList.remove('is-dragging', 'is-holding', 'is-stamped');
    sheetEl.classList.remove('is-impact-shake');
    document.removeEventListener('keydown', handleKeydown);

    // Release body scroll lock only if no other modal is open
    const otherOpen = Array.from(document.querySelectorAll('.modal-backdrop.is-open')).some(
      (el) => el !== modalEl
    );
    if (!otherOpen) {
      document.body.classList.remove('is-modal-open');
    }

    if (previousActiveEl && previousActiveEl.isConnected) {
      previousActiveEl.focus();
    }
    previousActiveEl = null;

    if (cancelCb) {
      cancelCb();
    }
  };

  const commitStamp = () => {
    if (!openFlag || committed || !currentOpts) return;
    committed = true;
    cancelHold();
    activeDragPointerId = null;

    const opts = currentOpts;
    stageEl.classList.remove('is-dragging', 'is-holding');
    setProgress(1, false);
    stageEl.classList.add('is-stamped');
    if (opts.animateAllowed) {
      sheetEl.classList.add('is-impact-shake');
    }

    // Inject the real stamp visual into the washi target
    resultEl.innerHTML = '';
    const stampVisual = createStampVisualElement(opts.spot, {
      size: 'modal',
      animate: opts.animateAllowed
    });
    resultEl.appendChild(stampVisual);

    statusEl.textContent = `ポンッ！「${opts.spot.shortName}」スタンプ ゲット！`;
    playPressTickSound(1, opts.soundEnabled);
    triggerHaptic(HAPTIC_PATTERNS.stampImpact, opts.hapticEnabled);

    const delay = opts.animateAllowed ? COMMIT_DISPLAY_MS : 260;
    commitTimer = window.setTimeout(() => {
      commitTimer = null;
      const onStamped = opts.onStamped;
      closeInternal(false);
      onStamped();
    }, delay);
  };

  /* --- Interaction ①: Vertical Slide / Drag on Handle --- */
  handleEl.addEventListener('pointerdown', (e: PointerEvent) => {
    if (!openFlag || committed || !currentOpts) return;
    if (!currentOpts.animateAllowed) {
      commitStamp();
      return;
    }
    e.preventDefault();
    cancelHold();
    updateTravelMetric();
    activeDragPointerId = e.pointerId;
    dragStartY = e.clientY;
    lastMilestoneIdx = -1;
    stageEl.classList.add('is-dragging');
    try {
      handleEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  });

  handleEl.addEventListener('pointermove', (e: PointerEvent) => {
    if (activeDragPointerId !== e.pointerId || committed || !openFlag) return;
    e.preventDefault();
    const deltaY = Math.max(0, e.clientY - dragStartY);
    const ratio = deltaY / dragMaxTravel;
    setProgress(ratio, true);
    if (ratio >= SLIDE_COMMIT_THRESHOLD) {
      try {
        handleEl.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release errors
      }
      commitStamp();
    }
  });

  const endDrag = (e: PointerEvent) => {
    if (activeDragPointerId !== e.pointerId) return;
    try {
      handleEl.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    if (!committed) {
      resetSpringBack();
    }
  };

  handleEl.addEventListener('pointerup', endDrag);
  handleEl.addEventListener('pointercancel', endDrag);

  /* --- Interaction ②: Long-Press (750ms) on Target or Hold Button --- */
  const startHold = (e: PointerEvent) => {
    if (!openFlag || committed || !currentOpts) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    if (!currentOpts.animateAllowed) {
      e.preventDefault();
      commitStamp();
      return;
    }

    e.preventDefault();
    updateTravelMetric();
    cancelHold();
    isHolding = true;
    holdStartTime = performance.now();
    lastMilestoneIdx = -1;
    stageEl.classList.add('is-holding');
    holdBtn.classList.add('is-holding');

    const step = (now: number) => {
      if (!isHolding || committed || !openFlag) return;
      const elapsed = now - holdStartTime;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setProgress(ratio, true);
      if (ratio >= 1) {
        commitStamp();
        return;
      }
      holdRafId = requestAnimationFrame(step);
    };
    holdRafId = requestAnimationFrame(step);
  };

  const stopHold = () => {
    if (!isHolding || committed) return;
    resetSpringBack();
  };

  for (const el of [targetEl, holdBtn]) {
    el.addEventListener('pointerdown', startHold);
    el.addEventListener('pointerup', stopHold);
    el.addEventListener('pointerleave', stopHold);
    el.addEventListener('pointercancel', stopHold);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /* --- Interaction ③: Keyboard & Reduced-Motion Click Accessibility --- */
  handleEl.addEventListener('keydown', (e: KeyboardEvent) => {
    if (!openFlag || committed) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
      e.preventDefault();
      if (e.key === 'ArrowDown' && currentProgress < SLIDE_COMMIT_THRESHOLD) {
        const next = Math.min(1, currentProgress + 0.34);
        setProgress(next, true);
        if (next >= SLIDE_COMMIT_THRESHOLD) {
          commitStamp();
        }
      } else {
        commitStamp();
      }
    }
  });

  const handleAccessibleKeyCommit = (e: KeyboardEvent) => {
    if (!openFlag || committed) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      commitStamp();
    }
  };

  targetEl.addEventListener('keydown', handleAccessibleKeyCommit);
  holdBtn.addEventListener('keydown', handleAccessibleKeyCommit);

  targetEl.addEventListener('click', () => {
    if (!openFlag || committed || !currentOpts) return;
    if (!currentOpts.animateAllowed) {
      commitStamp();
    }
  });

  holdBtn.addEventListener('click', () => {
    if (!openFlag || committed || !currentOpts) return;
    if (!currentOpts.animateAllowed) {
      commitStamp();
    }
  });

  /* --- Close / Backdrop / Focus Trap --- */
  closeBtn.addEventListener('click', () => {
    if (!committed) closeInternal(true);
  });

  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl && !committed) {
      closeInternal(true);
    }
  });

  const handleKeydown = (e: KeyboardEvent) => {
    if (!openFlag) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (!committed) closeInternal(true);
      return;
    }
    if (e.key !== 'Tab') return;

    const focusables = Array.from(
      modalEl.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    ).filter((el) => el.offsetParent !== null);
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
  };

  const open = (options: StampPressOpenOptions) => {
    if (openFlag) {
      closeInternal(false);
    }

    currentOpts = options;
    openFlag = true;
    committed = false;
    lastMilestoneIdx = -1;
    previousActiveEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    // Populate spot & player metadata
    spotChipEl.textContent = `SPOT ${options.spot.num}｜${options.spot.shortName}`;
    titleEl.innerHTML =
      `<span class="stamp-press-player">${escapeHtml(options.playerName)}</span>` +
      ` のスタンプを おそう！` +
      `<span class="stamp-press-via-tag">${escapeHtml(getViaLabel(options.via))}</span>`;

    guideEl.textContent = options.animateAllowed
      ? 'したに スライド または ながおしで スタンプを おそう！'
      : '下のボタンを タップして スタンプを おそう！';

    targetSpotEl.textContent = options.spot.shortName;
    targetHintEl.innerHTML = options.animateAllowed
      ? 'ここにおす！<br>（ながおしOK）'
      : 'ここをタップして おす！';
    holdTextEl.textContent = options.animateAllowed
      ? 'ぎゅーっと ながおしで おす'
      : 'タップで スタンプを おす';

    resultEl.innerHTML = '';
    stageEl.dataset.spot = options.spot.id;
    stageEl.style.setProperty('--stamp-ink', options.spot.stampVisual.inkColor);
    stageEl.classList.remove('is-dragging', 'is-holding', 'is-stamped');
    sheetEl.classList.remove('is-impact-shake');
    setProgress(0, false);

    statusEl.textContent = options.animateAllowed
      ? 'はんこを したまで ぐーっと おしこもう！'
      : 'ボタンを タップして スタンプを おそう！';

    modalEl.classList.add('is-open');
    modalEl.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-modal-open');
    document.addEventListener('keydown', handleKeydown);

    requestAnimationFrame(() => {
      updateTravelMetric();
      if (options.animateAllowed) {
        handleEl.focus();
      } else {
        holdBtn.focus();
      }
    });
  };

  const close = () => {
    closeInternal(false);
  };

  const isOpen = () => openFlag;

  return { open, close, isOpen };
}
