export function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function formatTimeHM(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return 'ゲット';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return 'ゲット';
  }
}

export function canAnimate(motionEnabled: boolean): boolean {
  if (!motionEnabled) return false;
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return false;
  }
  return true;
}

export const HAPTIC_PATTERNS = {
  tap: [35, 25, 45] as number[],
  lockOn: [50, 35, 75] as number[],
  pressTick: [32] as number[],
  pressHalf: [45, 25, 45] as number[],
  stampImpact: [95, 45, 140] as number[],
  mismatch: [75, 55, 75] as number[],
  complete: [80, 40, 80, 40, 140, 60, 200] as number[],
  redeem: [60, 35, 90, 40, 160] as number[]
} as const;

export function isHapticSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function unlockAudioContext(): void {
  try {
    getAudioContext();
  } catch {
    // Ignore audio context restriction
  }
}

export function triggerHaptic(pattern: number | number[], enabled: boolean): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore unsupported or blocked haptics
  }
}

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function playLockOnSound(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp two-tone electronic lock-on ("ピピッ！")
    const tones = [
      { freq: 880, start: 0, dur: 0.065, gain: 0.14 },
      { freq: 1318.51, start: 0.075, dur: 0.1, gain: 0.17 }
    ];

    for (const tone of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(tone.freq, now + tone.start);
      gain.gain.setValueAtTime(0.001, now + tone.start);
      gain.gain.linearRampToValueAtTime(tone.gain, now + tone.start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + tone.start + tone.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + tone.start);
      osc.stop(now + tone.start + tone.dur + 0.015);
    }
  } catch {
    // Ignore audio context restriction
  }
}

export function playPressTickSound(progress: number, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, progress));

    // Rising playful "ポンポン" tick as stamp is pressed down
    const baseFreq = 310 + clamped * 460;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = clamped >= 0.95 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(
      clamped >= 0.95 ? baseFreq * 0.45 : baseFreq * 1.18,
      now + (clamped >= 0.95 ? 0.11 : 0.065)
    );

    const peakGain = clamped >= 0.95 ? 0.22 : 0.12 + clamped * 0.05;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (clamped >= 0.95 ? 0.13 : 0.075));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (clamped >= 0.95 ? 0.14 : 0.085));
  } catch {
    // Ignore audio context restriction
  }
}

export function playStampSound(isComplete: boolean, enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Playful stamp thump ("ポンッ！")
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(195, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
    thumpGain.gain.setValueAtTime(0.24, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(ctx.destination);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.14);

    if (isComplete) {
      // 4/4 Complete fanfare: cheerful rising chords
      const melody = [
        { freq: 523.25, t: 0.1, dur: 0.16 }, // C5
        { freq: 659.25, t: 0.2, dur: 0.16 }, // E5
        { freq: 783.99, t: 0.3, dur: 0.18 }, // G5
        { freq: 1046.5, t: 0.42, dur: 0.42 } // C6
      ];
      for (const note of melody) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(note.freq, now + note.t);
        gain.gain.setValueAtTime(0.18, now + note.t);
        gain.gain.exponentialRampToValueAtTime(0.001, now + note.t + note.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.t);
        osc.stop(now + note.t + note.dur + 0.02);
      }
      // Final bright harmony overtone
      [659.25, 783.99].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + 0.42);
        gain.gain.setValueAtTime(0.1, now + 0.42);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.84);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + 0.42);
        osc.stop(now + 0.86);
      });
    } else {
      // Single stamp: sparkling rising arpeggio
      const sparkles = [587.33, 739.99, 880, 1174.66];
      sparkles.forEach((freq, idx) => {
        const start = now + 0.11 + idx * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.15, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.2);
      });
    }
  } catch {
    // Ignore audio context restriction
  }
}

export function playStampCardAnimation(
  cardEl: HTMLElement | null,
  animateAllowed: boolean
): void {
  if (!cardEl || !animateAllowed) return;
  cardEl.classList.remove('is-just-stamped');
  requestAnimationFrame(() => {
    cardEl.classList.add('is-just-stamped');
  });
  window.setTimeout(() => {
    cardEl.classList.remove('is-just-stamped');
  }, 950);
}

export function triggerCompleteCardShimmer(
  gridEl: HTMLElement | null,
  animateAllowed: boolean
): void {
  if (!gridEl || !animateAllowed) return;
  const cards = Array.from(gridEl.querySelectorAll<HTMLElement>('.stamp-cell'));
  cards.forEach((card, idx) => {
    window.setTimeout(() => {
      card.classList.add('is-complete-shimmer');
      window.setTimeout(() => card.classList.remove('is-complete-shimmer'), 900);
    }, 280 + idx * 110);
  });
}

