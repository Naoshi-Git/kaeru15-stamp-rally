import { EVENT_INFO, getStampImageUrl, type SpotConfig } from '../config/eventData';

export function getMascotAssetForProgress(stampCount: number, animateAllowed: boolean): string {
  const base = import.meta.env.BASE_URL || './';
  if (stampCount >= 4) return `${base}assets/frog-award.webp`;
  if (stampCount === 3) return `${base}assets/frog-warm.webp`;
  if (stampCount >= 1) return `${base}assets/frog-cheer.webp`;
  return animateAllowed ? `${base}assets/mascot-dance.gif` : `${base}assets/frog-welcome.webp`;
}

function buildFallbackStampSvg(spot: SpotConfig): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 120 120');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${spot.stampVisual.alt}`);
  svg.classList.add('stamp-visual__fallback-svg');

  const ink = spot.stampVisual.inkColor;

  svg.innerHTML =
    `<rect x="6" y="6" width="108" height="108" rx="10" fill="none" stroke="${ink}" stroke-width="5" stroke-dasharray="10 2 24 1.5"/>` +
    `<rect x="13" y="13" width="94" height="94" rx="6" fill="none" stroke="${ink}" stroke-width="1.8"/>` +
    `<path d="M37 52 C32 42 36 29 47 29 C52 29 55 32 57 36 L63 36 C65 32 68 29 73 29 C84 29 88 42 83 52 C88 57 82 68 60 68 C38 68 32 57 37 52 Z" fill="none" stroke="${ink}" stroke-width="3.2"/>` +
    `<circle cx="47" cy="42" r="7.5" fill="none" stroke="${ink}" stroke-width="2.6"/>` +
    `<circle cx="73" cy="42" r="7.5" fill="none" stroke="${ink}" stroke-width="2.6"/>` +
    `<circle cx="47" cy="42" r="2.6" fill="${ink}"/>` +
    `<circle cx="73" cy="42" r="2.6" fill="${ink}"/>` +
    `<path d="M45 55 Q60 65 75 55" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>` +
    `<line x1="20" y1="74" x2="100" y2="74" stroke="${ink}" stroke-width="1.5"/>` +
    `<text x="60" y="90" text-anchor="middle" fill="${ink}" font-family="Zen Kaku Gothic New, BIZ UDPGothic, sans-serif" font-weight="900" font-size="14">${spot.sealLabel}</text>` +
    `<text x="60" y="102" text-anchor="middle" fill="${ink}" font-family="Noto Sans Mono, monospace" font-weight="700" font-size="8">${EVENT_INFO.dateStamp}</text>`;

  return svg;
}

export function createStampVisualElement(
  spot: SpotConfig,
  options: { size: 'card' | 'modal'; animate?: boolean }
): HTMLElement {
  const wrapper = document.createElement('div');
  wrapper.className = `stamp-visual stamp-visual--${options.size}`;
  wrapper.dataset.spot = spot.id;
  if (options.animate) {
    wrapper.classList.add('is-stamping');
  }

  const img = document.createElement('img');
  img.className = 'stamp-visual__img';
  img.src = getStampImageUrl(spot);
  img.alt = spot.stampVisual.alt;
  const dim = options.size === 'modal' ? 132 : 96;
  img.width = dim;
  img.height = dim;
  img.decoding = 'async';

  img.addEventListener('error', () => {
    if (!img.isConnected) return;
    const fallback = buildFallbackStampSvg(spot);
    img.replaceWith(fallback);
  });

  const ring = document.createElement('span');
  ring.className = 'stamp-visual__ring';
  ring.setAttribute('aria-hidden', 'true');

  const sparks = document.createElement('span');
  sparks.className = 'stamp-visual__sparks';
  sparks.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= 8; i += 1) {
    const dot = document.createElement('span');
    dot.className = `stamp-spark stamp-spark--${i}`;
    sparks.appendChild(dot);
  }

  wrapper.append(img, ring, sparks);
  return wrapper;
}
