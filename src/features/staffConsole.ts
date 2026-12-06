import QRCode from 'qrcode';
import { EVENT_INFO } from '../data/event';
import { SPOTS, type SpotId } from '../data/spots';
import type { PrizeStatusMode } from '../store/rallyStore';

export function getPublicAppBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location && window.location.href.startsWith('http')) {
    return window.location.href.split('?')[0].split('#')[0];
  }
  return 'https://naoshi-git.github.io/kaeru15-stamp-rally/';
}

export async function renderStaffQrPosters(container: HTMLElement): Promise<void> {
  if (container.getAttribute('data-rendered') === 'true') return;
  const baseUrl = getPublicAppBaseUrl();

  container.innerHTML = SPOTS.map(
    (sp) => `
      <div class="qr-poster-card">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid var(--color-brand-primary); padding-bottom:4px; margin-bottom:6px;">
          <span style="background:var(--color-brand-primary); color:#FFF; font-family:var(--font-mono); font-weight:700; font-size:0.76rem; padding:2px 7px; border-radius:3px;">SPOT ${sp.num}</span>
          <span style="font-size:0.74rem; font-weight:900; color:var(--color-accent-vermilion);">${EVENT_INFO.edition} ${EVENT_INFO.name}</span>
        </div>
        <div style="font-family:var(--font-heading); font-size:1.18rem; font-weight:900;">${sp.shortName}</div>
        <div class="qr-canvas-wrap"><canvas id="staff-qr-${sp.id}" width="156" height="156"></canvas></div>
        <div style="font-family:var(--font-mono); font-size:0.86rem; font-weight:700; background:var(--color-bg-washi); border:1px solid #1A1A1C; padding:3px 8px; display:inline-block; border-radius:4px;">確認4けた番号：${sp.passcode}</div>
      </div>`
  ).join('');

  for (const sp of SPOTS) {
    const canvas = document.getElementById(`staff-qr-${sp.id}`) as HTMLCanvasElement | null;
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
      // Fallback ignored
    }
  }
  container.setAttribute('data-rendered', 'true');
}

export function bindStaffConsoleEvents(options: {
  container: HTMLElement;
  currentPrizeStatus: PrizeStatusMode;
  onStampSpot: (spotId: SpotId) => void;
  onCompleteAll: () => void;
  onResetCurrent: () => void;
  onPrizeStatusChange: (status: PrizeStatusMode) => void;
}): void {
  const selectEl = options.container.querySelector('#selectPrizeStatus') as HTMLSelectElement | null;
  if (selectEl) {
    selectEl.value = options.currentPrizeStatus;
    selectEl.onchange = () => {
      options.onPrizeStatusChange(selectEl.value as PrizeStatusMode);
    };
  }

  options.container.querySelectorAll<HTMLButtonElement>('[data-staff-spot]').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.getAttribute('data-staff-spot') as SpotId | null;
      if (id) options.onStampSpot(id);
    };
  });

  const btnAll = options.container.querySelector('#btnStaffCompleteAll') as HTMLButtonElement | null;
  if (btnAll) btnAll.onclick = options.onCompleteAll;

  const btnReset = options.container.querySelector('#btnStaffResetCurrent') as HTMLButtonElement | null;
  if (btnReset) btnReset.onclick = options.onResetCurrent;

  const btnPrint = options.container.querySelector('#btnPrintPosters') as HTMLButtonElement | null;
  if (btnPrint) btnPrint.onclick = () => window.print();
}
