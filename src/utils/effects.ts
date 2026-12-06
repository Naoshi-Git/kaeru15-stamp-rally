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
    if (Number.isNaN(d.getTime())) return '済';
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  } catch {
    return '済';
  }
}

let audioCtx: AudioContext | null = null;

export function playStampChime(isComplete: boolean, enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const notes = isComplete ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    notes.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.16, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.18);
    });
  } catch {
    // Ignore audio context restriction
  }
}

let confettiRaf: number | null = null;

export function launchConfetti(pieceCount: number, enabled: boolean): void {
  if (!enabled || typeof document === 'undefined') return;
  const canvas = document.getElementById('confettiCanvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  if (confettiRaf !== null) cancelAnimationFrame(confettiRaf);

  const colors = ['#FFD43D', '#C9171E', '#2D4B22', '#BCCD5D', '#C8961E'];
  const pieces = Array.from({ length: pieceCount }, (_, i) => ({
    x: canvas.width * (0.2 + Math.random() * 0.6),
    y: canvas.height * 0.28,
    vx: (Math.random() - 0.5) * 10,
    vy: -6 - Math.random() * 8,
    w: 11 + Math.random() * 9,
    h: 5 + Math.random() * 4,
    rot: Math.random() * 6.28,
    vrot: (Math.random() - 0.5) * 0.22,
    col: colors[i % colors.length],
    life: 0,
    max: 68 + Math.floor(Math.random() * 28)
  }));

  const tick = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let active = 0;
    for (const p of pieces) {
      p.life += 1;
      if (p.life >= p.max) continue;
      active += 1;
      p.x += p.vx;
      p.vy += 0.32;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.col;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (active > 0) {
      confettiRaf = requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      confettiRaf = null;
    }
  };
  confettiRaf = requestAnimationFrame(tick);
}
