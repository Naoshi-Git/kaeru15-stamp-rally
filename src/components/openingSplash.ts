const OPENING_SEEN_KEY = 'kaeru15_opening_seen';
const AUTO_LEAVE_DELAY_MS = 1880;
const REDUCED_LEAVE_DELAY_MS = 1500;
const LEAVE_TRANSITION_MS = 420;

export interface OpeningSplashOptions {
  animateAllowed: boolean;
  force?: boolean; // 設定画面から「もういちど みる」で呼ぶ時は true
  onComplete?: () => void;
}

function getBaseUrl(): string {
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? base : `${base}/`;
}

function hasSeenOpening(): boolean {
  try {
    return window.sessionStorage.getItem(OPENING_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markOpeningSeen(): void {
  try {
    window.sessionStorage.setItem(OPENING_SEEN_KEY, '1');
  } catch {
    // Ignore storage restriction (e.g. private browsing)
  }
}

export function shouldPlayOpening(hasUrlSpotParam: boolean, animateAllowed: boolean): boolean {
  if (hasUrlSpotParam) return false;
  if (!animateAllowed) return false;
  if (typeof window === 'undefined') return false;
  return !hasSeenOpening();
}

export function playOpeningSplash(options: OpeningSplashOptions): Promise<void> {
  const { animateAllowed, force = false, onComplete } = options;

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    onComplete?.();
    return Promise.resolve();
  }

  if (!force && (!animateAllowed || hasSeenOpening())) {
    onComplete?.();
    return Promise.resolve();
  }

  markOpeningSeen();

  // Remove any stale overlay if triggered again rapidly
  document.querySelectorAll('.opening-splash').forEach((node) => node.remove());

  return new Promise<void>((resolve) => {
    const baseUrl = getBaseUrl();
    const mascotSrc = `${baseUrl}assets/mascot-dance.gif`;

    const overlay = document.createElement('div');
    overlay.className = animateAllowed
      ? 'opening-splash'
      : 'opening-splash is-reduced-motion';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', '第15回 堺よさこいかえる祭り オープニング');
    overlay.tabIndex = -1;

    // Decorative subtle Japanese festival light particles
    const particlesHtml = Array.from({ length: 12 }, (_, idx) => {
      return `<span class="opening-splash__particle opening-splash__particle--${idx + 1}" aria-hidden="true"></span>`;
    }).join('');

    overlay.innerHTML = `
      <div class="opening-splash__bg-glow" aria-hidden="true"></div>
      <div class="opening-splash__particles" aria-hidden="true">${particlesHtml}</div>
      <div class="opening-splash__inner">
        <div class="opening-splash__mascot-wrap">
          <img
            class="opening-splash__mascot"
            src="${mascotSrc}"
            alt="鳴子を持って踊る公式マスコット かえるくん"
            width="180"
            height="180"
            decoding="async"
          />
        </div>
        <div class="opening-splash__pill">第15回 2027.2.28</div>
        <h1 class="opening-splash__title">堺よさこいかえる祭り</h1>
        <p class="opening-splash__subtitle">デジタルスタンプラリー</p>
      </div>
      <div class="opening-splash__skip" aria-hidden="true">タップで スキップ</div>
    `;

    document.body.appendChild(overlay);
    // Focus for keyboard Escape support
    try {
      overlay.focus({ preventScroll: true });
    } catch {
      overlay.focus();
    }

    let isLeaving = false;
    let isDone = false;
    let autoTimer: number | null = null;
    let removeTimer: number | null = null;

    const cleanupListeners = () => {
      overlay.removeEventListener('click', handleSkip);
      window.removeEventListener('keydown', handleKeyDown);
      if (autoTimer !== null) {
        window.clearTimeout(autoTimer);
        autoTimer = null;
      }
      if (removeTimer !== null) {
        window.clearTimeout(removeTimer);
        removeTimer = null;
      }
    };

    const finalize = () => {
      if (isDone) return;
      isDone = true;
      cleanupListeners();
      overlay.remove();
      onComplete?.();
      resolve();
    };

    const startLeave = (immediate = false) => {
      if (isLeaving || isDone) return;
      isLeaving = true;
      if (autoTimer !== null) {
        window.clearTimeout(autoTimer);
        autoTimer = null;
      }
      if (immediate) {
        overlay.classList.add('is-leaving');
        removeTimer = window.setTimeout(finalize, Math.min(240, LEAVE_TRANSITION_MS));
        return;
      }
      overlay.classList.add('is-leaving');
      removeTimer = window.setTimeout(finalize, LEAVE_TRANSITION_MS);
    };

    const handleSkip = () => {
      startLeave(true);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        startLeave(true);
      }
    };

    overlay.addEventListener('click', handleSkip);
    window.addEventListener('keydown', handleKeyDown);

    const holdDuration = animateAllowed ? AUTO_LEAVE_DELAY_MS : REDUCED_LEAVE_DELAY_MS;
    autoTimer = window.setTimeout(() => {
      startLeave(false);
    }, holdDuration);
  });
}
