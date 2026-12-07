import jsQR from 'jsqr';
import { resolveSpotFromInput, type SpotConfig } from '../config/eventData';

export interface ScannerController {
  start: () => void;
  stop: () => void;
  decodeFile: (file: File) => void;
}

export function createScannerController(options: {
  modalEl: HTMLElement;
  stageEl: HTMLElement;
  videoEl: HTMLVideoElement;
  canvasEl: HTMLCanvasElement;
  statusEl: HTMLElement;
  feedbackEl: HTMLElement;
  onDetected: (spot: SpotConfig, via: 'qr') => void;
}): ScannerController {
  let stream: MediaStream | null = null;
  let rafId: number | null = null;

  const setUnavailableState = (unavailable: boolean, message: string) => {
    options.stageEl.classList.toggle('is-camera-unavailable', unavailable);
    options.statusEl.textContent = message;
  };

  const drawBackdrop = (message?: string) => {
    const ctx = options.canvasEl.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#182215';
      ctx.fillRect(0, 0, options.canvasEl.width, options.canvasEl.height);
      ctx.strokeStyle = '#3B5630';
      ctx.lineWidth = 1;
      for (let p = 0; p < options.canvasEl.width; p += 24) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, options.canvasEl.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(options.canvasEl.width, p);
        ctx.stroke();
      }
    }
    if (message) {
      options.statusEl.textContent = message;
    }
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (stream) {
      try {
        stream.getTracks().forEach((t) => t.stop());
      } catch {
        // Ignore stop errors
      }
      stream = null;
    }
    options.videoEl.srcObject = null;
  };

  const tickLoop = () => {
    if (!stream) return;
    const { videoEl, canvasEl } = options;
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      const side = Math.min(videoEl.videoWidth, videoEl.videoHeight);
      const sx = (videoEl.videoWidth - side) / 2;
      const sy = (videoEl.videoHeight - side) / 2;
      const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(videoEl, sx, sy, side, side, 0, 0, canvasEl.width, canvasEl.height);
        const imgData = ctx.getImageData(0, 0, canvasEl.width, canvasEl.height);
        const qr = jsQR(imgData.data, imgData.width, imgData.height, {
          inversionAttempts: 'dontInvert'
        });
        if (qr && qr.data) {
          const matched = resolveSpotFromInput(qr.data);
          if (matched) {
            stop();
            options.onDetected(matched, 'qr');
            return;
          }
        }
      }
    }
    rafId = requestAnimationFrame(tickLoop);
  };

  const start = () => {
    options.feedbackEl.textContent = '';
    setUnavailableState(false, 'カメラを じゅんびしてるよ…');
    drawBackdrop('カメラを じゅんびしてるよ…');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setUnavailableState(
        true,
        'カメラが使えないときは、したの「しゃしんから よみとる」か「4けたの すうじ」で スタンプをおせるよ！'
      );
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 640 }
        },
        audio: false
      })
      .then((mediaStream) => {
        if (!options.modalEl.classList.contains('is-open')) {
          mediaStream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = mediaStream;
        options.videoEl.srcObject = mediaStream;
        const playPromise = options.videoEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
        setUnavailableState(false, 'わくのなかに QRコードを うつしてね！');
        tickLoop();
      })
      .catch(() => {
        setUnavailableState(
          true,
          'カメラが使えないよ。「しゃしんから よみとる」か「4けたの すうじ」で スタンプをおせるよ！'
        );
      });
  };

  const decodeFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const ctx = options.canvasEl.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, options.canvasEl.width, options.canvasEl.height);
        ctx.drawImage(img, 0, 0, options.canvasEl.width, options.canvasEl.height);
        const imgData = ctx.getImageData(0, 0, options.canvasEl.width, options.canvasEl.height);
        const qr = jsQR(imgData.data, imgData.width, imgData.height);
        if (qr && qr.data) {
          const matched = resolveSpotFromInput(qr.data);
          if (matched) {
            stop();
            options.onDetected(matched, 'qr');
          } else {
            options.feedbackEl.textContent = 'かえるまつりの QRコードじゃないみたい。もういちど みてね！';
          }
        } else {
          options.feedbackEl.textContent =
            'QRコードが よみとれなかったよ。ピントを あわせて おおきく うつしてね！';
        }
      };
      if (typeof ev.target?.result === 'string') {
        img.src = ev.target.result;
      }
    };
    reader.readAsDataURL(file);
  };

  return { start, stop, decodeFile };
}
