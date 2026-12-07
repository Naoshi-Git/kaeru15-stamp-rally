const BANNER_DISMISSED_KEY = 'kaeru15_pwa_banner_dismissed';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

type PlatformKind = 'ios' | 'android' | 'other';

export interface PwaInstallController {
  init: () => void;
  renderIntoSettings: (container: HTMLElement) => void;
  renderTopBanner: (container: HTMLElement) => void;
  isStandalone: () => boolean;
}

function getBaseUrl(): string {
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? base : `${base}/`;
}

function detectPlatform(): PlatformKind {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const isIosUa = /iPad|iPhone|iPod/.test(ua);
  const isIpadOs =
    navigator.platform === 'MacIntel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  if (isIosUa || isIpadOs) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'other';
}

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  const twaReferrer =
    typeof document !== 'undefined' && document.referrer.startsWith('android-app://');
  return Boolean(mediaStandalone || iosStandalone || twaReferrer);
}

function isBannerDismissed(): boolean {
  try {
    return window.localStorage.getItem(BANNER_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function dismissBanner(): void {
  try {
    window.localStorage.setItem(BANNER_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage error
  }
}

const SHARE_ICON_SVG = `
  <svg class="pwa-share-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M8 7l4-4 4 4" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </svg>
`;

const CHECK_ICON_SVG = `
  <svg class="pwa-check-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M8 12.5l2.6 2.6L16.5 9" />
  </svg>
`;

const DOWNLOAD_ICON_SVG = `
  <svg class="pwa-action-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 3v12" />
    <path d="M7 11l5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
`;

function buildIosStepsHtml(): string {
  return `
    <ol class="pwa-steps-list">
      <li class="pwa-step-item">
        <span class="pwa-step-num" aria-hidden="true">1</span>
        <span class="pwa-step-text">
          画面下の <strong>共有ボタン</strong>
          <span class="pwa-inline-badge" aria-label="共有アイコン">${SHARE_ICON_SVG}</span>
          をタップ
        </span>
      </li>
      <li class="pwa-step-item">
        <span class="pwa-step-num" aria-hidden="true">2</span>
        <span class="pwa-step-text">
          メニューから <strong>「ホーム画面に追加」</strong> をえらぶ
        </span>
      </li>
      <li class="pwa-step-item">
        <span class="pwa-step-num" aria-hidden="true">3</span>
        <span class="pwa-step-text">
          右上の <strong>「追加」</strong> をタップして かんりょう！
        </span>
      </li>
    </ol>
    <p class="pwa-install-note">※ Safari でひらいているときに ホーム画面へ追加できます。</p>
  `;
}

function buildGenericStepsHtml(platform: PlatformKind): string {
  const menuHint =
    platform === 'android'
      ? 'ブラウザ右上の <strong>「⋮」メニュー</strong> から'
      : 'ブラウザのメニューから';
  return `
    <ol class="pwa-steps-list">
      <li class="pwa-step-item">
        <span class="pwa-step-num" aria-hidden="true">1</span>
        <span class="pwa-step-text">${menuHint} <strong>「ホーム画面に追加」</strong> または <strong>「アプリをインストール」</strong> をえらぶ</span>
      </li>
      <li class="pwa-step-item">
        <span class="pwa-step-num" aria-hidden="true">2</span>
        <span class="pwa-step-text">確認画面で <strong>「追加 / インストール」</strong> をタップして かんりょう！</span>
      </li>
    </ol>
  `;
}

export function createPwaInstallController(): PwaInstallController {
  let initialized = false;
  let deferredPrompt: BeforeInstallPromptEvent | null = null;
  let installedInSession = false;
  let bannerGuideOpen = false;
  let settingsContainer: HTMLElement | null = null;
  let bannerContainer: HTMLElement | null = null;

  const isStandalone = (): boolean => installedInSession || checkStandalone();

  const refreshViews = () => {
    if (settingsContainer) {
      renderIntoSettings(settingsContainer);
    }
    if (bannerContainer) {
      renderTopBanner(bannerContainer);
    }
  };

  const triggerNativeInstall = async (): Promise<void> => {
    if (!deferredPrompt) return;
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        installedInSession = true;
      }
    } catch {
      // Prompt cancelled or unsupported
    }
    refreshViews();
  };

  const init = () => {
    if (initialized || typeof window === 'undefined') return;
    initialized = true;

    window.addEventListener('beforeinstallprompt', (event: Event) => {
      event.preventDefault();
      deferredPrompt = event as BeforeInstallPromptEvent;
      refreshViews();
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      installedInSession = true;
      refreshViews();
    });

    if (typeof window.matchMedia === 'function') {
      const mql = window.matchMedia('(display-mode: standalone)');
      const onChange = () => refreshViews();
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange);
      }
    }
  };

  const renderIntoSettings = (container: HTMLElement) => {
    settingsContainer = container;
    const standalone = isStandalone();
    const platform = detectPlatform();
    const baseUrl = getBaseUrl();

    if (standalone) {
      container.innerHTML = `
        <div class="pwa-install-card pwa-install-card--installed">
          <div class="pwa-install-badge" role="status">
            ${CHECK_ICON_SVG}
            <span>ホームがめんから アプリとして きどう中！</span>
          </div>
          <p class="pwa-install-desc">
            ホーム画面のかえるくんアイコンから、いつでもすぐにスタンプ帳をひらけます。
          </p>
        </div>
      `;
      return;
    }

    if (deferredPrompt) {
      container.innerHTML = `
        <div class="pwa-install-card">
          <div class="pwa-install-header">
            <img
              class="pwa-install-app-icon"
              src="${baseUrl}icons/icon-192.png"
              alt=""
              width="48"
              height="48"
              aria-hidden="true"
            />
            <div class="pwa-install-meta">
              <div class="pwa-install-title">ホームがめんに ついか（アプリ化）</div>
              <p class="pwa-install-desc">アイコンから ワンタップで さっとひらけて、オフラインでも安心です。</p>
            </div>
          </div>
          <button type="button" class="pwa-install-btn" data-pwa-install-trigger>
            ${DOWNLOAD_ICON_SVG}
            <span>ホームがめんに ついか（アプリ化）</span>
          </button>
        </div>
      `;
      const btn = container.querySelector<HTMLButtonElement>('[data-pwa-install-trigger]');
      btn?.addEventListener('click', () => {
        void triggerNativeInstall();
      });
      return;
    }

    const headerTitle =
      platform === 'ios'
        ? 'iPhone / iPad でホーム画面に追加'
        : 'ホーム画面に追加してアプリ化';

    const stepsHtml =
      platform === 'ios' ? buildIosStepsHtml() : buildGenericStepsHtml(platform);

    container.innerHTML = `
      <div class="pwa-install-card">
        <div class="pwa-install-header">
          <img
            class="pwa-install-app-icon"
            src="${baseUrl}icons/icon-192.png"
            alt=""
            width="48"
            height="48"
            aria-hidden="true"
          />
          <div class="pwa-install-meta">
            <div class="pwa-install-title">${headerTitle}</div>
            <p class="pwa-install-desc">ホーム画面にアイコンを置くと、アプリのように全画面であそべます。</p>
          </div>
        </div>
        ${stepsHtml}
      </div>
    `;
  };

  const renderTopBanner = (container: HTMLElement) => {
    bannerContainer = container;

    if (isStandalone() || isBannerDismissed()) {
      container.innerHTML = '';
      return;
    }

    const platform = detectPlatform();
    const baseUrl = getBaseUrl();
    const hasNativePrompt = deferredPrompt !== null;
    const ctaLabel = hasNativePrompt
      ? 'ついかする'
      : bannerGuideOpen
        ? 'とじる'
        : 'やりかたを みる';

    const guideHtml =
      !hasNativePrompt && bannerGuideOpen
        ? `
          <div class="pwa-top-banner__guide">
            ${platform === 'ios' ? buildIosStepsHtml() : buildGenericStepsHtml(platform)}
          </div>
        `
        : '';

    container.innerHTML = `
      <aside class="pwa-top-banner" aria-label="ホーム画面への追加案内">
        <div class="pwa-top-banner__row">
          <img
            class="pwa-top-banner__icon"
            src="${baseUrl}icons/icon-192.png"
            alt=""
            width="36"
            height="36"
            aria-hidden="true"
          />
          <p class="pwa-top-banner__text">ホームがめんに ついかして アプリみたいに あそぼう！</p>
          <div class="pwa-top-banner__actions">
            <button type="button" class="pwa-top-banner__cta" data-pwa-banner-cta>
              ${ctaLabel}
            </button>
            <button
              type="button"
              class="pwa-top-banner__close"
              data-pwa-banner-close
              aria-label="この案内をとじる"
            >
              ×
            </button>
          </div>
        </div>
        ${guideHtml}
      </aside>
    `;

    const ctaBtn = container.querySelector<HTMLButtonElement>('[data-pwa-banner-cta]');
    ctaBtn?.addEventListener('click', () => {
      if (deferredPrompt) {
        void triggerNativeInstall();
      } else {
        bannerGuideOpen = !bannerGuideOpen;
        renderTopBanner(container);
      }
    });

    const closeBtn = container.querySelector<HTMLButtonElement>('[data-pwa-banner-close]');
    closeBtn?.addEventListener('click', () => {
      dismissBanner();
      bannerGuideOpen = false;
      container.innerHTML = '';
    });
  };

  return {
    init,
    renderIntoSettings,
    renderTopBanner,
    isStandalone
  };
}
