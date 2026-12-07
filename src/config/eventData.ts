export type SpotId = 'ennichi' | 'stage' | 'yosakoi' | 'kitchen';

export interface StampVisualConfig {
  readonly imagePath: string;
  readonly alt: string;
  readonly inkColor: string;
  readonly restRotateDeg: number;
}

export interface SpotConfig {
  readonly id: SpotId;
  readonly num: string;
  readonly qrToken: string;
  readonly passcode: string;
  readonly aliases: readonly string[];
  readonly shortName: string;
  readonly nameHtml: string;
  readonly subCaptionHtml: string;
  readonly sealLabel: string;
  readonly hintHtml: string;
  readonly descHtml: string;
  readonly stampVisual: StampVisualConfig;
}

export interface HighlightItem {
  readonly id: 'booth' | 'soodori' | 'ennichi';
  readonly titleHtml: string;
  readonly descHtml: string;
}

export const EVENT_INFO = {
  edition: '第15回',
  name: '堺よさこいかえる祭り',
  nameRubyHtml: '<ruby>堺<rt>さかい</rt></ruby>よさこいかえる<ruby>祭<rt>まつ</rt></ruby>り',
  dateShort: '2027.2.28 (日)',
  dateBadge: '第15回 2027.2.28',
  dateStamp: '2027.02.28 SAKAI',
  dateFull: '2027年2月28日（日）10:00〜18:00',
  organizer: '祭りFES実行委員会',
  admission: '入場無料・10:00〜18:00',
  theme: '人をかえる、若がえる、生きかえる、街をかえる、振りかえる、故郷にかえる',
  instagramHandle: '@sakai_kaeru',
  instagramUrl: 'https://www.instagram.com/sakai_kaeru/',
  xUrl: 'https://x.com/sakai_kaeru',
  prize: {
    firstLimit: 10,
    firstPrizeName: 'おかしセット（10しゅるい）',
    secondPrizeName: 'うまいぼう 2ほん',
    redemptionPlace: 'よさこいブース（ごほうび わたすところ）'
  },
  venues: {
    daisenAccess: 'JR阪和線「百舌鳥駅」より徒歩約9分',
    izumigaokaAccess: '南海泉北線「泉ヶ丘駅」より徒歩約3分',
    daisenMapUrl:
      'https://www.google.com/maps/dir/?api=1&destination=%E5%A4%A7%E4%BB%99%E5%85%AC%E5%9C%92+%E5%A4%A7%E8%8A%9D%E7%94%9F%E5%BA%83%E5%A0%B4+%E5%A0%BA%E5%B8%82',
    bigiMapUrl:
      'https://www.google.com/maps/dir/?api=1&destination=%E5%9B%BD%E9%9A%9B%E9%9A%9C%E5%AE%B3%E8%80%85%E4%BA%A4%E6%B5%81%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC+%E3%83%93%E3%83%83%E3%82%B0%E3%83%BB%E3%82%A2%E3%82%A4',
    koryuMapUrl:
      'https://www.google.com/maps/dir/?api=1&destination=%E5%A4%A7%E9%98%AA%E5%BA%9C%E7%AB%8B%E5%A4%A7%E5%9E%8B%E5%85%90%E7%AB%A5%E9%A4%A8%E3%83%93%E3%83%83%E3%82%B0%E3%83%90%E3%83%B3'
  },
  highlights: [
    {
      id: 'booth',
      titleHtml:
        'おおはた＆いしょうで <ruby>記<rt>き</rt></ruby><ruby>念<rt>ねん</rt></ruby><ruby>撮<rt>さつ</rt></ruby><ruby>影<rt>えい</rt></ruby>・ミニはたこうさく',
      descHtml:
        'よさこいブースで ほんものの いしょうや おおはたを つかった <ruby>写<rt>しゃ</rt></ruby><ruby>真<rt>しん</rt></ruby>や こうさくに チャレンジできるよ！'
    },
    {
      id: 'soodori',
      titleHtml:
        'フィナーレは みんなで「<ruby>総<rt>そう</rt></ruby><ruby>踊<rt>おど</rt></ruby>り」',
      descHtml:
        'みているひとも おどりこも いっしょに おどれるよ！はじめてのひとも ちいさいおこさまも だいかんげい！'
    },
    {
      id: 'ennichi',
      titleHtml:
        '<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>・ふわふわ<ruby>遊<rt>ゆう</rt></ruby><ruby>具<rt>ぐ</rt></ruby>・<ruby>高<rt>こう</rt></ruby><ruby>知<rt>ち</rt></ruby><ruby>物<rt>ぶっ</rt></ruby><ruby>産<rt>さん</rt></ruby><ruby>展<rt>てん</rt></ruby>',
      descHtml:
        'しゃてき・わなげ・スーパーボールすくいや ふわふわ<ruby>遊<rt>ゆう</rt></ruby><ruby>具<rt>ぐ</rt></ruby>、キッチンカーまで 1にち たっぷり あそべるよ！'
    }
  ] as readonly HighlightItem[]
} as const;

