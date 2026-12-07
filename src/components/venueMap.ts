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
type AccessViewMode = 'real' | 'route';
type MapTileProviderId = 'carto' | 'osm' | 'gsi';
type LeafletModule = typeof LeafletNS;

interface DaisenSpotMeta {
  readonly id: SpotId;
  readonly order: number;
  readonly label: string;
  readonly labelHtml: string;
  readonly shortPinLabel: string;
  readonly areaHint: string;
  readonly svgX: number;
  readonly svgY: number;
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
  readonly pinAlign: 'top-left' | 'bottom-right' | 'top-center';
}

interface MapTileProvider {
  readonly id: MapTileProviderId;
  readonly label: string;
  readonly url: string;
  readonly attribution: string;
  readonly subdomains?: string;
  readonly maxZoom: number;
}

const TILE_PROVIDERS: readonly MapTileProvider[] = [
  {
    id: 'carto',
    label: '見やすい地図',
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors, &copy; <a href="https://carto.com/attributions" target="_blank" rel="noopener noreferrer">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  },
  {
    id: 'osm',
    label: 'OSM',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19,
  },
  {
    id: 'gsi',
    label: '地理院',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
    attribution:
      '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer">地理院タイル</a>',
    maxZoom: 18,
  },
] as const;

const DAISEN_CENTER: LatLngTuple = [34.5586, 135.4824];

const DAISEN_SPOTS: readonly DaisenSpotMeta[] = [
  {
    id: 'ennichi',
    order: 1,
    label: 'えんにち・ふわふわ遊具',
    labelHtml: 'えんにち・ふわふわ<ruby>遊具<rt>ゆうぐ</rt></ruby>',
    shortPinLabel: 'えんにち',
    areaHint: '広場のにしがわ・あそびエリア',
    svgX: 144,
    svgY: 194,
  },
  {
    id: 'stage',
    order: 2,
    label: 'ステージ・審査員席ちかく',
    labelHtml: 'ステージ・<ruby>審査員席<rt>しんさいんせき</rt></ruby>ちかく',
    shortPinLabel: 'ステージ',
    areaHint: '大芝生広場 北よりステージまえ',
    svgX: 144,
    svgY: 112,
  },
  {
    id: 'yosakoi',
    order: 3,
    label: 'よさこいブース・はっぴ体験',
    labelHtml: 'よさこいブース・はっぴ<ruby>体験<rt>たいけん</rt></ruby>',
    shortPinLabel: 'よさこい体験',
    areaHint: '広場の手まえがわテント',
    svgX: 212,
    svgY: 290,
  },
  {
    id: 'kitchen',
    order: 4,
    label: 'キッチンカー・グルメ',
    labelHtml: 'キッチンカー・グルメ',
    shortPinLabel: 'キッチンカー',
    areaHint: '広場のひがしがわ・園路ぞい',
    svgX: 280,
    svgY: 112,
  },
] as const;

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
    highlights:
      '雨や寒さを気にせずゆったり座って見られる屋内ホール！きれいな照明のもとで迫力いっぱいの演舞を楽しめます。館内トイレや休憩スペースも充実していて親子連れに安心です。',
    coords: [34.4955, 135.5124],
    isMain: false,
    pinAlign: 'top-left',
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
    highlights:
      'ビッグ・アイのすぐおとなり！青空のした、踊り子さんを間近で応援できる元気いっぱいの屋外ステージです。2つの会場を行き来して楽しめます。',
    coords: [34.4949, 135.5137],
    isMain: false,
    pinAlign: 'bottom-right',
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
    highlights:
      'スタンプラリー・えんにち・ふわふわ遊具・キッチンカーが大集合するメイン会場！夕方のみんなで踊るフィナーレまで、親子で1日じゅう楽しめます。',
    coords: [34.5586, 135.4824],
    isMain: true,
    pinAlign: 'top-center',
  },
] as const;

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

