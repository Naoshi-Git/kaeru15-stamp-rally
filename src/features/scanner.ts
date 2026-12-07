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
  isNfcSupported: () => boolean;
  startNfcScan: () => Promise<void>;
  stopNfcScan: () => void;
}

type QrLocation = NonNullable<ReturnType<typeof jsQR>>['location'];

interface NdefRecordLike {
  recordType?: string;
  encoding?: string;
  data?: DataView | ArrayBuffer | ArrayBufferView;
}

interface NdefReadingEventLike extends Event {
  message?: {
    records?: readonly NdefRecordLike[];
  };
}

interface NdefReaderLike extends EventTarget {
  scan: (options?: { signal?: AbortSignal }) => Promise<void>;
}

const LOCK_ON_DELAY_MS = 650;

function decodeNdefRecordText(record: NdefRecordLike): string {
  if (!record.data) return '';
  try {
    const decoder = new TextDecoder(record.encoding || 'utf-8');
    if (record.data instanceof ArrayBuffer) {
      return decoder.decode(record.data);
    }
    if (ArrayBuffer.isView(record.data)) {
      return decoder.decode(record.data);
    }
  } catch {
    // Fallback to empty string on decode error
  }
  return '';
}

export function createScannerController(options: {
  modalEl: HTMLElement;
  stageEl: HTMLElement;
  videoEl: HTMLVideoElement;
  canvasEl: HTMLCanvasElement;
  statusEl: HTMLElement;
  feedbackEl: HTMLElement;
  onDetected: (spot: SpotConfig, via: 'qr' | 'nfc') => void;
  onMismatch?: (detected: SpotConfig, expected: SpotConfig, via: 'qr' | 'nfc') => void;
  onLockOnStart?: (spot: SpotConfig) => void;
  nfcStatusEl?: HTMLElement | null;
}): ScannerController {
  let stream: MediaStream | null = null;
  let rafId: number | null = null;
  let expectedSpotId: SpotId | null = null;
  let isLockedOn = false;
  let lockOnTimer: number | null = null;
  let nfcAbortController: AbortController | null = null;
  let nfcScanning = false;

  const setUnavailableState = (unavailable: boolean, message: string) => {
    options.stageEl.classList.toggle('is-camera-unavailable', unavailable);
    options.statusEl.textContent = message;
  };

  const setNfcStatus = (message: string) => {
    if (options.nfcStatusEl) {
      options.nfcStatusEl.textContent = message;
    }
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

    // Translucent golden-green lock-on highlight fill
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    ctx.lineTo(corners[1].x, corners[1].y);
    ctx.lineTo(corners[2].x, corners[2].y);
    ctx.lineTo(corners[3].x, corners[3].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(188, 205, 93, 0.24)';
    ctx.fill();

    // Outer deep green stroke for high contrast
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2D4B22';
    ctx.stroke();

    // Inner bright gold stroke
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#FFF102';
    ctx.stroke();

    // Corner anchor dots
    for (const pt of corners) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF102';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#2D4B22';
      ctx.stroke();
    }

    ctx.restore();
  };

  const clearLockOnState = () => {
    if (lockOnTimer !== null) {
      window.clearTimeout(lockOnTimer);
      lockOnTimer = null;
    }
    isLockedOn = false;
    options.stageEl.classList.remove('is-qr-locked');
  };

  const stopNfcScan = () => {
    if (nfcAbortController) {
      try {
        nfcAbortController.abort();
      } catch {
        // Ignore abort errors
      }
      nfcAbortController = null;
    }
    nfcScanning = false;
  };

  const stop = () => {
    clearLockOnState();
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
    stopNfcScan();
  };

  const triggerLockOn = (
    matched: SpotConfig,
    via: 'qr' | 'nfc',
    qrLocation?: QrLocation
  ) => {
    if (isLockedOn) return;
    isLockedOn = true;

    // Freeze live camera preview on the detected frame
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    stopNfcScan();

    if (qrLocation) {
      drawQrLockOnFrame(qrLocation);
    }

    options.stageEl.classList.add('is-qr-locked');
    options.statusEl.textContent = `「${matched.shortName}」を はっけん！よみこみ中…`;
    options.feedbackEl.textContent = '';
    options.onLockOnStart?.(matched);

    const targetExpectedId = expectedSpotId;

    lockOnTimer = window.setTimeout(() => {
      lockOnTimer = null;
      stop();

      if (targetExpectedId && matched.id !== targetExpectedId) {
        const expectedSpot = getSpotById(targetExpectedId);
        if (expectedSpot && options.onMismatch) {
          options.onMismatch(matched, expectedSpot, via);
          return;
        }
      }
      options.onDetected(matched, via);
    }, LOCK_ON_DELAY_MS);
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
            triggerLockOn(matched, 'qr', qr.location);
            return;
          }
        }
      }
    }
    rafId = requestAnimationFrame(tickLoop);
  };

  const start = (newExpectedSpotId?: SpotId | null) => {
    stop();
    expectedSpotId = newExpectedSpotId ?? null;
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
        const targetSpot = expectedSpotId ? getSpotById(expectedSpotId) : undefined;
        const readyMsg = targetSpot
          ? `「${targetSpot.shortName}」の QRコードを わくに うつしてね！`
          : 'わくのなかに QRコードを うつしてね！';
        setUnavailableState(false, readyMsg);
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
            triggerLockOn(matched, 'qr', qr.location);
          } else {
            options.feedbackEl.textContent =
              'かえるまつりの QRコードじゃないみたい。もういちど みてね！';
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

  const getExpectedSpotId = (): SpotId | null => expectedSpotId;

  const isNfcSupported = (): boolean =>
    typeof window !== 'undefined' && 'NDEFReader' in window;

  const startNfcScan = async (): Promise<void> => {
    if (!isNfcSupported()) {
      setNfcStatus('この たんまつは NFCに たいおうしていないよ。QRコードを使ってね！');
      return;
    }
    if (nfcScanning || isLockedOn) return;

    const ReaderCtor = (
      window as unknown as { NDEFReader?: new () => NdefReaderLike }
    ).NDEFReader;
    if (!ReaderCtor) {
      setNfcStatus('この たんまつは NFCに たいおうしていないよ。QRコードを使ってね！');
      return;
    }

    stopNfcScan();
    nfcAbortController = new AbortController();
    nfcScanning = true;
    setNfcStatus('NFCタグに スマホを ぴたっと かざしてね…');

    try {
      const ndef = new ReaderCtor();
      await ndef.scan({ signal: nfcAbortController.signal });

      ndef.addEventListener(
        'reading',
        (event: Event) => {
          if (isLockedOn) return;
          const readingEvent = event as NdefReadingEventLike;
          const records = readingEvent.message?.records ?? [];
          let matchedSpot: SpotConfig | null = null;

          for (const record of records) {
            if (
              record.recordType === 'url' ||
              record.recordType === 'text' ||
              record.data
            ) {
              const decoded = decodeNdefRecordText(record);
              const candidate = resolveSpotFromInput(decoded);
              if (candidate) {
                matchedSpot = candidate;
                break;
              }
            }
          }

          if (matchedSpot) {
            setNfcStatus(`「${matchedSpot.shortName}」を NFCで はっけん！`);
            triggerLockOn(matchedSpot, 'nfc');
          } else {
            options.feedbackEl.textContent =
              'かえるまつりの NFCタグじゃないみたい。もういちど かざしてね！';
          }
        },
        { signal: nfcAbortController.signal }
      );

      ndef.addEventListener(
        'readingerror',
        () => {
          if (isLockedOn) return;
          options.feedbackEl.textContent =
            'NFCが よみとれなかったよ。もういちど ゆっくり かざしてね！';
        },
        { signal: nfcAbortController.signal }
      );
    } catch (err) {
      nfcScanning = false;
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        setNfcStatus('NFCを かいしできなかったよ。QRコードか 4けたの すうじを つかってね！');
      }
    }
  };

  return {
    start,
    stop,
    decodeFile,
    getExpectedSpotId,
    isNfcSupported,
    startNfcScan,
    stopNfcScan
  };
}