export const SPOTS: readonly SpotConfig[] = [
  {
    id: 'ennichi',
    num: '01',
    qrToken: 'KAERU-SPOT-1',
    passcode: '2801',
    aliases: ['ennichi'],
    shortName: '縁日',
    nameHtml: '<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>',
    subCaptionHtml: 'しゃてき・わなげ・ふわふわ<ruby>遊<rt>ゆう</rt></ruby><ruby>具<rt>ぐ</rt></ruby>のそば',
    sealLabel: '縁日かえる印',
    hintHtml:
      '<ruby>芝<rt>しば</rt></ruby><ruby>生<rt>ふ</rt></ruby><ruby>広<rt>ひろ</rt></ruby><ruby>場<rt>ば</rt></ruby>の <ruby>西<rt>にし</rt></ruby>がわ（ふわふわ<ruby>遊<rt>ゆう</rt></ruby><ruby>具<rt>ぐ</rt></ruby>の すぐちかく）にある「<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>エリア」の QRポスターを さがしてね！',
    descHtml:
      'しゃてき・わなげ・スーパーボールすくいなど <ruby>楽<rt>たの</rt></ruby>しい おみせが いっぱい！すぐとなりには ふわふわドーム＆スライダーも あるよ！',
    stampVisual: {
      imagePath: 'images/stamps/stamp-ennichi.png',
      alt: '縁日かえるスタンプ',
      inkColor: '#C83E2B',
      restRotateDeg: -5
    }
  },
  {
    id: 'stage',
    num: '02',
    qrToken: 'KAERU-SPOT-2',
    passcode: '2802',
    aliases: ['stage', 'shinsa'],
    shortName: '審査員席',
    nameHtml: '<ruby>審<rt>しん</rt></ruby><ruby>査<rt>さ</rt></ruby><ruby>員<rt>いん</rt></ruby><ruby>席<rt>せき</rt></ruby>',
    subCaptionHtml: 'ステージまえ・<ruby>高<rt>こう</rt></ruby><ruby>知<rt>ち</rt></ruby><ruby>物<rt>ぶっ</rt></ruby><ruby>産<rt>さん</rt></ruby><ruby>展<rt>てん</rt></ruby>ちかく',
    sealLabel: '熱演かえる印',
    hintHtml:
      'ステージまえの「<ruby>審<rt>しん</rt></ruby><ruby>査<rt>さ</rt></ruby><ruby>員<rt>いん</rt></ruby><ruby>席<rt>せき</rt></ruby>・<ruby>休<rt>きゅう</rt></ruby><ruby>憩<rt>けい</rt></ruby><ruby>所<rt>じょ</rt></ruby>・<ruby>高<rt>こう</rt></ruby><ruby>知<rt>ち</rt></ruby><ruby>物<rt>ぶっ</rt></ruby><ruby>産<rt>さん</rt></ruby><ruby>展<rt>てん</rt></ruby>」まわりの QRポスターを さがしてね！（※ステージすぐまえの ロープのなかには <ruby>入<rt>はい</rt></ruby>らないでね）',
    descHtml:
      'おどりこたちの げんきいっぱいな ステージを すぐちかくで おうえんできるよ！うしろには <ruby>休<rt>きゅう</rt></ruby><ruby>憩<rt>けい</rt></ruby><ruby>所<rt>じょ</rt></ruby>と <ruby>高<rt>こう</rt></ruby><ruby>知<rt>ち</rt></ruby><ruby>物<rt>ぶっ</rt></ruby><ruby>産<rt>さん</rt></ruby><ruby>展<rt>てん</rt></ruby>も あるよ。',
    stampVisual: {
      imagePath: 'images/stamps/stamp-stage.png',
      alt: '熱演かえるスタンプ',
      inkColor: '#1E6B47',
      restRotateDeg: 4
    }
  },
  {
    id: 'yosakoi',
    num: '03',
    qrToken: 'KAERU-SPOT-3',
    passcode: '2803',
    aliases: ['yosakoi', 'booth'],
    shortName: 'よさこいブース',
    nameHtml: 'よさこいブース',
    subCaptionHtml: 'いしょう<ruby>撮<rt>さつ</rt></ruby><ruby>影<rt>えい</rt></ruby>・こうさく・ごほうび',
    sealLabel: '体験かえる印',
    hintHtml:
      '<ruby>広<rt>ひろ</rt></ruby><ruby>場<rt>ば</rt></ruby>の <ruby>南<rt>みなみ</rt></ruby>がわにある「よさこいブース」の QRを よみとろう！ごほうびを わたすところも ここだよ！',
    descHtml:
      'ほんものの いしょうや おおはたで <ruby>記<rt>き</rt></ruby><ruby>念<rt>ねん</rt></ruby><ruby>撮<rt>さつ</rt></ruby><ruby>影<rt>えい</rt></ruby>や、ミニはたづくりこうさくが <ruby>楽<rt>たの</rt></ruby>しめるよ！スタンプが 4つ そろったら スタッフに がめんを みせてね！',
    stampVisual: {
      imagePath: 'images/stamps/stamp-yosakoi.png',
      alt: '体験かえるスタンプ',
      inkColor: '#1E4D8C',
      restRotateDeg: -3
    }
  },
  {
    id: 'kitchen',
    num: '04',
    qrToken: 'KAERU-SPOT-4',
    passcode: '2804',
    aliases: ['kitchen'],
    shortName: 'キッチンカー',
    nameHtml: 'キッチンカー',
    subCaptionHtml: 'ステージうしろ・おいしいグルメ',
    sealLabel: '満腹かえる印',
    hintHtml:
      'ステージの うしろ（<ruby>北<rt>きた</rt></ruby>がわの みちぞい）にある「キッチンカー」の QRポスターを さがしてね！',
    descHtml:
      'あつあつグルメや あまいスイーツが だいしゅうごう！おなかいっぱい たべたら ゴミばこ（エコステーション）で ぶんべつしてね。',
    stampVisual: {
      imagePath: 'images/stamps/stamp-kitchen.png',
      alt: '満腹かえるスタンプ',
      inkColor: '#B85A14',
      restRotateDeg: 6
    }
  }
] as const;