function buildGoogleMapsDirUrl(coords: LatLngTuple): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${coords[0]},${coords[1]}`;
}

function buildVenuePinHtml(venue: VenueCardMeta): string {
  const mainClass = venue.isMain ? ' vmap-venue-pin--main' : '';
  const alignClass = ` vmap-venue-pin--${venue.pinAlign}`;
  return (
    `<div class="vmap-venue-pin-anchor">` +
    `<span class="vmap-venue-pin-dot${venue.isMain ? ' is-main' : ''}" aria-hidden="true"></span>` +
    `<div class="vmap-venue-pin${mainClass}${alignClass}">` +
    `<span class="vmap-venue-pin-num" aria-hidden="true">${venue.num}</span>` +
    `<span>${venue.name}</span>` +
    '</div>' +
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
  const cardW = 122;
  const cardH = 54;

  const spotGroups = DAISEN_SPOTS.map((spot) => {
    const stamped = stampedIds.has(spot.id);
    const fillBg = stamped ? '#EDF3E4' : '#FFFDF8';
    const strokeCol = stamped ? '#166534' : '#C9171E';
    const badgeCol = stamped ? '#166534' : '#C9171E';
    const statusText = stamped ? '✓ ゲット!' : `SPOT 0${spot.order}`;
    const left = spot.svgX - cardW / 2;
    const top = spot.svgY - cardH / 2;

    return `
      <g class="vmap-svg-spot" data-spot-id="${spot.id}" tabindex="0" role="button" aria-label="${spot.order}. ${spot.label}（${stamped ? 'ゲットずみ' : 'まだだよ'}）">
        <rect x="${left - 4}" y="${top - 4}" width="${cardW + 8}" height="${cardH + 8}" rx="12" fill="transparent"/>
        <rect class="vmap-svg-spot-card" x="${left}" y="${top}" width="${cardW}" height="${cardH}" rx="10" fill="${fillBg}" stroke="${strokeCol}" stroke-width="2.6"/>
        <rect x="${left + 8}" y="${top + 6}" width="78" height="20" rx="10" fill="${badgeCol}"/>
        <text x="${left + 47}" y="${top + 20}" text-anchor="middle" font-size="11" font-weight="800" fill="#FFFFFF">${statusText}</text>
        <text x="${spot.svgX}" y="${top + 44}" text-anchor="middle" font-size="13" font-weight="800" fill="#1A1A1C">${spot.shortPinLabel}</text>
      </g>`;
  }).join('');

  return `
  <svg class="vmap-illust-svg" viewBox="0 0 440 404" role="img" aria-label="大仙公園 大芝生広場 会場イラストマップ">
    <rect x="0" y="0" width="440" height="404" fill="#E9F2DE"/>

    <!-- 園路（白ベージュ） -->
    <path d="M 438 194 L 352 194 Q 350 70 212 66 Q 74 66 70 194 Q 70 338 212 340 Q 348 340 352 194" fill="none" stroke="#F7F5EE" stroke-width="14" stroke-linejoin="round" stroke-linecap="round"/>

    <!-- 大芝生広場 -->
    <rect x="74" y="74" width="274" height="260" rx="28" fill="#CDE5B1" stroke="#6F9A52" stroke-width="2.2"/>
    <text x="211" y="247" text-anchor="middle" font-size="12" font-weight="800" fill="#2D4B22" opacity="0.6">大芝生広場（おおしばふひろば）</text>

    <!-- 北方位マーク -->
    <g transform="translate(34, 34)">
      <circle r="20" fill="#FFFFFF" stroke="#2D4B22" stroke-width="1.8"/>
      <polygon points="0,-14 5,-2 -5,-2" fill="#C9171E"/>
      <text x="0" y="12" text-anchor="middle" font-size="11" font-weight="900" fill="#2D4B22">きた</text>
    </g>

    <!-- 木のアクセント -->
    <g fill="#7FA668" stroke="#2D4B22" stroke-width="1.2">
      <circle cx="84" cy="36" r="12"/><circle cx="102" cy="30" r="10"/>
      <circle cx="406" cy="34" r="12"/><circle cx="422" cy="46" r="10"/>
      <circle cx="28" cy="290" r="13"/><circle cx="46" cy="304" r="10"/>
    </g>

    <!-- ステージ目印（北寄り） -->
    <rect x="138" y="18" width="116" height="34" rx="8" fill="#2D4B22"/>
    <text x="196" y="40" text-anchor="middle" font-size="13" font-weight="800" fill="#FFF102">★ ステージ</text>

    <!-- どら池（北東） -->
    <path d="M 274 40 C 274 20, 326 14, 356 26 C 378 36, 374 62, 340 64 C 304 66, 274 58, 274 40 Z" fill="#BCE3F7" stroke="#0369A1" stroke-width="2"/>
    <text x="325" y="45" text-anchor="middle" font-size="13" font-weight="800" fill="#075985">どら池</text>

    <!-- 日本庭園（西） -->
    <rect x="8" y="86" width="58" height="72" rx="8" fill="#D4E8C1" stroke="#2D4B22" stroke-width="1.6"/>
    <text x="37" y="117" text-anchor="middle" font-size="13" font-weight="800" fill="#2D4B22">日本</text>
    <text x="37" y="137" text-anchor="middle" font-size="13" font-weight="800" fill="#2D4B22">庭園</text>

    <!-- 堺市博物館（東） -->
    <rect x="358" y="82" width="74" height="54" rx="8" fill="#FFFFFF" stroke="#62665E" stroke-width="1.6"/>
    <text x="395" y="105" text-anchor="middle" font-size="13" font-weight="800" fill="#1A1A1C">堺市</text>
    <text x="395" y="124" text-anchor="middle" font-size="13" font-weight="800" fill="#1A1A1C">博物館</text>

    <!-- JR百舌鳥駅からの徒歩ルート破線（東側入口） -->
    <path d="M 434 194 L 344 194" fill="none" stroke="#8C331E" stroke-width="3.6" stroke-dasharray="7,5" stroke-linecap="round"/>
    <polygon points="342,194 352,188 352,200" fill="#8C331E"/>
    <rect x="358" y="154" width="74" height="28" rx="14" fill="#0369A1"/>
    <text x="395" y="172" text-anchor="middle" font-size="11.5" font-weight="800" fill="#FFFFFF">← 駅方面</text>

    <!-- ごほうびこうかん・本部（東側受付） -->
    <rect x="219" y="167" width="122" height="54" rx="10" fill="#2D4B22" stroke="#FFF102" stroke-width="2.4"/>
    <text x="280" y="190" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFF102">★ ごほうび</text>
    <text x="280" y="210" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">こうかん・本部</text>

    <!-- トイレ 3箇所 -->
    <g>
      <rect x="8" y="194" width="58" height="46" rx="8" fill="#1D4ED8"/>
      <text x="37" y="213" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">WC</text>
      <text x="37" y="231" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">トイレ</text>

      <rect x="358" y="226" width="74" height="46" rx="8" fill="#1D4ED8"/>
      <text x="395" y="245" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">WC</text>
      <text x="395" y="263" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF">トイレ</text>

      <rect x="74" y="352" width="94" height="36" rx="8" fill="#1D4ED8"/>
      <text x="121" y="375" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF">WC トイレ</text>
    </g>

    <!-- JR百舌鳥駅 案内バッジ（下部・文字被りゼロ） -->
    <rect x="182" y="350" width="250" height="40" rx="20" fill="#0369A1"/>
    <text x="307" y="375" text-anchor="middle" font-size="12.5" font-weight="800" fill="#FFFFFF">← JR百舌鳥駅（西口）徒歩約9分</text>

    <!-- 4つのスタンプスポット -->
    ${spotGroups}
  </svg>`;
}

function buildAccessRouteDiagramHtml(): string {
  return `
  <div class="vmap-route-diagram" role="region" aria-label="泉ヶ丘エリアから大仙公園会場への路線図ガイド">
    <!-- 午前の部：泉ヶ丘エリア -->
    <div class="vmap-route-zone vmap-route-zone--morning">
      <span class="vmap-route-zone-badge vmap-route-zone-badge--morning">午前の部・泉ヶ丘エリア</span>
      <div class="vmap-route-pair">
        <span class="vmap-route-venue-chip">① ビッグ・アイ会場</span>
        <span class="vmap-route-pair-link" aria-label="徒歩1から2分で行き来できます">⇄ 徒歩1〜2分 ⇄</span>
        <span class="vmap-route-venue-chip">② 交流広場会場</span>
      </div>
    </div>

    <!-- 徒歩 約3分 -->
    <div class="vmap-route-connector vmap-route-connector--walk">
      <span class="vmap-route-connector-line" aria-hidden="true"></span>
      <span class="vmap-route-step-pill vmap-route-step-pill--walk">↓ 徒歩 約3分</span>
    </div>

    <!-- 南海泉北線 泉ヶ丘駅 -->
    <div class="vmap-route-node vmap-route-node--nankai">
      <span class="vmap-route-dot vmap-route-dot--nankai" aria-hidden="true"></span>
      <div class="vmap-route-node-body">
        <p class="vmap-route-station">南海泉北線「泉ヶ丘駅」</p>
        <p class="vmap-route-meta">なかもず・難波方面へ</p>
      </div>
    </div>

    <!-- 南海泉北線 乗車 約12分 -->
    <div class="vmap-route-connector vmap-route-connector--nankai">
      <span class="vmap-route-connector-line" aria-hidden="true"></span>
      <span class="vmap-route-step-pill vmap-route-step-pill--nankai">乗車 約12分</span>
    </div>

    <!-- 三国ヶ丘駅（のりかえ） -->
    <div class="vmap-route-node vmap-route-node--transfer">
      <span class="vmap-route-dot vmap-route-dot--transfer" aria-hidden="true"></span>
      <div class="vmap-route-node-body">
        <p class="vmap-route-station">「三国ヶ丘駅」でのりかえ</p>
        <p class="vmap-route-meta">南海泉北線 → JR阪和線へ</p>
      </div>
    </div>

    <!-- JR阪和線 乗車 約1分 -->
    <div class="vmap-route-connector vmap-route-connector--jr">
      <span class="vmap-route-connector-line" aria-hidden="true"></span>
      <span class="vmap-route-step-pill vmap-route-step-pill--jr">和歌山方面へ 1駅・乗車 約1分</span>
    </div>

    <!-- JR阪和線 百舌鳥駅 -->
    <div class="vmap-route-node vmap-route-node--jr">
      <span class="vmap-route-dot vmap-route-dot--jr" aria-hidden="true"></span>
      <div class="vmap-route-node-body">
        <p class="vmap-route-station">JR阪和線「百舌鳥駅」</p>
        <p class="vmap-route-meta">西口から大仙公園方面へ</p>
      </div>
    </div>

    <!-- 西口から徒歩 約9分 -->
    <div class="vmap-route-connector vmap-route-connector--walk">
      <span class="vmap-route-connector-line" aria-hidden="true"></span>
      <span class="vmap-route-step-pill vmap-route-step-pill--walk">↓ 西口から徒歩 約9分（堺市博物館・どら池経由）</span>
    </div>

    <!-- メイン会場：大仙公園会場 -->
    <div class="vmap-route-zone vmap-route-zone--main">
      <span class="vmap-route-zone-badge vmap-route-zone-badge--main">メイン会場・12:50〜18:00頃</span>
      <p class="vmap-route-main-title">③ 大仙公園会場（大芝生広場）</p>
      <p class="vmap-route-main-sub">スタンプラリー・えんにち・キッチンカー・フィナーレ！</p>
    </div>

    <!-- 独立した別枠カード：のんびり散歩ルート -->
    <div class="vmap-route-alt-card">
      <p class="vmap-route-alt-title">のんびり散歩ルート（のりかえなし）</p>
      <p class="vmap-route-alt-desc">
        三国ヶ丘駅から世界遺産・仁徳天皇陵古墳ぞいを歩いて <strong>約23分</strong>。お天気がよければお散歩しながら向かうのもおすすめです！
      </p>
    </div>
  </div>`;
}

export function createVenueMapController(): VenueMapController {
  let destroyed = false;

  // Daisen Park state (illustration-only)
  let daisenContainer: HTMLElement | null = null;
  let daisenCallbacks: VenueMapCallbacks | null = null;
  let currentStampedIds: Set<SpotId> = new Set();
  let daisenIllustHost: HTMLElement | null = null;
  let daisenQuickGrid: HTMLElement | null = null;

  // Access map state
  let accessMountSeq = 0;
  let accessMode: AccessViewMode = 'real';
  let activeTileProviderId: MapTileProviderId = 'carto';
  let accessLeafletMap: LeafletNS.Map | null = null;
  let accessTileLayer: LeafletNS.TileLayer | null = null;
  let accessRealHost: HTMLElement | null = null;
  let accessRouteHost: HTMLElement | null = null;
  let accessTileBar: HTMLElement | null = null;
  let accessOfflineBanner: HTMLElement | null = null;
  let accessModeRealBtn: HTMLButtonElement | null = null;
  let accessModeRouteBtn: HTMLButtonElement | null = null;
  const tileProviderButtons = new Map<MapTileProviderId, HTMLButtonElement>();
  const failedTileProviders = new Set<MapTileProviderId>();

  function teardownDaisen(): void {
    daisenIllustHost = null;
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
    accessTileBar = null;
    accessOfflineBanner = null;
    accessModeRealBtn = null;
    accessModeRouteBtn = null;
    tileProviderButtons.clear();
    failedTileProviders.clear();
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
        daisenCallbacks?.onSelectSpot(spot.id);
      });

      daisenQuickGrid.appendChild(btn);
    }
  }

  function syncTileProviderButtons(): void {
    for (const [id, btn] of tileProviderButtons.entries()) {
      const active = id === activeTileProviderId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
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
    if (accessTileBar) {
      accessTileBar.classList.toggle('vmap-hidden', !isReal);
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

  function attachTileProvider(L: LeafletModule, map: LeafletNS.Map, providerId: MapTileProviderId, seq: number): void {
    const provider = TILE_PROVIDERS.find((p) => p.id === providerId) ?? TILE_PROVIDERS[0];
    activeTileProviderId = provider.id;
    syncTileProviderButtons();

    if (accessTileLayer) {
      accessTileLayer.removeFrom(map);
      accessTileLayer = null;
    }

    let loadedTiles = 0;
    let tileErrors = 0;
    let switchedAway = false;

    const options: LeafletNS.TileLayerOptions = {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
      minZoom: 11,
      ...(provider.subdomains ? { subdomains: provider.subdomains } : {}),
    };

    const layer = L.tileLayer(provider.url, options);

    layer.on('tileload', () => {
      if (destroyed || seq !== accessMountSeq || switchedAway) return;
      loadedTiles += 1;
      tileErrors = 0;
    });

    layer.on('tileerror', () => {
      if (destroyed || seq !== accessMountSeq || switchedAway) return;
      tileErrors += 1;
      if ((loadedTiles === 0 && tileErrors >= 3) || tileErrors >= 6) {
        switchedAway = true;
        failedTileProviders.add(provider.id);
        const nextProvider = TILE_PROVIDERS.find((p) => !failedTileProviders.has(p.id));
        if (nextProvider && accessLeafletMap === map) {
          attachTileProvider(L, map, nextProvider.id, seq);
        } else {
          if (accessTileLayer && accessLeafletMap) {
            accessTileLayer.removeFrom(accessLeafletMap);
            accessTileLayer = null;
          }
          applyAccessMode('route', true);
        }
      }
    });

    layer.addTo(map);
    accessTileLayer = layer;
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
        maxZoom: 18,
        zoomControl: true,
        attributionControl: true,
      });

      accessLeafletMap = map;
      failedTileProviders.clear();
      attachTileProvider(L, map, activeTileProviderId, seq);

      // 3 Venue markers only (no polylines connecting venues)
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
      const fitOptions: LeafletNS.FitBoundsOptions = {
        paddingTopLeft: [64, 58],
        paddingBottomRight: [64, 58],
      };
      map.fitBounds(bounds, fitOptions);

      window.requestAnimationFrame(() => {
        if (!destroyed && seq === accessMountSeq) {
          map.invalidateSize({ animate: false });
          map.fitBounds(bounds, fitOptions);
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

      container.innerHTML = '';

      const root = document.createElement('div');
      root.className = 'vmap-root';

      // 1. Illustration Map Viewport (single, offline-ready, crisp SVG)
      const stage = document.createElement('div');
      stage.className = 'vmap-stage';

      const illustHost = document.createElement('div');
      illustHost.className = 'vmap-illust-host';
      stage.appendChild(illustHost);

      // 2. Legend
      const legend = document.createElement('div');
      legend.className = 'vmap-legend';
      legend.setAttribute('aria-label', '地図のみかた');
      legend.innerHTML =
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--unstamped" aria-hidden="true"></span>まだのスタンプ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--stamped" aria-hidden="true"></span>ゲットずみ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--hq" aria-hidden="true"></span>ごほうび・本部</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-dot vmap-legend-dot--toilet" aria-hidden="true"></span>トイレ</span>' +
        '<span class="vmap-legend-item"><span class="vmap-legend-line" aria-hidden="true"></span>百舌鳥駅から徒歩約9分</span>';

      // 3. Quick Spot Chips Bar
      const quickSection = document.createElement('div');
      quickSection.className = 'vmap-quick-section';
      quickSection.innerHTML =
        '<p class="vmap-quick-heading">スポットをタップしてヒントをみよう（4スポット）</p>';

      const quickGrid = document.createElement('div');
      quickGrid.className = 'vmap-quick-grid';
      quickSection.appendChild(quickGrid);

      // 4. Google Maps link for getting to Daisen Park
      const gmapsLink = document.createElement('a');
      gmapsLink.className = 'vmap-gmaps-link vmap-gmaps-link--daisen';
      gmapsLink.href = buildGoogleMapsDirUrl(DAISEN_CENTER);
      gmapsLink.target = '_blank';
      gmapsLink.rel = 'noopener noreferrer';
      gmapsLink.textContent = 'Googleマップで大仙公園へのルートをひらく';

      root.append(stage, legend, quickSection, gmapsLink);
      container.appendChild(root);

      // Store DOM refs
      daisenIllustHost = illustHost;
      daisenQuickGrid = quickGrid;

      // Render immediately
      renderDaisenIllustration();
      renderQuickSpotBar();
    },

    updateDaisenStamps(stampedIds: ReadonlySet<SpotId>): void {
      currentStampedIds = new Set(stampedIds);
      if (!daisenContainer) return;

      renderDaisenIllustration();
      renderQuickSpotBar();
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

      // Tile provider selector pills (visible in real map mode)
      const tileBar = document.createElement('div');
      tileBar.className = 'vmap-tile-bar';
      tileBar.setAttribute('role', 'group');
      tileBar.setAttribute('aria-label', '地図デザインのきりかえ');

      const tileBarLabel = document.createElement('span');
      tileBarLabel.className = 'vmap-tile-bar-label';
      tileBarLabel.textContent = '地図の種類：';
      tileBar.appendChild(tileBarLabel);

      const tilePillGroup = document.createElement('div');
      tilePillGroup.className = 'vmap-tile-pills';

      for (const provider of TILE_PROVIDERS) {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'vmap-tile-pill';
        pill.textContent = provider.label;
        pill.setAttribute('aria-pressed', String(provider.id === activeTileProviderId));
        pill.addEventListener('click', () => {
          if (isBrowserOffline()) {
            applyAccessMode('route', true);
            return;
          }
          failedTileProviders.delete(provider.id);
          activeTileProviderId = provider.id;
          syncTileProviderButtons();

          if (accessLeafletMap) {
            const currentSeq = accessMountSeq;
            const currentMap = accessLeafletMap;
            void loadLeaflet().then((L) => {
              if (!destroyed && currentSeq === accessMountSeq && accessLeafletMap === currentMap) {
                attachTileProvider(L, currentMap, provider.id, currentSeq);
              }
            });
          } else {
            applyAccessMode('real', false);
            void initAccessLeaflet(accessMountSeq);
          }
        });
        tileProviderButtons.set(provider.id, pill);
        tilePillGroup.appendChild(pill);
      }

      tileBar.appendChild(tilePillGroup);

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
      routeHost.className = 'vmap-route-host';
      routeHost.innerHTML = buildAccessRouteDiagramHtml();

      stage.append(realHost, routeHost);
      mapCard.append(mapHeader, tileBar, offlineBanner, stage);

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
          <p class="vmap-nearby-title">① ビッグ・アイ会場 ⇄ ② 交流広場会場</p>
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
                <span class="vmap-timeline-pill">南海泉北線 乗車 約12分</span>
              </div>
              <p class="vmap-timeline-desc">なかもず・難波方面の電車に乗って三国ヶ丘駅でおりよう。</p>
            </div>
          </li>
          <li class="vmap-timeline-step vmap-timeline-step--jr">
            <span class="vmap-timeline-marker" aria-hidden="true">3</span>
            <div class="vmap-timeline-content">
              <div class="vmap-timeline-head">
                <span class="vmap-timeline-place">JR阪和線「百舌鳥駅」へ</span>
                <span class="vmap-timeline-pill vmap-timeline-pill--jr">1駅・乗車 約1分</span>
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
      accessTileBar = tileBar;
      accessOfflineBanner = offlineBanner;
      accessModeRealBtn = realBtn;
      accessModeRouteBtn = routeBtn;
      syncTileProviderButtons();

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
