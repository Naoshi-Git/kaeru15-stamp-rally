import type * as LeafletNS from 'leaflet';
import type { SpotId } from '../config/eventData';

export interface VenueMapCallbacks {
  onSelectSpot: (spotId: SpotId) => void;
}

export interface VenueMapController {
  mountDaisenMap(container: HTMLElement, stampedIds: ReadonlySet<SpotId>, callbacks: VenueMapCallbacks): void;
  updateDaisenStamps(stampedIds: ReadonlySet<SpotId>): void;
  mountAccessMap(container: HTMLElement): void;
  invalidateSize(): void;
  destroy(): void;
}

type LatLngTuple = readonly [number, number];
type DaisenViewMode = 'real' | 'illust';
type AccessViewMode = 'real' | 'route';
type LeafletModule = typeof LeafletNS;

interface DaisenSpotMeta {
  readonly id: SpotId;
  readonly order: number;
  readonly label: string;
  readonly labelHtml: string;
  readonly shortPinLabel: string;
  readonly areaHint: string;
  readonly coords: LatLngTuple;
  readonly svgX: number;
  readonly svgY: number;
}

interface FacilityPinMeta {
  readonly id: string;
  readonly kind: 'hq' | 'toilet' | 'landmark' | 'station';
  readonly badge: string;
  readonly name: string;
  readonly desc: string;
  readonly coords: LatLngTuple;
}

interface VenueCardMeta {
  readonly id: 'bigi' | 'koryu' | 'daisen';
  readonly num: string;
  readonly name: string;
  readonly officialName: string;
  readonly address: string;
  readonly timeBadge: string;
  readonly featureBadge: string;
  readonly accessText: string;
  readonly highlights: string;
  readonly coords: LatLngTuple;
  readonly isMain: boolean;
}

const GSI_PALE_TILE_URL = 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png';
const GSI_ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>';

const DAISEN_CENTER: LatLngTuple = [34.5586, 135.4824];
const DAISEN_BOUNDS: readonly [LatLngTuple, LatLngTuple] = [
  [34.5535, 135.475],
  [34.5645, 135.495],
];

const DAISEN_SPOTS: readonly DaisenSpotMeta[] = [
  {
    id: 'ennichi',
    order: 1,
    label: 'えんにち・ふわふわ遊具',
    labelHtml: 'えんにち・ふわふわ<ruby>遊具<rt>ゆうぐ</rt></ruby>',
    shortPinLabel: 'えんにち',
    areaHint: '広場のにしがわ・あそびエリア',
    coords: [34.5585, 135.4817],
    svgX: 112,
    svgY: 188,
  },
  {
    id: 'stage',
    order: 2,
    label: 'ステージ・審査員席ちかく',
    labelHtml: 'ステージ・<ruby>審査員席<rt>しんさいんせき</rt></ruby>ちかく',
    shortPinLabel: 'ステージ',
    areaHint: '大芝生広場 北よりステージまえ',
    coords: [34.5588, 135.4824],
    svgX: 196,
    svgY: 128,
  },
  {
    id: 'yosakoi',
    order: 3,
    label: 'よさこいブース・はっぴ体験',
    labelHtml: 'よさこいブース・はっぴ<ruby>体験<rt>たいけん</rt></ruby>',
    shortPinLabel: 'よさこい体験',
    areaHint: '広場の手まえがわテント',
    coords: [34.5582, 135.4821],
    svgX: 176,
    svgY: 256,
  },
  {
    id: 'kitchen',
    order: 4,
    label: 'キッチンカー・グルメ',
    labelHtml: 'キッチンカー・グルメ',
    shortPinLabel: 'キッチンカー',
    areaHint: '広場のひがしがわ・園路ぞい',
    coords: [34.5589, 135.4831],
    svgX: 280,
    svgY: 112,
  },
] as const;

const DAISEN_FACILITIES: readonly FacilityPinMeta[] = [
  {
    id: 'hq',
    kind: 'hq',
    badge: '★',
    name: '景品こうかん・本部',
    desc: '大芝生広場の東がわ受付です。スタンプが4つそろったら、ここでごほうびをもらおう！',
    coords: [34.5587, 135.4829],
  },
  {
    id: 'toilet-museum',
    kind: 'toilet',
    badge: 'WC',
    name: 'トイレ（堺市博物館ちかく）',
    desc: '堺市博物館ちかくの公衆トイレです。',
    coords: [34.5589, 135.484],
  },
  {
    id: 'toilet-garden',
    kind: 'toilet',
    badge: 'WC',
    name: 'トイレ（日本庭園ちかく）',
    desc: '日本庭園ちかくの公衆トイレです。',
    coords: [34.5583, 135.4806],
  },
  {
    id: 'toilet-south',
    kind: 'toilet',
    badge: 'WC',
    name: 'トイレ（催し広場みなみ）',
    desc: '催し広場の南がわにある公衆トイレです。',
    coords: [34.5579, 135.4836],
  },
  {
    id: 'dora-ike',
    kind: 'landmark',
    badge: '池',
    name: 'どら池',
    desc: '百舌鳥駅から会場へ向かうときのわかりやすい目印です。',
    coords: [34.5594, 135.4834],
  },
  {
    id: 'museum',
    kind: 'landmark',
    badge: '館',
    name: '堺市博物館',
    desc: '大仙公園の東がわにある博物館。駅からの通り道です。',
    coords: [34.5588, 135.4846],
  },
  {
    id: 'garden',
    kind: 'landmark',
    badge: '庭',
    name: '日本庭園',
    desc: '大芝生広場の西がわにあるきれいな庭園です。',
    coords: [34.5588, 135.4802],
  },
  {
    id: 'mozu-station',
    kind: 'station',
    badge: 'JR',
    name: 'JR百舌鳥駅（西口）',
    desc: '西口から堺市博物館・どら池のまえを通って徒歩約9分で会場に着きます。',
    coords: [34.5584, 135.4892],
  },
] as const;

const MOZU_WALK_ROUTE: readonly LatLngTuple[] = [
  [34.5584, 135.4892],
  [34.5586, 135.4867],
  [34.5589, 135.4847],
  [34.5591, 135.4836],
  [34.5587, 135.4829],
];

