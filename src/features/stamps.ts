import type { SpotConfig } from '../data/spots';

export function getMascotAssetForProgress(stampCount: number, motionEnabled: boolean): string {
  const base = import.meta.env.BASE_URL || './';
  if (stampCount >= 4) return `${base}assets/frog-award.webp`;
  if (stampCount === 3) return `${base}assets/frog-warm.webp`;
  if (stampCount >= 1) return `${base}assets/frog-cheer.webp`;
  return motionEnabled ? `${base}assets/mascot-dance.gif` : `${base}assets/frog-welcome.webp`;
}

export function buildKaeruStampSvg(spot: SpotConfig, animateNow: boolean): string {
  const v = spot.stampVariant;
  let extraDecor = '';
  let mouthPath = '';
  let eyeLeft = '<line x1="35" y1="36" x2="43" y2="36" stroke="#1A1A1C" stroke-width="3" stroke-linecap="round"/>';
  let eyeRight = '<line x1="57" y1="36" x2="65" y2="36" stroke="#1A1A1C" stroke-width="3" stroke-linecap="round"/>';

  if (v === 'ennichi') {
    extraDecor =
      '<path d="M29 31 Q50 25 71 31" fill="none" stroke="#C9171E" stroke-width="4"/>' +
      '<circle cx="50" cy="27" r="3.5" fill="#FFFFFF" stroke="#C9171E" stroke-width="2"/>' +
      '<circle cx="77" cy="24" r="6" fill="none" stroke="#C9171E" stroke-width="2"/>';
    mouthPath = '<path d="M36 47 Q50 58 64 47 Z" fill="rgba(201,23,30,0.22)" stroke="#C9171E" stroke-width="2.2"/>';
  } else if (v === 'shinsa') {
    eyeLeft = '<path d="M39 32 L39 40 M35 36 L43 36" stroke="#C9171E" stroke-width="2.6"/>';
    eyeRight = '<path d="M61 32 L61 40 M57 36 L65 36" stroke="#C9171E" stroke-width="2.6"/>';
    extraDecor = '<path d="M21 18 L21 44 M21 19 L33 24 L21 29" fill="rgba(201,23,30,0.2)" stroke="#C9171E" stroke-width="2.2"/>';
    mouthPath = '<path d="M37 48 Q50 56 63 48" fill="none" stroke="#C9171E" stroke-width="2.5" stroke-linecap="round"/>';
  } else if (v === 'booth') {
    mouthPath =
      '<path d="M34 46 Q50 43 66 46" fill="none" stroke="#C9171E" stroke-width="2.3"/>' +
      '<path d="M43 46 Q41 56 50 54 Q55 52 57 46" fill="rgba(201,23,30,0.28)" stroke="#C9171E" stroke-width="2"/>';
    extraDecor =
      '<circle cx="24" cy="24" r="4" fill="none" stroke="#C9171E" stroke-width="2"/>' +
      '<circle cx="76" cy="24" r="4" fill="none" stroke="#C9171E" stroke-width="2"/>';
  } else {
    eyeLeft = '<path d="M35 37 Q39 32 43 37" fill="none" stroke="#1A1A1C" stroke-width="2.6" stroke-linecap="round"/>';
    eyeRight = '<path d="M57 37 Q61 32 65 37" fill="none" stroke="#1A1A1C" stroke-width="2.6" stroke-linecap="round"/>';
    mouthPath =
      '<path d="M36 46 Q50 55 64 46" fill="none" stroke="#C9171E" stroke-width="2.4"/>' +
      '<path d="M55 49 Q61 55 64 49" fill="rgba(201,23,30,0.3)" stroke="#C9171E" stroke-width="1.8"/>';
    extraDecor = '<path d="M23 30 Q21 23 24 18 M77 30 Q75 23 78 18" fill="none" stroke="#C9171E" stroke-width="2" stroke-linecap="round"/>';
  }

  const cls = `kaeru-stamp-svg${animateNow ? ' just-stamped' : ''}`;
  return (
    `<svg class="${cls}" viewBox="0 0 100 100" role="img" aria-label="${spot.shortName} かえるスタンプ押印済み">` +
    '<rect x="4" y="4" width="92" height="92" rx="4" fill="rgba(201,23,30,0.06)" stroke="#C9171E" stroke-width="4.2"/>' +
    '<rect x="10" y="10" width="80" height="80" rx="2" fill="none" stroke="#C9171E" stroke-width="1.5"/>' +
    '<path d="M31 44 C27 36 30 25 39 25 C43 25 46 28 47 31 L53 31 C54 28 57 25 61 25 C70 25 73 36 69 44 C73 48 68 57 50 57 C32 57 27 48 31 44 Z" fill="rgba(188,205,93,0.22)" stroke="#C9171E" stroke-width="2.6"/>' +
    '<circle cx="39" cy="36" r="7.5" fill="#FFF9DB" stroke="#C9171E" stroke-width="2.2"/>' +
    '<circle cx="61" cy="36" r="7.5" fill="#FFF9DB" stroke="#C9171E" stroke-width="2.2"/>' +
    eyeLeft +
    eyeRight +
    '<ellipse cx="33" cy="44" rx="3.2" ry="1.8" fill="rgba(201,23,30,0.45)"/>' +
    '<ellipse cx="67" cy="44" rx="3.2" ry="1.8" fill="rgba(201,23,30,0.45)"/>' +
    '<circle cx="48.5" cy="41" r="1" fill="#C9171E"/>' +
    '<circle cx="51.5" cy="41" r="1" fill="#C9171E"/>' +
    mouthPath +
    extraDecor +
    '<line x1="15" y1="62" x2="85" y2="62" stroke="#C9171E" stroke-width="1.3"/>' +
    `<text x="50" y="75" text-anchor="middle" fill="#C9171E" font-family="Zen Kaku Gothic New, BIZ UDPGothic, sans-serif" font-weight="900" font-size="12.2">${spot.sealLabel}</text>` +
    '<text x="50" y="86" text-anchor="middle" fill="#C9171E" font-family="Noto Sans Mono, monospace" font-weight="700" font-size="7.5">2027.02.28 SAKAI</text>' +
    '</svg>'
  );
}
