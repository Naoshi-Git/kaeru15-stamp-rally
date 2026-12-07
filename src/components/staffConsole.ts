import QRCode from 'qrcode';
import { EVENT_INFO, SPOTS, type SpotId } from '../config/eventData';
import type { PrizeStatusMode } from '../state/store';

export function getPublicAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.href.startsWith('http')) {
    return window.location.href.split('?')[0].split('#')[0];
  }
  return 'https://naoshi-git.github.io/kaeru15-stamp-rally/';
}

function buildPosterCardsHtml(idPrefix: string): string {
  return SPOTS.map(
    (sp) => `
      <div class="qr-poster-card">
        <div class="qr-poster-head">
          <span class="qr-poster-badge">SPOT ${sp.num}</span>
          <span class="qr-poster-event">${EVENT_INFO.edition} ${EVENT_INFO.name}</span>
        </div>
        <div class="qr-poster-spot">${sp.shortName}</div>
        <div class="qr-canvas-wrap">
          <canvas id="${idPrefix}-${sp.id}" width="156" height="156"></canvas>
        </div>
        <div class="qr-poster-code">確認4けた番号：${sp.passcode}</div>
      </div>`
  ).join('');
}

async function drawPostersInto(idPrefix: string): Promise<void> {
  const baseUrl = getPublicAppBaseUrl();
  for (const sp of SPOTS) {
    const canvas = document.getElementById(`${idPrefix}-${sp.id}`) as HTMLCanvasElement | null;
    if (!canvas) continue;
    const targetUrl = `${baseUrl}?spot=${sp.id}`;
    try {
      await QRCode.toCanvas(canvas, targetUrl, {
        width: 156,
        margin: 1,
        color: { dark: '#1A1A1C', light: '#FFFFFF' },
        errorCorrectionLevel: 'M'
      });
    } catch {
      // Ignore canvas QR fallback error
    }
  }
}

export async function renderStaffQrPosters(
  container: HTMLElement,
  printSheetContainer?: HTMLElement | null
): Promise<void> {
  if (container.dataset.rendered !== 'true') {
    container.innerHTML = buildPosterCardsHtml('staff-qr');
    await drawPostersInto('staff-qr');
    container.dataset.rendered = 'true';
  }

  if (printSheetContainer && printSheetContainer.dataset.rendered !== 'true') {
    printSheetContainer.innerHTML = `
      <div class="print-sheet-header">
        <strong>${EVENT_INFO.edition} ${EVENT_INFO.name}</strong>
        <span>現地設置用スタンプラリー QRポスター（4スポット）</span>
      </div>
      <div class="print-poster-grid">${buildPosterCardsHtml('print-qr')}</div>`;
    await drawPostersInto('print-qr');
    printSheetContainer.dataset.rendered = 'true';
  }
}

export function renderStaffSpotButtons(container: HTMLElement): void {
  if (container.dataset.rendered === 'true') return;
  container.innerHTML = SPOTS.map(
    (sp) => `
      <button type="button" class="dads-btn dads-btn-outline dads-btn--compact" data-staff-spot="${sp.id}">
        <span>${sp.num} ${sp.shortName}</span>
      </button>`
  ).join('');
  container.dataset.rendered = 'true';
}

let staffAbortController: AbortController | null = null;

export function bindStaffConsoleEvents(options: {
  container: HTMLElement;
  currentPrizeStatus: PrizeStatusMode;
  onStampSpot: (spotId: SpotId) => void;
  onCompleteAll: () => void;
  onResetCurrent: () => void;
  onPrizeStatusChange: (status: PrizeStatusMode) => void;
}): void {
  if (staffAbortController) {
    staffAbortController.abort();
  }
  staffAbortController = new AbortController();
  const { signal } = staffAbortController;

  const spotHost = options.container.querySelector<HTMLElement>('#staffSpotButtons');
  if (spotHost) {
    renderStaffSpotButtons(spotHost);
  }

  const selectEl = options.container.querySelector<HTMLSelectElement>('#selectPrizeStatus');
  if (selectEl) {
    selectEl.value = options.currentPrizeStatus;
    selectEl.addEventListener(
      'change',
      () => options.onPrizeStatusChange(selectEl.value as PrizeStatusMode),
      { signal }
    );
  }

  options.container.querySelectorAll<HTMLButtonElement>('[data-staff-spot]').forEach((btn) => {
    btn.addEventListener(
      'click',
      () => {
        const id = btn.getAttribute('data-staff-spot') as SpotId | null;
        if (id) options.onStampSpot(id);
      },
      { signal }
    );
  });

  options.container
    .querySelector<HTMLButtonElement>('#btnStaffCompleteAll')
    ?.addEventListener('click', options.onCompleteAll, { signal });

  options.container
    .querySelector<HTMLButtonElement>('#btnStaffResetCurrent')
    ?.addEventListener('click', options.onResetCurrent, { signal });

  options.container
    .querySelector<HTMLButtonElement>('#btnPrintPosters')
    ?.addEventListener('click', () => window.print(), { signal });
}
