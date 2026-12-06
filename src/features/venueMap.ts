import type { SpotId } from '../data/spots';
import type { StampRecord } from '../store/rallyStore';

export function buildDaisenParkMapSvg(stamps: Record<SpotId, StampRecord | null>): string {
  const statusBadge = (id: SpotId, x: number, y: number) => {
    if (stamps[id]) {
      return (
        `<g transform="translate(${x}, ${y})">` +
        '<circle r="11" fill="#166534" stroke="#FFFFFF" stroke-width="2"/>' +
        '<path d="M-4.5 0.5 L-1.2 3.8 L5 -3.5" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</g>'
      );
    }
    return '';
  };

  return `
  <svg viewBox="0 0 400 340" role="img" aria-label="大仙公園 大芝生広場 スタンプラリー配置図">
    <rect x="0" y="0" width="400" height="340" fill="#DCECC9"/>
    <path d="M 0 18 Q 160 22 290 42 T 400 95" fill="none" stroke="#EFECE2" stroke-width="14"/>
    <path d="M 8 100 L 58 340" fill="none" stroke="#EFECE2" stroke-width="12"/>
    <path d="M 0 215 L 220 295" fill="none" stroke="#E7F2D8" stroke-width="4"/>

    <g fill="#7FA668" stroke="#2D4B22" stroke-width="1.2">
      <circle cx="42" cy="48" r="16"/><circle cx="64" cy="54" r="13"/>
      <circle cx="332" cy="30" r="15"/><circle cx="356" cy="40" r="18"/>
      <circle cx="28" cy="145" r="14"/><circle cx="372" cy="185" r="16"/>
      <circle cx="176" cy="222" r="17"/><circle cx="198" cy="228" r="14"/>
      <circle cx="330" cy="296" r="18"/><circle cx="358" cy="306" r="15"/>
    </g>

    <!-- Stage -->
    <line x1="172" y1="68" x2="238" y2="68" stroke="#1A1A1C" stroke-width="3.5"/>
    <text x="205" y="63" text-anchor="middle" font-size="8" font-weight="700" fill="#1A1A1C">バックパネル</text>
    <rect x="172" y="71" width="66" height="35" rx="3" fill="#D5E5FA" stroke="#1D4ED8" stroke-width="2" stroke-dasharray="5,3"/>
    <text x="205" y="86" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1E3A8A">【ステージ】</text>
    <text x="205" y="99" text-anchor="middle" font-size="9" font-weight="700" fill="#1E3A8A">大仙公園</text>

    <!-- Viewing & Rest -->
    <rect x="162" y="108" width="88" height="54" rx="2" fill="rgba(201,23,30,0.08)" stroke="#C9171E" stroke-width="1.6" stroke-dasharray="5,3"/>
    <text x="206" y="121" text-anchor="middle" font-size="8.5" font-weight="900" fill="#C9171E">立ち見禁止エリア</text>
    <rect x="168" y="142" width="24" height="16" fill="#FFFFFF" stroke="#1A1A1C" stroke-width="1.4"/>
    <text x="180" y="153" text-anchor="middle" font-size="7" font-weight="700" fill="#1A1A1C">来賓</text>
    <rect x="168" y="172" width="32" height="18" fill="#FFFFFF" stroke="#1A1A1C" stroke-width="1.4"/>
    <text x="184" y="199" text-anchor="middle" font-size="8" font-weight="700" fill="#1A1A1C">高知物産展</text>
    <rect x="208" y="172" width="42" height="20" fill="#FFF9DB" stroke="#B45309" stroke-width="1.5" stroke-dasharray="4,2"/>
    <text x="229" y="185" text-anchor="middle" font-size="8.5" font-weight="900" fill="#78350F">休憩所</text>

    <!-- Play Areas -->
    <rect x="64" y="188" width="86" height="50" rx="3" fill="#FCE7F3" stroke="#BE185D" stroke-width="1.8"/>
    <text x="107" y="206" text-anchor="middle" font-size="9.5" font-weight="900" fill="#831843">ふわふわ遊具</text>
    <text x="107" y="219" text-anchor="middle" font-size="7.5" font-weight="700" fill="#831843">ドーム・スライダー</text>

    <rect x="92" y="264" width="76" height="54" rx="3" fill="#ECFCCB" stroke="#3F6212" stroke-width="1.8"/>
    <text x="130" y="284" text-anchor="middle" font-size="9.5" font-weight="900" fill="#2D4B22">球技エリア</text>
    <text x="130" y="298" text-anchor="middle" font-size="7.5" font-weight="700" fill="#2D4B22">ボール等</text>

    <!-- SPOT 01: 縁日 -->
    <g class="map-spot-pin" data-map-spot="ennichi" tabindex="0" role="button" aria-label="SPOT 01 縁日エリア">
      <rect x="60" y="122" width="94" height="62" rx="4" fill="transparent"/>
      <rect x="64" y="126" width="86" height="54" rx="4" fill="${stamps.ennichi ? '#EDF3E4' : '#FEF3C7'}" stroke="${stamps.ennichi ? '#166534' : '#C9171E'}" stroke-width="2.5"/>
      <rect x="64" y="126" width="48" height="16" rx="2" fill="${stamps.ennichi ? '#166534' : '#C9171E'}"/>
      <text x="88" y="137" text-anchor="middle" font-size="8.5" font-weight="900" fill="#FFFFFF">SPOT 01</text>
      <text x="107" y="156" text-anchor="middle" font-size="11" font-weight="900" fill="#1A1A1C">縁日エリア</text>
      <text x="107" y="170" text-anchor="middle" font-size="7.5" font-weight="700" fill="#454842">射的・輪投げ等</text>
      ${statusBadge('ennichi', 148, 128)}
    </g>

    <!-- SPOT 02: 審査員席 -->
    <g class="map-spot-pin" data-map-spot="shinsa" tabindex="0" role="button" aria-label="SPOT 02 審査員席周辺">
      <rect x="212" y="124" width="102" height="48" rx="4" fill="transparent"/>
      <rect x="216" y="128" width="94" height="40" rx="4" fill="${stamps.shinsa ? '#EDF3E4' : '#FFFDF8'}" stroke="${stamps.shinsa ? '#166534' : '#C9171E'}" stroke-width="2.5"/>
      <rect x="216" y="128" width="48" height="15" rx="2" fill="${stamps.shinsa ? '#166534' : '#C9171E'}"/>
      <text x="240" y="139" text-anchor="middle" font-size="8" font-weight="900" fill="#FFFFFF">SPOT 02</text>
      <text x="263" y="158" text-anchor="middle" font-size="10" font-weight="900" fill="#1A1A1C">審査員席周辺</text>
      ${statusBadge('shinsa', 308, 130)}
    </g>

    <!-- SPOT 03: よさこいブース -->
    <g class="map-spot-pin" data-map-spot="booth" tabindex="0" role="button" aria-label="SPOT 03 よさこいブース（景品引換）">
      <rect x="170" y="260" width="132" height="62" rx="4" fill="transparent"/>
      <rect x="174" y="264" width="124" height="54" rx="4" fill="${stamps.booth ? '#EDF3E4' : '#F3E8FF'}" stroke="${stamps.booth ? '#166534' : '#C9171E'}" stroke-width="2.5"/>
      <rect x="174" y="264" width="50" height="16" rx="2" fill="${stamps.booth ? '#166534' : '#C9171E'}"/>
      <text x="199" y="275" text-anchor="middle" font-size="8.5" font-weight="900" fill="#FFFFFF">SPOT 03</text>
      <rect x="226" y="264" width="72" height="16" rx="2" fill="#2D4B22"/>
      <text x="262" y="275" text-anchor="middle" font-size="8" font-weight="900" fill="#FFF102">景品引換所</text>
      <text x="236" y="295" text-anchor="middle" font-size="10.5" font-weight="900" fill="#1A1A1C">よさこいブース</text>
      <text x="236" y="309" text-anchor="middle" font-size="7.5" font-weight="700" fill="#454842">衣装撮影・ミニ旗工作</text>
      ${statusBadge('booth', 296, 266)}
    </g>

    <!-- SPOT 04: キッチンカー -->
    <g class="map-spot-pin" data-map-spot="kitchen" tabindex="0" role="button" aria-label="SPOT 04 キッチンカー・飲食">
      <rect x="192" y="6" width="124" height="48" rx="4" fill="transparent"/>
      <rect x="196" y="8" width="116" height="40" rx="4" fill="${stamps.kitchen ? '#EDF3E4' : '#FFFDF8'}" stroke="${stamps.kitchen ? '#166534' : '#C9171E'}" stroke-width="2.5"/>
      <rect x="196" y="8" width="48" height="14" rx="2" fill="${stamps.kitchen ? '#166534' : '#C9171E'}"/>
      <text x="220" y="18.5" text-anchor="middle" font-size="8" font-weight="900" fill="#FFFFFF">SPOT 04</text>
      <text x="254" y="34" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1A1A1C">キッチンカー・飲食</text>
      <text x="254" y="44" text-anchor="middle" font-size="7" font-weight="700" fill="#454842">エコステ併設</text>
      ${statusBadge('kitchen', 310, 12)}
    </g>

    <rect x="8" y="8" width="134" height="22" rx="3" fill="#2D4B22"/>
    <text x="75" y="23" text-anchor="middle" font-size="10" font-weight="900" fill="#FFFFFF">大仙公園 会場マップ</text>
  </svg>`;
}