const VENUES: readonly VenueCardMeta[] = [
  {
    id: 'bigi',
    num: '1',
    name: 'ビッグ・アイ会場',
    officialName: '国際障害者交流センター ビッグ・アイ 多目的ホール',
    address: '堺市南区茶山台1-8-1',
    timeBadge: '午前の部 10:00〜13:00頃',
    featureBadge: '屋内ホール',
    accessText: '南海泉北線「泉ヶ丘駅」から徒歩約3分',
    highlights: '雨や寒さを気にせずゆったり座って見られる屋内ホール！きれいな照明のもとで迫力いっぱいの演舞を楽しめます。館内トイレや休憩スペースも充実していて親子連れに安心です。',
    coords: [34.4955, 135.5124],
    isMain: false,
  },
  {
    id: 'koryu',
    num: '2',
    name: '交流広場会場',
    officialName: '堺市立ビッグバン前 交流広場',
    address: '堺市南区茶山台1-9-1',
    timeBadge: '10:50〜13:30頃',
    featureBadge: '屋外・駅ちか',
    accessText: '南海泉北線「泉ヶ丘駅」徒歩約3分（ビッグ・アイから徒歩1〜2分）',
    highlights: 'ビッグ・アイのすぐおとなり！青空のした、踊り子さんを間近で応援できる元気いっぱいの屋外ステージです。2つの会場を行き来して楽しめます。',
    coords: [34.4949, 135.5137],
    isMain: false,
  },
  {
    id: 'daisen',
    num: '3',
    name: '大仙公園会場',
    officialName: '大仙公園 大芝生広場',
    address: '堺市堺区百舌鳥夕雲町2丁204',
    timeBadge: 'メイン会場 12:50〜18:00頃',
    featureBadge: 'スタンプラリー開催',
    accessText: 'JR阪和線「百舌鳥駅」西口より徒歩約9分',
    highlights: 'スタンプラリー・えんにち・ふわふわ遊具・キッチンカーが大集合するメイン会場！夕方のみんなで踊るフィナーレまで、親子で1日じゅう楽しめます。',
    coords: [34.5586, 135.4824],
    isMain: true,
  },
] as const;

const NANKAI_SENBOKU_ROUTE: readonly LatLngTuple[] = [
  [34.4967, 135.5127], // 泉ヶ丘駅
  [34.5245, 135.5095], // 深井駅付近
  [34.5567, 135.5067], // 中百舌鳥駅
  [34.565, 135.4944], // 三国ヶ丘駅
];

const JR_HANWA_ROUTE: readonly LatLngTuple[] = [
  [34.565, 135.4944], // 三国ヶ丘駅
  [34.5584, 135.4892], // 百舌鳥駅
];

let leafletLoaderPromise: Promise<LeafletModule> | null = null;