type ConfettiShape = 'star' | 'petal' | 'ribbon' | 'circle';

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  flutterPhase: number;
  flutterSpeed: number;
  color: string;
  shape: ConfettiShape;
  life: number;
  maxLife: number;
}

let confettiRaf: number | null = null;

function drawStar(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
    const innerAngle = outerAngle + Math.PI / 5;
    const ox = Math.cos(outerAngle) * r;
    const oy = Math.sin(outerAngle) * r;
    const ix = Math.cos(innerAngle) * (r * 0.45);
    const iy = Math.sin(innerAngle) * (r * 0.45);
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.85, -r * 0.4, r * 0.85, r * 0.65, 0, r);
  ctx.bezierCurveTo(-r * 0.85, r * 0.65, -r * 0.85, -r * 0.4, 0, -r);
  ctx.closePath();
  ctx.fill();
}

function drawPiece(ctx: CanvasRenderingContext2D, p: ConfettiPiece): void {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.fillStyle = p.color;
  const fadeStart = p.maxLife * 0.72;
  ctx.globalAlpha =
    p.life < fadeStart ? 1 : Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart));

  if (p.shape === 'star') {
    drawStar(ctx, p.size * 0.62);
  } else if (p.shape === 'petal') {
    drawPetal(ctx, p.size * 0.6);
  } else if (p.shape === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, p.size * 0.36, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(-p.size * 0.65, -p.size * 0.25, p.size * 1.3, p.size * 0.5);
  }
  ctx.restore();
}

export function stopConfetti(): void {
  if (confettiRaf !== null) {
    cancelAnimationFrame(confettiRaf);
    confettiRaf = null;
  }
  if (typeof document === 'undefined') return;
  const canvas = document.getElementById('confettiCanvas') as HTMLCanvasElement | null;
  const ctx = canvas?.getContext('2d');
  if (canvas && ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}

export function launchRichConfetti(mode: 'stamp' | 'complete', animateAllowed: boolean): void {
  if (!animateAllowed || typeof document === 'undefined') return;
  const canvas = document.getElementById('confettiCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (confettiRaf !== null) cancelAnimationFrame(confettiRaf);

  const palette = ['#FFD43D', '#C83E2B', '#1E6B47', '#BCCD5D', '#1E4D8C', '#E88B28', '#F472B6'];
  const shapes: readonly ConfettiShape[] = ['star', 'petal', 'ribbon', 'circle'];

  const pieces: ConfettiPiece[] = [];
  const total = mode === 'complete' ? 88 : 42;

  for (let i = 0; i < total; i += 1) {
    let x: number;
    let y: number;
    let vx: number;
    let vy: number;

    if (mode === 'complete') {
      // Two-side cracker bursts from lower-left and lower-right corners
      const fromLeft = i % 2 === 0;
      x = fromLeft ? w * 0.08 : w * 0.92;
      y = h * (0.72 + Math.random() * 0.15);
      const speed = 10 + Math.random() * 9;
      const angle = fromLeft
        ? -Math.PI * (0.28 + Math.random() * 0.22)
        : -Math.PI * (0.5 + Math.random() * 0.22);
      vx = Math.cos(angle) * speed;
      vy = Math.sin(angle) * speed - 2;
    } else {
      x = w * (0.25 + Math.random() * 0.5);
      y = h * 0.34;
      vx = (Math.random() - 0.5) * 10;
      vy = -6 - Math.random() * 7;
    }

    pieces.push({
      x,
      y,
      vx,
      vy,
      size: 9 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.22,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterSpeed: 0.08 + Math.random() * 0.08,
      color: palette[i % palette.length],
      shape: shapes[i % shapes.length],
      life: 0,
      maxLife: (mode === 'complete' ? 92 : 66) + Math.floor(Math.random() * 26)
    });
  }

  const tick = () => {
    ctx.clearRect(0, 0, w, h);
    let active = 0;

    for (const p of pieces) {
      p.life += 1;
      if (p.life >= p.maxLife) continue;
      active += 1;

      p.vx *= 0.985; // Air resistance
      p.vy = p.vy * 0.99 + 0.28; // Gravity + slight drag
      p.flutterPhase += p.flutterSpeed;
      p.x += p.vx + Math.sin(p.flutterPhase) * 0.9;
      p.y += p.vy;
      p.rot += p.vrot;

      drawPiece(ctx, p);
    }

    if (active > 0) {
      confettiRaf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, w, h);
      confettiRaf = null;
    }
  };

  confettiRaf = requestAnimationFrame(tick);
}