export const DEFAULT_PLAYER_NAMES = [
  'ひとりめ',
  'ふたりめ',
  'さんにんめ',
  'よにんめ',
  'ごにんめ'
] as const;

export const PLAYER_COLORS = [
  '#BCCD5D',
  '#FFD43D',
  '#FCA5A5',
  '#93C5FD',
  '#D8B4FE'
] as const;

export const CHEER_MESSAGES: readonly string[] = [
  '<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>エリアには しゃてきや わなげ、すぐとなりに ふわふわ<ruby>遊<rt>ゆう</rt></ruby><ruby>具<rt>ぐ</rt></ruby>も あるケロ！',
  'よさこいブースでは ほんものの いしょうや おおはたで カッコいい <ruby>写<rt>しゃ</rt></ruby><ruby>真<rt>しん</rt></ruby>が とれるケロ！',
  'おなかが すいたら ステージうしろの キッチンカーへ GOケロ！',
  '<ruby>審<rt>しん</rt></ruby><ruby>査<rt>さ</rt></ruby><ruby>員<rt>いん</rt></ruby><ruby>席<rt>せき</rt></ruby>の ちかくには <ruby>高<rt>こう</rt></ruby><ruby>知<rt>ち</rt></ruby><ruby>物<rt>ぶっ</rt></ruby><ruby>産<rt>さん</rt></ruby><ruby>展<rt>てん</rt></ruby>や <ruby>休<rt>きゅう</rt></ruby><ruby>憩<rt>けい</rt></ruby><ruby>所<rt>じょ</rt></ruby>も あるケロ！',
  '4つ あつめると、はやいもの勝ち10にんに おかしセット、11にんめ〜も うまいぼう2ほんが もらえるケロ！'
] as const;

export function getStaffPasscodes(): readonly string[] {
  const envCode = (import.meta.env?.VITE_STAFF_PASSCODE as string | undefined)?.trim().toLowerCase();
  return envCode ? [envCode, '0228', 'kaeru15'] : ['0228', 'kaeru15'];
}

export function getSpotById(id: string): SpotConfig | undefined {
  const normalized = id.trim().toLowerCase();
  return SPOTS.find((s) => s.id === normalized || s.aliases.includes(normalized));
}

export function getStampImageUrl(spot: SpotConfig): string {
  const base = import.meta.env.BASE_URL || './';
  return `${base}${spot.stampVisual.imagePath}`;
}

export function resolveSpotFromInput(raw: string): SpotConfig | null {
  if (!raw) return null;
  const text = raw.trim();
  const upper = text.toUpperCase();
  const lower = text.toLowerCase();

  for (const sp of SPOTS) {
    if (
      upper === sp.qrToken ||
      text === sp.passcode ||
      upper.includes(sp.qrToken) ||
      lower === sp.id ||
      sp.aliases.includes(lower)
    ) {
      return sp;
    }
  }

  const match = text.match(/[?&#]spot=([a-z0-9_-]+)/i);
  if (match && match[1]) {
    const candidate = match[1].toLowerCase();
    return (
      SPOTS.find(
        (sp) => sp.id === candidate || sp.passcode === candidate || sp.aliases.includes(candidate)
      ) ?? null
    );
  }

  return null;
}