async function loadLeaflet(): Promise<LeafletModule> {
  if (!leafletLoaderPromise) {
    leafletLoaderPromise = Promise.all([
      import('leaflet'),
      import('leaflet/dist/leaflet.css'),
    ]).then(([mod]) => {
      const maybeDefault = (mod as unknown as { default?: LeafletModule }).default;
      return maybeDefault && typeof maybeDefault.map === 'function' ? maybeDefault : mod;
    });
  }
  return leafletLoaderPromise;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function haversineMeters(a: LatLngTuple, b: LatLngTuple): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371000;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildGoogleMapsDirUrl(coords: LatLngTuple): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${coords[0]},${coords[1]}`;
}

function buildSpotPinHtml(spot: DaisenSpotMeta, stamped: boolean): string {
  const stateClass = stamped ? 'is-stamped' : 'is-unstamped';
  const badgeText = stamped ? '✓' : String(spot.order);
  const statusAria = stamped ? 'ゲットずみ' : 'まだだよ';
  return (
    `<button type="button" class="vmap-spot-pin ${stateClass}" data-spot-id="${spot.id}" ` +
    `aria-label="${spot.order}. ${spot.label}（${statusAria}）タップしてくわしくみる">` +
    `<span class="vmap-spot-pin-badge" aria-hidden="true">${badgeText}</span>` +
    `<span class="vmap-spot-pin-label">${spot.shortPinLabel}</span>` +
    '</button>'
  );
}

function buildFacilityPinHtml(poi: FacilityPinMeta): string {
  return (
    `<div class="vmap-poi-pin vmap-poi-pin--${poi.kind}" aria-label="${poi.name}">` +
    `<span aria-hidden="true">${poi.badge}</span>` +
    `<span>${poi.name.replace(/（.*）/, '')}</span>` +
    '</div>'
  );
}

function buildFacilityPopupHtml(poi: FacilityPinMeta): string {
  return `<p class="vmap-popup-title">${poi.name}</p><p class="vmap-popup-desc">${poi.desc}</p>`;
}

function buildVenuePinHtml(venue: VenueCardMeta): string {
  const mainClass = venue.isMain ? ' vmap-venue-pin--main' : '';
  return (
    `<div class="vmap-venue-pin${mainClass}">` +
    `<span class="vmap-venue-pin-num" aria-hidden="true">${venue.num}</span>` +
    `<span>${venue.name}</span>` +
    '</div>'
  );
}

function buildVenuePopupHtml(venue: VenueCardMeta): string {
  return (
    `<p class="vmap-popup-title">${venue.name}</p>` +
    `<p class="vmap-popup-meta">${venue.timeBadge} ／ ${venue.featureBadge}</p>` +
    `<p class="vmap-popup-desc">${venue.accessText}</p>`
  );
}

function buildDaisenIllustrationSvg(stampedIds: ReadonlySet<SpotId>): string {
  const spotGroups = DAISEN_SPOTS.map((spot) => {
    const stamped = stampedIds.has(spot.id);
    const fillBg = stamped ? '#EDF3E4' : '#FFFDF8';
    const strokeCol = stamped ? '#166534' : '#C9171E';
    const badgeCol = stamped ? '#166534' : '#C9171E';
    const statusText = stamped ? '✓ ゲット!' : `SPOT ${spot.order}`;
    const cardW = 104;
    const cardH = 44;
    const left = spot.svgX - cardW / 2;
    const top = spot.svgY - cardH / 2;

    return `
      <g class="vmap-svg-spot" data-spot-id="${spot.id}" tabindex="0" role="button" aria-label="${spot.order}. ${spot.label}（${stamped ? 'ゲットずみ' : 'まだだよ'}）">
        <rect x="${left - 4}" y="${top - 4}" width="${cardW + 8}" height="${cardH + 8}" rx="10" fill="transparent"/>
        <rect class="vmap-svg-spot-card" x="${left}" y="${top}" width="${cardW}" height="${cardH}" rx="8" fill="${fillBg}" stroke="${strokeCol}" stroke-width="2.4"/>
        <rect x="${left + 5}" y="${top + 4}" width="54" height="15" rx="7.5" fill="${badgeCol}"/>
        <text x="${left + 32}" y="${top + 14.5}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">${statusText}</text>
        <text x="${spot.svgX}" y="${top + 33}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1A1A1C">${spot.shortPinLabel}</text>
      </g>`;
  }).join('');

  return `
  <svg class="vmap-illust-svg" viewBox="0 0 400 340" role="img" aria-label="大仙公園 大芝生広場 わかりやすい会場イラスト図">
    <rect x="0" y="0" width="400" height="340" fill="#E9F2DE"/>

    <!-- 園路（白ベージュ） -->
    <path d="M 398 164 Q 340 162 308 134 Q 260 92 184 88 Q 100 84 36 122" fill="none" stroke="#F7F5EE" stroke-width="14" stroke-linecap="round"/>
    <path d="M 308 134 Q 314 218 282 292 Q 214 318 96 294 Q 54 272 56 178" fill="none" stroke="#F7F5EE" stroke-width="11" stroke-linecap="round"/>

    <!-- 大芝生広場 -->
    <rect x="64" y="96" width="246" height="194" rx="28" fill="#CDE5B1" stroke="#6F9A52" stroke-width="2"/>
    <text x="186" y="216" text-anchor="middle" font-size="11" font-weight="800" fill="#2D4B22" opacity="0.55">大芝生広場（おおしばふひろば）</text>

    <!-- どら池（北東） -->
    <path d="M 244 48 C 244 28, 294 20, 318 38 C 334 50, 326 72, 296 74 C 266 76, 244 66, 244 48 Z" fill="#BCE3F7" stroke="#0369A1" stroke-width="1.8"/>
    <text x="286" y="53" text-anchor="middle" font-size="9.5" font-weight="800" fill="#075985">どら池</text>

    <!-- 日本庭園（西） -->
    <rect x="10" y="102" width="46" height="62" rx="8" fill="#D4E8C1" stroke="#2D4B22" stroke-width="1.4"/>
    <text x="33" y="129" text-anchor="middle" font-size="8.5" font-weight="800" fill="#2D4B22">日本</text>
    <text x="33" y="142" text-anchor="middle" font-size="8.5" font-weight="800" fill="#2D4B22">庭園</text>

    <!-- 堺市博物館（東） -->
    <rect x="334" y="100" width="56" height="44" rx="7" fill="#FFFFFF" stroke="#62665E" stroke-width="1.5"/>
    <text x="362" y="119" text-anchor="middle" font-size="8.5" font-weight="800" fill="#1A1A1C">堺市</text>
    <text x="362" y="132" text-anchor="middle" font-size="8.5" font-weight="800" fill="#1A1A1C">博物館</text>

    <!-- JR百舌鳥駅からの徒歩ルート破線 -->
    <path d="M 396 164 Q 344 162 312 146 L 282 178" fill="none" stroke="#8C331E" stroke-width="3" stroke-dasharray="6,4" stroke-linecap="round"/>
    <rect x="276" y="152" width="118" height="22" rx="11" fill="#0369A1"/>
    <text x="335" y="166.5" text-anchor="middle" font-size="8" font-weight="800" fill="#FFFFFF">← JR百舌鳥駅 徒歩約9分</text>

    <!-- ステージ目印（北寄り） -->
    <rect x="158" y="76" width="76" height="22" rx="5" fill="#2D4B22"/>
    <text x="196" y="90.5" text-anchor="middle" font-size="9" font-weight="800" fill="#FFF102">★ ステージ</text>

    <!-- 景品こうかん・本部（東側受付） -->
    <rect x="220" y="176" width="90" height="32" rx="7" fill="#2D4B22" stroke="#FFF102" stroke-width="2"/>
    <text x="265" y="190" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFF102">★ ごほうび</text>
    <text x="265" y="201.5" text-anchor="middle" font-size="8" font-weight="800" fill="#FFFFFF">こうかん・本部</text>

    <!-- トイレ 3箇所 -->
    <g>
      <rect x="14" y="200" width="44" height="24" rx="6" fill="#1D4ED8"/>
      <text x="36" y="215.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">WC トイレ</text>

      <rect x="334" y="190" width="54" height="24" rx="6" fill="#1D4ED8"/>
      <text x="361" y="205.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">WC トイレ</text>

      <rect x="268" y="294" width="60" height="24" rx="6" fill="#1D4ED8"/>
      <text x="298" y="309.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#FFFFFF">WC トイレ</text>
    </g>

    <!-- 木のアクセント -->
    <g fill="#7FA668" stroke="#2D4B22" stroke-width="1">
      <circle cx="96" cy="54" r="12"/><circle cx="114" cy="48" r="10"/>
      <circle cx="358" cy="54" r="13"/><circle cx="376" cy="64" r="10"/>
      <circle cx="32" cy="274" r="13"/><circle cx="52" cy="286" r="10"/>
    </g>

    <!-- 北方位マーク -->
    <g transform="translate(30, 32)">
      <circle r="18" fill="#FFFFFF" stroke="#2D4B22" stroke-width="1.6"/>
      <polygon points="0,-12 4.5,-2 -4.5,-2" fill="#C9171E"/>
      <text x="0" y="10" text-anchor="middle" font-size="8.5" font-weight="900" fill="#2D4B22">きた</text>
    </g>

    <!-- 4つのスタンプスポット -->
    ${spotGroups}
  </svg>`;
}

function buildAccessRouteSvg(): string {
  return `
  <svg class="vmap-illust-svg" viewBox="0 0 400 280" role="img" aria-label="泉ヶ丘エリアと大仙公園会場の電車乗換ルート図">
    <rect x="0" y="0" width="400" height="280" fill="#F7F5EE"/>

    <!-- 南エリア（泉ヶ丘） -->
    <rect x="14" y="14" width="372" height="72" rx="10" fill="#FFF9E0" stroke="#8A5A00" stroke-width="1.8"/>
    <rect x="24" y="22" width="128" height="20" rx="10" fill="#8A5A00"/>
    <text x="88" y="35.5" text-anchor="middle" font-size="9" font-weight="800" fill="#FFFFFF">午前の部（泉ヶ丘エリア）</text>
    <text x="26" y="58" font-size="11" font-weight="800" fill="#1A1A1C">① ビッグ・アイ会場 ⇔ ② 交流広場会場</text>
    <text x="26" y="74" font-size="9" font-weight="700" fill="#4B4E47">2つはすぐおとなり（徒歩1〜2分）！ 泉ヶ丘駅から徒歩約3分</text>

    <!-- 路線ライン -->
    <line x1="88" y1="86" x2="88" y2="146" stroke="#2D4B22" stroke-width="5"/>
    <line x1="88" y1="146" x2="88" y2="196" stroke="#0369A1" stroke-width="5"/>

    <!-- 泉ヶ丘駅ノード -->
    <circle cx="88" cy="100" r="7" fill="#FFFFFF" stroke="#2D4B22" stroke-width="3"/>
    <text x="104" y="104" font-size="10.5" font-weight="800" fill="#2D4B22">南海泉北線「泉ヶ丘駅」</text>
    <text x="104" y="119" font-size="9" font-weight="700" fill="#4B4E47">乗車 約12分</text>

    <!-- 三国ヶ丘駅（のりかえ） -->
    <circle cx="88" cy="146" r="8" fill="#FFF102" stroke="#1A1A1C" stroke-width="2.5"/>
    <text x="104" y="144" font-size="10.5" font-weight="800" fill="#1A1A1C">「三国ヶ丘駅」でのりかえ</text>
    <text x="104" y="159" font-size="9" font-weight="700" fill="#075985">JR阪和線へ（乗車 約1分）</text>

    <!-- のんびり散歩ルート（右側点線） -->
    <path d="M 270 146 Q 350 146 350 198" fill="none" stroke="#8C331E" stroke-width="2.2" stroke-dasharray="5,4"/>
    <rect x="262" y="154" width="124" height="32" rx="6" fill="#EDF3E4" stroke="#2D4B22" stroke-width="1.2"/>
    <text x="324" y="168" text-anchor="middle" font-size="8" font-weight="800" fill="#2D4B22">のんびり散歩もOK</text>
    <text x="324" y="180" text-anchor="middle" font-size="7.5" font-weight="700" fill="#4B4E47">古墳ぞい徒歩約23分</text>

    <!-- 百舌鳥駅 -->
    <circle cx="88" cy="184" r="7" fill="#FFFFFF" stroke="#0369A1" stroke-width="3"/>
    <text x="104" y="188" font-size="10.5" font-weight="800" fill="#075985">JR阪和線「百舌鳥駅」西口（徒歩約9分）</text>

    <!-- 北エリア（大仙公園） -->
    <rect x="14" y="198" width="372" height="68" rx="10" fill="#FDF1F1" stroke="#C9171E" stroke-width="2"/>
    <rect x="24" y="206" width="144" height="20" rx="10" fill="#C9171E"/>
    <text x="96" y="219.5" text-anchor="middle" font-size="9" font-weight="800" fill="#FFFFFF">メイン会場（12:50〜18:00頃）</text>
    <text x="26" y="242" font-size="11.5" font-weight="800" fill="#1A1A1C">③ 大仙公園会場（大芝生広場）</text>
    <text x="26" y="257" font-size="9" font-weight="700" fill="#4B4E47">スタンプラリー・えんにち・キッチンカー・フィナーレ！</text>
  </svg>`;
}

export function createVenueMapController(): VenueMapController {
  let destroyed = false;

  // Daisen Park state
  let daisenMountSeq = 0;
  let daisenContainer: HTMLElement | null = null;
  let daisenCallbacks: VenueMapCallbacks | null = null;
  let currentStampedIds: Set<SpotId> = new Set();
  let daisenMode: DaisenViewMode = 'real';
  let daisenLeafletMap: LeafletNS.Map | null = null;
  let daisenTileLayer: LeafletNS.TileLayer | null = null;
  const daisenSpotMarkers = new Map<SpotId, LeafletNS.Marker>();
  let userLocationMarker: LeafletNS.Marker | null = null;
  let geoWatchId: number | null = null;

  // Daisen DOM refs
  let daisenRealHost: HTMLElement | null = null;
  let daisenIllustHost: HTMLElement | null = null;
  let daisenOfflineBanner: HTMLElement | null = null;
  let daisenGpsBanner: HTMLElement | null = null;
  let daisenGpsBtn: HTMLButtonElement | null = null;
  let daisenModeRealBtn: HTMLButtonElement | null = null;
  let daisenModeIllustBtn: HTMLButtonElement | null = null;
  let daisenQuickGrid: HTMLElement | null = null;

  // Access map state
  let accessMountSeq = 0;
  let accessMode: AccessViewMode = 'real';
  let accessLeafletMap: LeafletNS.Map | null = null;
  let accessTileLayer: LeafletNS.TileLayer | null = null;
  let accessRealHost: HTMLElement | null = null;
  let accessRouteHost: HTMLElement | null = null;
  let accessOfflineBanner: HTMLElement | null = null;
  let accessModeRealBtn: HTMLButtonElement | null = null;
  let accessModeRouteBtn: HTMLButtonElement | null = null;

  function stopGeolocation(): void {
    if (geoWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchId);
    }
    geoWatchId = null;
    if (userLocationMarker && daisenLeafletMap) {
      userLocationMarker.removeFrom(daisenLeafletMap);
    }
    userLocationMarker = null;
    if (daisenGpsBtn) {
      daisenGpsBtn.classList.remove('is-tracking');
      daisenGpsBtn.setAttribute('aria-pressed', 'false');
      daisenGpsBtn.textContent = 'いまどこ？';
    }
  }

  function showGpsBanner(message: string, showRecenter: boolean): void {
    if (!daisenGpsBanner) return;
    daisenGpsBanner.classList.remove('vmap-hidden');
    daisenGpsBanner.innerHTML = '';

    const p = document.createElement('p');
    p.className = 'vmap-banner-text';
    p.textContent = message;
    daisenGpsBanner.appendChild(p);

    if (showRecenter) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vmap-banner-action';
      btn.textContent = '大仙公園にもどる';
      btn.addEventListener('click', () => {
        if (daisenLeafletMap) {
          daisenLeafletMap.setView([DAISEN_CENTER[0], DAISEN_CENTER[1]], 17, { animate: true });
        }
      });
      daisenGpsBanner.appendChild(btn);
    }
  }

  function hideGpsBanner(): void {
    if (!daisenGpsBanner) return;
    daisenGpsBanner.classList.add('vmap-hidden');
    daisenGpsBanner.innerHTML = '';
  }

  function teardownDaisen(): void {
    daisenMountSeq += 1;
    stopGeolocation();
    daisenSpotMarkers.clear();
    if (daisenLeafletMap) {
      daisenLeafletMap.remove();
      daisenLeafletMap = null;
    }
    daisenTileLayer = null;
    daisenRealHost = null;
    daisenIllustHost = null;
    daisenOfflineBanner = null;
    daisenGpsBanner = null;
    daisenGpsBtn = null;
    daisenModeRealBtn = null;
    daisenModeIllustBtn = null;
    daisenQuickGrid = null;
    daisenContainer = null;
  }

  function teardownAccess(): void {
    accessMountSeq += 1;
    if (accessLeafletMap) {
      accessLeafletMap.remove();
      accessLeafletMap = null;
    }
    accessTileLayer = null;
    accessRealHost = null;
    accessRouteHost = null;
    accessOfflineBanner = null;
    accessModeRealBtn = null;
    accessModeRouteBtn = null;
  }

  function applyDaisenMode(mode: DaisenViewMode, showOfflineNotice = false): void {
    daisenMode = mode;
    const isReal = mode === 'real';

    if (daisenRealHost) {
      daisenRealHost.classList.toggle('vmap-hidden', !isReal);
    }
    if (daisenIllustHost) {
      daisenIllustHost.classList.toggle('vmap-hidden', isReal);
    }
    if (daisenModeRealBtn) {
      daisenModeRealBtn.classList.toggle('is-active', isReal);
      daisenModeRealBtn.setAttribute('aria-pressed', String(isReal));
    }
    if (daisenModeIllustBtn) {
      daisenModeIllustBtn.classList.toggle('is-active', !isReal);
      daisenModeIllustBtn.setAttribute('aria-pressed', String(!isReal));
    }
    if (daisenOfflineBanner) {
      daisenOfflineBanner.classList.toggle('vmap-hidden', !showOfflineNotice);
    }
    if (isReal && daisenLeafletMap) {
      window.requestAnimationFrame(() => {
        daisenLeafletMap?.invalidateSize({ animate: false });
      });
    }
  }

  function renderDaisenIllustration(): void {
    if (!daisenIllustHost) return;
    daisenIllustHost.innerHTML = buildDaisenIllustrationSvg(currentStampedIds);

    const spotNodes = daisenIllustHost.querySelectorAll<SVGGElement>('[data-spot-id]');
    spotNodes.forEach((node) => {
      const spotId = node.dataset.spotId as SpotId | undefined;
      if (!spotId) return;
      const trigger = () => {
        daisenCallbacks?.onSelectSpot(spotId);
      };
      node.addEventListener('click', trigger);
      node.addEventListener('keydown', (evt: KeyboardEvent) => {
        if (evt.key === 'Enter' || evt.key === ' ') {
          evt.preventDefault();
          trigger();
        }
      });
    });
  }

  function renderQuickSpotBar(): void {
    if (!daisenQuickGrid) return;
    daisenQuickGrid.innerHTML = '';

    for (const spot of DAISEN_SPOTS) {
      const stamped = currentStampedIds.has(spot.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vmap-quick-chip${stamped ? ' is-stamped' : ''}`;
      btn.dataset.spotId = spot.id;
      btn.setAttribute(
        'aria-label',
        `${spot.order}. ${spot.label}（${stamped ? 'ゲットずみ' : 'まだだよ'}）`,
      );

      btn.innerHTML =
        `<span class="vmap-quick-num" aria-hidden="true">${stamped ? '✓' : spot.order}</span>` +
        '<span class="vmap-quick-body">' +
        `<span class="vmap-quick-name has-ruby">${spot.labelHtml}</span>` +
        `<span class="vmap-quick-status">${stamped ? 'ゲットずみ！' : 'さがしてみよう'}</span>` +
        '</span>';

      btn.addEventListener('click', () => {
        if (daisenMode === 'real' && daisenLeafletMap) {
          daisenLeafletMap.panTo([spot.coords[0], spot.coords[1]], { animate: true });
        }
        daisenCallbacks?.onSelectSpot(spot.id);
      });

      daisenQuickGrid.appendChild(btn);
    }
  }

  async function initDaisenLeaflet(seq: number): Promise<void> {
    if (!daisenRealHost) return;

    try {
      const L = await loadLeaflet();
      if (destroyed || seq !== daisenMountSeq || !daisenRealHost) return;

      const map = L.map(daisenRealHost, {
        center: [DAISEN_CENTER[0], DAISEN_CENTER[1]],
        zoom: 17,
        minZoom: 15,
        maxZoom: 18,
        maxBounds: [
          [DAISEN_BOUNDS[0][0], DAISEN_BOUNDS[0][1]],
          [DAISEN_BOUNDS[1][0], DAISEN_BOUNDS[1][1]],
        ],
        maxBoundsViscosity: 0.7,
        zoomControl: true,
        attributionControl: true,
      });

      daisenLeafletMap = map;

      let loadedTiles = 0;
      let tileErrors = 0;
      const tileLayer = L.tileLayer(GSI_PALE_TILE_URL, {
        attribution: GSI_ATTRIBUTION,
        maxZoom: 18,
        minZoom: 15,
      });

      tileLayer.on('tileload', () => {
        loadedTiles += 1;
        tileErrors = 0;
      });

      tileLayer.on('tileerror', () => {
        tileErrors += 1;
        if ((loadedTiles === 0 && tileErrors >= 3) || tileErrors >= 6) {
          if (daisenTileLayer && daisenLeafletMap) {
            daisenTileLayer.removeFrom(daisenLeafletMap);
          }
          applyDaisenMode('illust', true);
        }
      });

      tileLayer.addTo(map);
      daisenTileLayer = tileLayer;

      // Walking route from JR Mozu Station (dashed)
      L.polyline(
        MOZU_WALK_ROUTE.map((pt) => [pt[0], pt[1]] as [number, number]),
        {
          color: '#8C331E',
          weight: 4,
          opacity: 0.85,
          dashArray: '8 7',
        },
      )
        .bindPopup(
          '<p class="vmap-popup-title">JR百舌鳥駅からの徒歩ルート</p>' +
            '<p class="vmap-popup-desc">西口から堺市博物館・どら池のまえを通って約9分です。</p>',
        )
        .addTo(map);

      // Facility & landmark pins
      for (const poi of DAISEN_FACILITIES) {
        const icon = L.divIcon({
          className: 'vmap-pin-icon',
          html: buildFacilityPinHtml(poi),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        L.marker([poi.coords[0], poi.coords[1]], {
          icon,
          zIndexOffset: poi.kind === 'hq' ? 250 : 100,
        })
          .bindPopup(buildFacilityPopupHtml(poi))
          .addTo(map);
      }

      // 4 Stamp spot pins
      daisenSpotMarkers.clear();
      for (const spot of DAISEN_SPOTS) {
        const stamped = currentStampedIds.has(spot.id);
        const icon = L.divIcon({
          className: 'vmap-pin-icon',
          html: buildSpotPinHtml(spot, stamped),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        const marker = L.marker([spot.coords[0], spot.coords[1]], {
          icon,
          zIndexOffset: 500,
        }).addTo(map);

        marker.on('click', () => {
          daisenCallbacks?.onSelectSpot(spot.id);
        });

        daisenSpotMarkers.set(spot.id, marker);
      }

      window.requestAnimationFrame(() => {
        if (!destroyed && seq === daisenMountSeq) {
          map.invalidateSize({ animate: false });
        }
      });
    } catch {
      if (!destroyed && seq === daisenMountSeq) {
        applyDaisenMode('illust', true);
      }
    }
  }

  async function toggleGeolocation(): Promise<void> {
    if (geoWatchId !== null) {
      stopGeolocation();
      hideGpsBanner();
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showGpsBanner('この端末では現在地の表示に対応していません。イラスト図もあわせてご活用ください。', false);
      return;
    }

    if (isBrowserOffline()) {
      showGpsBanner('オフラインのため実地図での現在地表示はお休み中です。通信がつながったらお試しください。', false);
      return;
    }

    if (daisenMode !== 'real') {
      applyDaisenMode('real', false);
      if (!daisenLeafletMap) {
        const seq = daisenMountSeq;
        await initDaisenLeaflet(seq);
      }
    }

    if (!daisenLeafletMap) {
      showGpsBanner('実地図の読み込み後に現在地を表示できます。', false);
      return;
    }

    const L = await loadLeaflet();
    if (destroyed || !daisenLeafletMap) return;

    if (daisenGpsBtn) {
      daisenGpsBtn.classList.add('is-tracking');
      daisenGpsBtn.setAttribute('aria-pressed', 'true');
      daisenGpsBtn.textContent = '現在地ON';
    }
    showGpsBanner('いまの場所をさがしています…', false);

    geoWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (destroyed || !daisenLeafletMap) return;
        const userCoords: LatLngTuple = [pos.coords.latitude, pos.coords.longitude];

        if (!userLocationMarker) {
          const userIcon = L.divIcon({
            className: 'vmap-pin-icon',
            html: '<div class="vmap-user-dot" aria-label="あなたの現在地"></div>',
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          });
          userLocationMarker = L.marker([userCoords[0], userCoords[1]], {
            icon: userIcon,
            zIndexOffset: 700,
          }).addTo(daisenLeafletMap);
        } else {
          userLocationMarker.setLatLng([userCoords[0], userCoords[1]]);
        }

        const dist = haversineMeters(userCoords, DAISEN_CENTER);
        if (dist > 650) {
          showGpsBanner('いまは大仙公園の外にいるよ。会場のようすを見るにはボタンを押してね。', true);
        } else {
          daisenLeafletMap.panTo([userCoords[0], userCoords[1]], { animate: true });
          showGpsBanner('青い丸がいまのあなたの場所だよ！', true);
        }
      },
      (err) => {
        stopGeolocation();
        if (err.code === err.PERMISSION_DENIED) {
          showGpsBanner('位置情報の許可がオフになっています。設定からオンにすると現在地を表示できます。', false);
        } else {
          showGpsBanner('現在地をうまく見つけられませんでした。少し場所を変えてお試しください。', false);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 10000,
      },
    );
  }

  function applyAccessMode(mode: AccessViewMode, showOfflineNotice = false): void {
    accessMode = mode;
    const isReal = mode === 'real';

    if (accessRealHost) {
      accessRealHost.classList.toggle('vmap-hidden', !isReal);
    }
    if (accessRouteHost) {
      accessRouteHost.classList.toggle('vmap-hidden', isReal);
    }
    if (accessModeRealBtn) {
      accessModeRealBtn.classList.toggle('is-active', isReal);
      accessModeRealBtn.setAttribute('aria-pressed', String(isReal));
    }
    if (accessModeRouteBtn) {
      accessModeRouteBtn.classList.toggle('is-active', !isReal);
      accessModeRouteBtn.setAttribute('aria-pressed', String(!isReal));
    }
    if (accessOfflineBanner) {
      accessOfflineBanner.classList.toggle('vmap-hidden', !showOfflineNotice);
    }
    if (isReal && accessLeafletMap) {
      window.requestAnimationFrame(() => {
        accessLeafletMap?.invalidateSize({ animate: false });
      });
    }
  }

  async function initAccessLeaflet(seq: number): Promise<void> {
    if (!accessRealHost) return;

    try {
      const L = await loadLeaflet();
      if (destroyed || seq !== accessMountSeq || !accessRealHost) return;

      const map = L.map(accessRealHost, {
        center: [34.527, 135.498],
        zoom: 12,
        minZoom: 11,
        maxZoom: 17,
        zoomControl: true,
        attributionControl: true,
      });

      accessLeafletMap = map;

      let loadedTiles = 0;
      let tileErrors = 0;
      const tileLayer = L.tileLayer(GSI_PALE_TILE_URL, {
        attribution: GSI_ATTRIBUTION,
        maxZoom: 17,
        minZoom: 11,
      });

      tileLayer.on('tileload', () => {
        loadedTiles += 1;
        tileErrors = 0;
      });

      tileLayer.on('tileerror', () => {
        tileErrors += 1;
        if ((loadedTiles === 0 && tileErrors >= 3) || tileErrors >= 6) {
          if (accessTileLayer && accessLeafletMap) {
            accessTileLayer.removeFrom(accessLeafletMap);
          }
          applyAccessMode('route', true);
        }
      });

      tileLayer.addTo(map);
      accessTileLayer = tileLayer;

      // Transit route lines
      L.polyline(
        NANKAI_SENBOKU_ROUTE.map((pt) => [pt[0], pt[1]] as [number, number]),
        {
          color: '#2D4B22',
          weight: 4,
          opacity: 0.9,
        },
      )
        .bindPopup('<p class="vmap-popup-title">南海泉北線</p><p class="vmap-popup-desc">泉ヶ丘駅 → 三国ヶ丘駅（乗車 約12分）</p>')
        .addTo(map);

      L.polyline(
        JR_HANWA_ROUTE.map((pt) => [pt[0], pt[1]] as [number, number]),
        {
          color: '#0369A1',
          weight: 4,
          opacity: 0.9,
        },
      )
        .bindPopup('<p class="vmap-popup-title">JR阪和線</p><p class="vmap-popup-desc">三国ヶ丘駅 → 百舌鳥駅（乗車 約1分）</p>')
        .addTo(map);

      L.polyline(
        [
          [34.5584, 135.4892],
          [34.5586, 135.4824],
        ],
        {
          color: '#C9171E',
          weight: 3.5,
          dashArray: '6 5',
        },
      )
        .bindPopup('<p class="vmap-popup-title">徒歩ルート</p><p class="vmap-popup-desc">百舌鳥駅 西口 → 大仙公園会場（徒歩約9分）</p>')
        .addTo(map);

      // 3 Venue markers
      for (const venue of VENUES) {
        const icon = L.divIcon({
          className: 'vmap-pin-icon',
          html: buildVenuePinHtml(venue),
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });

        L.marker([venue.coords[0], venue.coords[1]], {
          icon,
          zIndexOffset: venue.isMain ? 500 : 300,
        })
          .bindPopup(buildVenuePopupHtml(venue))
          .addTo(map);
      }

      const bounds = L.latLngBounds(VENUES.map((v) => [v.coords[0], v.coords[1]] as [number, number]));
      map.fitBounds(bounds, { padding: [42, 42] });

      window.requestAnimationFrame(() => {
        if (!destroyed && seq === accessMountSeq) {
          map.invalidateSize({ animate: false });
          map.fitBounds(bounds, { padding: [42, 42] });
        }
      });
    } catch {
      if (!destroyed && seq === accessMountSeq) {
        applyAccessMode('route', true);
      }
    }
  }

  return {
    mountDaisenMap(container: HTMLElement, stampedIds: ReadonlySet<SpotId>, callbacks: VenueMapCallbacks): void {
      destroyed = false;
      teardownDaisen();

      daisenContainer = container;
      daisenCallbacks = callbacks;
      currentStampedIds = new Set(stampedIds);
      const seq = daisenMountSeq;

      container.innerHTML = '';

      const root = document.createElement('div');
      root.className = 'vmap-root';

      // 1. Toolbar (Mode switch + GPS button)
      const toolbar = document.createElement('div');
      toolbar.className = 'vmap-toolbar';

      const modeSwitch = document.createElement('div');
      modeSwitch.className = 'vmap-mode-switch';
      modeSwitch.setAttribute('role', 'group');
      modeSwitch.setAttribute('aria-label', 'マップの表示きりかえ');

      const realBtn = document.createElement('button');
      realBtn.type = 'button';
      realBtn.className = 'vmap-mode-btn';
      realBtn.textContent = '実地図';

      const illustBtn = document.createElement('button');
      illustBtn.type = 'button';
      illustBtn.className = 'vmap-mode-btn';
      illustBtn.textContent = 'イラスト図';

      modeSwitch.append(realBtn, illustBtn);

      const gpsBtn = document.createElement('button');
      gpsBtn.type = 'button';
      gpsBtn.className = 'vmap-gps-btn';
      gpsBtn.setAttribute('aria-pressed', 'false');
      gpsBtn.textContent = 'いまどこ？';

      toolbar.append(modeSwitch, gpsBtn);

      // 2. Offline / fallback banner
      const offlineBanner = document.createElement('div');
      offlineBanner.className = 'vmap-banner vmap-hidden';
      offlineBanner.setAttribute('role', 'status');
      offlineBanner.innerHTML =
        '<p class="vmap-banner-text">オフラインまたは通信が不安定なため、わかりやすいイラスト図で表示しています。</p>';

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'vmap-banner-action';
      retryBtn.textContent = '実地図をためす';
      retryBtn.addEventListener('click', () => {
        if (isBrowserOffline()) return;
        applyDaisenMode('real', false);
        if (daisenLeafletMap) {
          daisenLeafletMap.remove();
          daisenLeafletMap = null;
        }
        void initDaisenLeaflet(daisenMountSeq);
      });
      offlineBanner.appendChild(retryBtn);

      // 3. GPS status banner
      const gpsBanner = document.createElement('div');
      gpsBanner.className = 'vmap-banner vmap-banner--info vmap-hidden';
      gpsBanner.setAttribute('role', 'status');
      gpsBanner.setAttribute('aria-live', 'polite');

      // 4. Map viewport stage
      const stage = document.createElement('div');
      stage.className = 'vmap-stage';

      const realHost = document.createElement('div');
      realHost.className = 'vmap-leaflet-host';
      realHost.setAttribute('aria-label', '大仙公園 実地図');

      const illustHost = document.createElement('div');
      illustHost.className = 'vmap-illust-host';

      stage.append(realHost, illustHost);

      // 5. Legend
      const legend = document.createElement('div');
      legend.className = 'vmap-legend';
      legend.setAttribute('aria-label', '地図のみかた');
      legend.innerHTML =
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--unstamped" aria-hidden="true"></span>まだのスタンプ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--stamped" aria-hidden="true"></span>ゲットずみ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--hq" aria-hidden="true"></span>ごほうび・本部</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--toilet" aria-hidden="true"></span>トイレ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-line" aria-hidden="true"></span>百舌鳥駅から徒歩約9分</span>';

      // 6. Quick Spot Chips Bar
      const quickSection = document.createElement('div');
      quickSection.className = 'vmap-quick-section';
      quickSection.innerHTML =
        '<p class="vmap-quick-heading">ピンをタップしてヒントをみよう（4スポット）</p>';

      const quickGrid = document.createElement('div');
      quickGrid.className = 'vmap-quick-grid';
      quickSection.appendChild(quickGrid);

      root.append(toolbar, offlineBanner, gpsBanner, stage, legend, quickSection);
      container.appendChild(root);

      // Store DOM refs
      daisenRealHost = realHost;
      daisenIllustHost = illustHost;
      daisenOfflineBanner = offlineBanner;
      daisenGpsBanner = gpsBanner;
      daisenGpsBtn = gpsBtn;
      daisenModeRealBtn = realBtn;
      daisenModeIllustBtn = illustBtn;
      daisenQuickGrid = quickGrid;

      // Bind mode toggles & GPS
      realBtn.addEventListener('click', () => {
        if (isBrowserOffline()) {
          applyDaisenMode('illust', true);
          return;
        }
        applyDaisenMode('real', false);
        if (!daisenLeafletMap) {
          void initDaisenLeaflet(daisenMountSeq);
        }
      });

      illustBtn.addEventListener('click', () => {
        applyDaisenMode('illust', false);
      });

      gpsBtn.addEventListener('click', () => {
        void toggleGeolocation();
      });

      // Render illustration & quick bar immediately (always ready & zero blank screen)
      renderDaisenIllustration();
      renderQuickSpotBar();

      if (isBrowserOffline()) {
        applyDaisenMode('illust', true);
      } else {
        applyDaisenMode('real', false);
        void initDaisenLeaflet(seq);
      }
    },

    updateDaisenStamps(stampedIds: ReadonlySet<SpotId>): void {
      currentStampedIds = new Set(stampedIds);

      if (!daisenContainer) return;

      // Update Illustration SVG & Quick Spot Chips in-place
      renderDaisenIllustration();
      renderQuickSpotBar();

      // Update Leaflet markers in-place if mounted
      if (daisenLeafletMap && daisenSpotMarkers.size > 0) {
        void loadLeaflet().then((L) => {
          if (destroyed || !daisenLeafletMap) return;
          for (const spot of DAISEN_SPOTS) {
            const marker = daisenSpotMarkers.get(spot.id);
            if (!marker) continue;
            const stamped = currentStampedIds.has(spot.id);
            marker.setIcon(
              L.divIcon({
                className: 'vmap-pin-icon',
                html: buildSpotPinHtml(spot, stamped),
                iconSize: [0, 0],
                iconAnchor: [0, 0],
              }),
            );
          }
        });
      }
    },

    mountAccessMap(container: HTMLElement): void {
      destroyed = false;
      teardownAccess();

      const seq = accessMountSeq;
      container.innerHTML = '';

      const root = document.createElement('div');
      root.className = 'vmap-access-root';

      // --- Section 1: Wide 3-Venue Map ---
      const mapCard = document.createElement('section');
      mapCard.className = 'vmap-section-card';
      mapCard.setAttribute('aria-label', '3つの会場のいち関係マップ');

      const mapHeader = document.createElement('div');
      mapHeader.className = 'vmap-section-header';

      const mapTitle = document.createElement('h3');
      mapTitle.className = 'vmap-section-title has-ruby';
      mapTitle.innerHTML = '3つの<ruby>会場<rt>かいじょう</rt></ruby>のいち関係';

      const modeSwitch = document.createElement('div');
      modeSwitch.className = 'vmap-mode-switch';
      modeSwitch.setAttribute('role', 'group');
      modeSwitch.setAttribute('aria-label', '広域マップの表示きりかえ');

      const realBtn = document.createElement('button');
      realBtn.type = 'button';
      realBtn.className = 'vmap-mode-btn';
      realBtn.textContent = '実地図';

      const routeBtn = document.createElement('button');
      routeBtn.type = 'button';
      routeBtn.className = 'vmap-mode-btn';
      routeBtn.textContent = '路線図';

      modeSwitch.append(realBtn, routeBtn);
      mapHeader.append(mapTitle, modeSwitch);

      const offlineBanner = document.createElement('div');
      offlineBanner.className = 'vmap-banner vmap-hidden';
      offlineBanner.setAttribute('role', 'status');
      offlineBanner.innerHTML =
        '<p class="vmap-banner-text">オフラインまたは通信が不安定なため、わかりやすい路線図で表示しています。</p>';

      const stage = document.createElement('div');
      stage.className = 'vmap-stage';

      const realHost = document.createElement('div');
      realHost.className = 'vmap-leaflet-host vmap-leaflet-host--wide';
      realHost.setAttribute('aria-label', '堺市内 3会場の広域実地図');

      const routeHost = document.createElement('div');
      routeHost.className = 'vmap-illust-host';
      routeHost.innerHTML = buildAccessRouteSvg();

      stage.append(realHost, routeHost);
      mapCard.append(mapHeader, offlineBanner, stage);

      // --- Section 2: Visual Transit Timeline ---
      const transitCard = document.createElement('section');
      transitCard.className = 'vmap-section-card';
      transitCard.setAttribute('aria-label', '3会場間の乗換案内');
      transitCard.innerHTML = `
        <h3 class="vmap-section-title has-ruby">
          <ruby>泉ヶ丘<rt>いずみがおか</rt></ruby>エリア → <ruby>大仙公園<rt>だいせんこうえん</rt></ruby> <ruby>乗換<rt>のりかえ</rt></ruby>ガイド
        </h3>
        <p class="vmap-section-lead">
          午前は泉ヶ丘エリア、午後からはメイン会場の大仙公園へ！電車で合計 <strong>約25〜30分</strong> でラクラク移動できます。
        </p>

        <div class="vmap-nearby-callout">
          <p class="vmap-nearby-title">ビッグ・アイ会場 ⇔ 交流広場会場</p>
          <p class="vmap-nearby-desc">すぐおとなり！<strong>歩いて1〜2分</strong> で行き来できます。</p>
        </div>

        <ol class="vmap-timeline">
          <li class="vmap-timeline-step vmap-timeline-step--walk">
            <span class="vmap-timeline-marker" aria-hidden="true">1</span>
            <div class="vmap-timeline-content">
              <div class="vmap-timeline-head">
                <span class="vmap-timeline-place">南海泉北線「泉ヶ丘駅」へ</span>
                <span class="vmap-timeline-pill vmap-timeline-pill--walk">徒歩 約3分</span>
              </div>
              <p class="vmap-timeline-desc">ビッグ・アイ／交流広場から歩いてすぐ駅につきます。</p>
            </div>
          </li>
          <li class="vmap-timeline-step vmap-timeline-step--nankai">
            <span class="vmap-timeline-marker" aria-hidden="true">2</span>
            <div class="vmap-timeline-content">
              <div class="vmap-timeline-head">
                <span class="vmap-timeline-place">「三国ヶ丘駅」で JR阪和線 にのりかえ</span>
                <span class="vmap-timeline-pill">南海泉北線 約12分</span>
              </div>
              <p class="vmap-timeline-desc">なかもず・難波方面の電車に乗って三国ヶ丘駅でおりよう。</p>
            </div>
          </li>
          <li class="vmap-timeline-step vmap-timeline-step--jr">
            <span class="vmap-timeline-marker" aria-hidden="true">3</span>
            <div class="vmap-timeline-content">
              <div class="vmap-timeline-head">
                <span class="vmap-timeline-place">JR阪和線「百舌鳥駅」へ</span>
                <span class="vmap-timeline-pill vmap-timeline-pill--jr">乗車 約1分</span>
              </div>
              <p class="vmap-timeline-desc">和歌山方面へ1駅ですぐ到着します。</p>
            </div>
          </li>
          <li class="vmap-timeline-step vmap-timeline-step--goal">
            <span class="vmap-timeline-marker" aria-hidden="true">4</span>
            <div class="vmap-timeline-content">
              <div class="vmap-timeline-head">
                <span class="vmap-timeline-place">大仙公園会場（大芝生広場）にとうちゃく！</span>
                <span class="vmap-timeline-pill vmap-timeline-pill--walk">西口から徒歩 約9分</span>
              </div>
              <p class="vmap-timeline-desc">百舌鳥駅の西口を出て、堺市博物館・どら池のまえを通って進もう。</p>
            </div>
          </li>
        </ol>

        <div class="vmap-walk-alt">
          <p class="vmap-walk-alt-title">のんびり散歩ルート（のりかえなし）</p>
          <p class="vmap-walk-alt-text">
            南海泉北線「三国ヶ丘駅」から、世界遺産・仁徳天皇陵古墳のそばを歩いて <strong>約23分</strong>。お天気がよければお散歩しながら向かうのもおすすめです！
          </p>
        </div>
      `;

      // --- Section 3: 3 Venue Cards + Google Maps Links ---
      const venueList = document.createElement('section');
      venueList.className = 'vmap-venue-list';
      venueList.setAttribute('aria-label', '各会場のご案内とルート検索');

      for (const venue of VENUES) {
        const card = document.createElement('article');
        card.className = `vmap-venue-card${venue.isMain ? ' vmap-venue-card--main' : ''}`;
        const timeBadgeClass = venue.isMain ? 'vmap-venue-badge--main' : 'vmap-venue-badge--time';

        card.innerHTML = `
          <div class="vmap-venue-badges">
            <span class="vmap-venue-badge ${timeBadgeClass}">${venue.timeBadge}</span>
            <span class="vmap-venue-badge vmap-venue-badge--tag">${venue.featureBadge}</span>
          </div>
          <h4 class="vmap-venue-name">${venue.num}. ${venue.name}</h4>
          <p class="vmap-venue-sub">${venue.officialName}（${venue.address}）</p>
          <p class="vmap-venue-info"><strong>アクセス：</strong>${venue.accessText}</p>
          <p class="vmap-venue-highlights">${venue.highlights}</p>
          <a class="vmap-gmaps-link" href="${buildGoogleMapsDirUrl(venue.coords)}" target="_blank" rel="noopener noreferrer">
            Googleマップでルートをひらく
          </a>
        `;
        venueList.appendChild(card);
      }

      root.append(mapCard, transitCard, venueList);
      container.appendChild(root);

      // Store DOM refs
      accessRealHost = realHost;
      accessRouteHost = routeHost;
      accessOfflineBanner = offlineBanner;
      accessModeRealBtn = realBtn;
      accessModeRouteBtn = routeBtn;

      realBtn.addEventListener('click', () => {
        if (isBrowserOffline()) {
          applyAccessMode('route', true);
          return;
        }
        applyAccessMode('real', false);
        if (!accessLeafletMap) {
          void initAccessLeaflet(accessMountSeq);
        }
      });

      routeBtn.addEventListener('click', () => {
        applyAccessMode('route', false);
      });

      if (isBrowserOffline()) {
        applyAccessMode('route', true);
      } else {
        applyAccessMode('real', false);
        void initAccessLeaflet(seq);
      }
    },

    invalidateSize(): void {
      if (destroyed) return;
      window.requestAnimationFrame(() => {
        if (destroyed) return;
        if (daisenMode === 'real' && daisenLeafletMap) {
          daisenLeafletMap.invalidateSize({ animate: false });
        }
        if (accessMode === 'real' && accessLeafletMap) {
          accessLeafletMap.invalidateSize({ animate: false });
        }
      });
    },

    destroy(): void {
      destroyed = true;
      teardownDaisen();
      teardownAccess();
      daisenCallbacks = null;
      currentStampedIds.clear();
    },
  };
}
