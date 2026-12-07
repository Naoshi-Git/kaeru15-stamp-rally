import jsQR from 'jsqr';
import {
  getSpotById,
  resolveSpotFromInput,
  type SpotConfig,
  type SpotId
} from '../config/eventData';

export interface ScannerController {
  start: (expectedSpotId?: SpotId | null) => void;
  stop: () => void;
  decodeFile: (file: File) => void;
  getExpectedSpotId: () => SpotId | null;
}

type QrLocation = NonNullable<ReturnType<typeof jsQR>>['location'];

const ANALYZING_PHASE_MS = 1100;
const VERIFIED_PHASE_MS = 850;
const REDUCED_MOTION_TOTAL_MS = 900;

export function createScannerController(options: {
  modalEl: HTMLElement;
  stageEl: HTMLElement;
  videoEl: HTMLVideoElement;
  canvasEl: HTMLCanvasElement;
  statusEl: HTMLElement;
  feedbackEl: HTMLElement;
  onDetected: (spot: SpotConfig, via: 'qr') => void;
  lockOverlayEl?: HTMLElement | null;
  lockPillEl?: HTMLElement | null;
  lockLabelEl?: HTMLElement | null;
  onMismatch?: (detected: SpotConfig, expected: SpotConfig, via: 'qr') => void;
  onLockOnStart?: (spot: SpotConfig) => void;
  onLockOnVerified?: (spot: SpotConfig) => void;
}): ScannerController {
  let stream: MediaStream | null = null;
  let rafId: number | null = null;
  let expectedSpotId: SpotId | null = null;
  let isLockedOn = false;
  let analyzeTimer: number | null = null;
  let finishTimer: number | null = null;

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

  const drawQrLockOnFrame = (location: QrLocation) => {
    const ctx = options.canvasEl.getContext('2d');
    if (!ctx) return;

    const corners = [
      location.topLeftCorner,
      location.topRightCorner,
      location.bottomRightCorner,
      location.bottomLeftCorner
    ];

    ctx.save();
    ctx.fillStyle = 'rgba(22, 101, 52, 0.22)';
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < corners.length; i += 1) {
      ctx.lineTo(corners[i].x, corners[i].y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#FFF102';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = '#2D4B22';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    for (const pt of corners) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF102';
      ctx.fill();
      ctx.strokeStyle = '#166534';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  };

  const stopCameraStream = () => {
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

  const clearLockOnState = () => {
    if (analyzeTimer !== null) {
      window.clearTimeout(analyzeTimer);
      analyzeTimer = null;
    }
    if (finishTimer !== null) {
      window.clearTimeout(finishTimer);
      finishTimer = null;
    }
    isLockedOn = false;
    options.stageEl.classList.remove('is-qr-locked', 'is-qr-analyzing', 'is-qr-verified');
    if (options.lockOverlayEl) {
      options.lockOverlayEl.hidden = true;
    }
    if (options.lockPillEl) {
      options.lockPillEl.hidden = true;
      options.lockPillEl.textContent = '';
    }
  };

  const stop = () => {
    clearLockOnState();
    stopCameraStream();
  };

  const triggerLockOnAndFinish = (matched: SpotConfig, location?: QrLocation) => {
    if (isLockedOn) return;
    isLockedOn = true;

    // Freeze live video frame on canvas while showing 2-phase human-paced lock-on feedback
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (location) {
      drawQrLockOnFrame(location);
    }

    const reducedMotion =
      document.body.classList.contains('reduce-motion') ||
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const capturedExpectedId = expectedSpotId;
    const expectedSpot = capturedExpectedId ? getSpotById(capturedExpectedId) : undefined;
    const isMismatch = Boolean(expectedSpot && expectedSpot.id !== matched.id);

    // Phase 1: Lock-on & analyzing (1.1s)
    options.stageEl.classList.remove('is-camera-unavailable', 'is-qr-verified');
    options.stageEl.classList.add('is-qr-locked', 'is-qr-analyzing');
    options.statusEl.textContent = 'QRコードを よみこみ中…';
    options.feedbackEl.textContent = '';
    if (options.lockOverlayEl) {
      options.lockOverlayEl.hidden = false;
    }
    if (options.lockPillEl) {
      options.lockPillEl.hidden = true;
      options.lockPillEl.textContent = '';
    }
    if (options.lockLabelEl) {
      options.lockLabelEl.textContent = 'QRコードを よみこみ中…';
    }
    options.onLockOnStart?.(matched);

    const completeFlow = () => {
      finishTimer = null;
      stop();
      if (expectedSpot && expectedSpot.id !== matched.id) {
        if (options.onMismatch) {
          options.onMismatch(matched, expectedSpot, 'qr');
        } else {
          options.feedbackEl.textContent = `あれ？ここは「${matched.shortName}」だよ！（えらんだ「${expectedSpot.shortName}」とは ちがうよ〜）`;
        }
        return;
      }
      options.onDetected(matched, 'qr');
    };

    if (reducedMotion) {
      if (options.lockPillEl) {
        options.lockPillEl.hidden = false;
        options.lockPillEl.textContent = isMismatch ? 'ちがうスポット' : `SPOT ${matched.num}`;
      }
      if (options.lockLabelEl) {
        options.lockLabelEl.textContent = isMismatch
          ? `「${matched.shortName}」を はっけん！`
          : `${matched.shortName} を はっけん！`;
      }
      options.stageEl.classList.remove('is-qr-analyzing');
      options.stageEl.classList.add('is-qr-verified');
      finishTimer = window.setTimeout(completeFlow, REDUCED_MOTION_TOTAL_MS);
      return;
    }

    // Phase 2: Verified spot reveal (0.85s) so user clearly sees what was scanned
    analyzeTimer = window.setTimeout(() => {
      analyzeTimer = null;
      options.stageEl.classList.remove('is-qr-analyzing');
      options.stageEl.classList.add('is-qr-verified');
      const pillText = isMismatch ? 'ちがうスポット' : `SPOT ${matched.num}`;
      const labelText = isMismatch
        ? `「${matched.shortName}」を はっけん！`
        : `${matched.shortName} を はっけん！`;
      options.statusEl.textContent = labelText;
      if (options.lockPillEl) {
        options.lockPillEl.hidden = false;
        options.lockPillEl.textContent = pillText;
      }
      if (options.lockLabelEl) {
        options.lockLabelEl.textContent = labelText;
      }
      options.onLockOnVerified?.(matched);

      finishTimer = window.setTimeout(completeFlow, VERIFIED_PHASE_MS);
    }, ANALYZING_PHASE_MS);
  };

  const tickLoop = () => {
    if (!stream || isLockedOn) return;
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
            triggerLockOnAndFinish(matched, qr.location);
            return;
          }
        }
      }
    }
    rafId = requestAnimationFrame(tickLoop);
  };

  const start = (nextExpectedSpotId: SpotId | null = null) => {
    stop();
    expectedSpotId = nextExpectedSpotId ?? null;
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
    if (isLockedOn) return;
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
            triggerLockOnAndFinish(matched, qr.location);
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

  const getExpectedSpotId = () => expectedSpotId;

  return { start, stop, decodeFile, getExpectedSpotId };
}