export function buildCityVenuesMapSvg(): string {
  return `
  <svg viewBox="0 0 400 315" role="img" aria-label="堺市内 全3会場のアクセス案内図">
    <rect x="0" y="0" width="400" height="315" fill="#F7F5EE"/>
    <rect x="14" y="12" width="372" height="124" rx="6" fill="#EDF3E4" stroke="#2D4B22" stroke-width="2"/>
    <rect x="14" y="12" width="122" height="22" rx="4" fill="#2D4B22"/>
    <text x="75" y="27" text-anchor="middle" font-size="10" font-weight="900" fill="#FFFFFF">北エリア（堺区）</text>

    <text x="26" y="54" font-size="13" font-weight="900" fill="#1A1A1C">① 大仙公園会場（大芝生広場）</text>
    <text x="26" y="72" font-size="9.5" font-weight="700" fill="#454842">・メインステージ（18m×12m）／フィナーレ・表彰式</text>
    <text x="26" y="89" font-size="9.5" font-weight="900" fill="#C9171E">・スタンプラリー4スポット／縁日／キッチンカー／総踊り</text>
    <text x="26" y="106" font-size="9" font-weight="700" fill="#2D4B22">・設備：公園内トイレ／休憩所／エコステ</text>
    <text x="26" y="124" font-size="8.8" font-weight="900" fill="#1A1A1C">［最寄：JR阪和線「百舌鳥駅」徒歩約9分］</text>

    <line x1="200" y1="136" x2="200" y2="168" stroke="#2D4B22" stroke-width="3" stroke-dasharray="4,3"/>
    <rect x="118" y="142" width="164" height="20" rx="10" fill="#FFF102" stroke="#1A1A1C" stroke-width="1.5"/>
    <text x="200" y="156" text-anchor="middle" font-size="9" font-weight="900" fill="#1A1A1C">堺の街をめぐってハシゴ観覧OK！</text>

    <rect x="14" y="170" width="372" height="132" rx="6" fill="#FFFFFF" stroke="#2D4B22" stroke-width="2"/>
    <rect x="14" y="170" width="184" height="22" rx="4" fill="#2D4B22"/>
    <text x="106" y="185" text-anchor="middle" font-size="9.5" font-weight="900" fill="#FFFFFF">南エリア（南海泉北線「泉ヶ丘駅」徒歩3分）</text>

    <rect x="24" y="200" width="170" height="90" rx="4" fill="#F7F5EE" stroke="#62665E" stroke-width="1.5"/>
    <text x="32" y="218" font-size="10.5" font-weight="900" fill="#2D4B22">② ビッグ・アイ多目的ホール</text>
    <text x="32" y="236" font-size="8.5" font-weight="700" fill="#1A1A1C">・屋内ホール照明ステージ</text>
    <text x="32" y="252" font-size="8.5" font-weight="700" fill="#1A1A1C">・1次審査実施会場</text>
    <text x="32" y="268" font-size="8.5" font-weight="900" fill="#8C331E">・救護スペース（待機室）</text>
    <text x="32" y="283" font-size="8.5" font-weight="700" fill="#454842">・館内トイレ／更衣室あり</text>

    <rect x="204" y="200" width="172" height="90" rx="4" fill="#F7F5EE" stroke="#62665E" stroke-width="1.5"/>
    <text x="212" y="218" font-size="10.5" font-weight="900" fill="#2D4B22">③ 交流広場（ビッグバン前）</text>
    <text x="212" y="236" font-size="8.5" font-weight="700" fill="#1A1A1C">・ビッグ・アイ隣の屋外会場</text>
    <text x="212" y="252" font-size="8.5" font-weight="700" fill="#1A1A1C">・演舞スペース 18m×12m</text>
    <text x="212" y="268" font-size="8.5" font-weight="700" fill="#1A1A1C">・踊り子との距離が超間近！</text>
    <text x="212" y="283" font-size="8.5" font-weight="700" fill="#454842">・泉ヶ丘駅から歩いてすぐ</text>
  </svg>`;
}
