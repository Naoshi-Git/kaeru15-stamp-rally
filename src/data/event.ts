export const EVENT_INFO = {
  edition: '第15回',
  name: '堺よさこいかえる祭り',
  dateShort: '2027.2.28 (日)',
  dateFull: '2027年2月28日（日）10:00〜18:00',
  organizer: '祭りFES実行委員会',
  admission: '入場無料・雨天決行（荒天中止）',
  theme: '人をかえる、若がえる、生きかえる、街をかえる、振りかえる、故郷にかえる',
  instagramHandle: '@sakai_kaeru',
  instagramUrl: 'https://www.instagram.com/sakai_kaeru/',
  xUrl: 'https://x.com/sakai_kaeru',
  prize: {
    firstLimit: 10,
    firstPrizeName: 'お菓子の詰め合わせ',
    secondPrizeName: 'うまい棒 2本',
    redemptionPlace: 'よさこいブース（体験・景品引換窓口）'
  },
  venues: {
    daisenAccess: 'JR阪和線「百舌鳥駅」より徒歩約9分',
    izumigaokaAccess: '南海泉北線「泉ヶ丘駅」より徒歩約3分',
    daisenMapUrl: 'https://www.google.com/maps/search/?api=1&query=%E5%A4%A7%E4%BB%99%E5%85%AC%E5%9C%92+%E5%A4%A7%E8%8A%9D%E7%94%9F%E5%BA%83%E5%A0%B4+%E5%A0%BA%E5%B8%82',
    bigiMapUrl: 'https://www.google.com/maps/search/?api=1&query=%E5%9B%BD%E9%9A%9B%E9%9A%9C%E5%AE%B3%E8%80%85%E4%BA%A4%E6%B5%81%E3%82%BB%E3%83%B3%E3%82%BF%E3%83%BC+%E3%83%93%E3%83%83%E3%82%B0%E3%83%BB%E3%82%A2%E3%82%A4'
  }
} as const;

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

export const CHEER_MESSAGES = [
  '縁日エリアには射的や輪投げ、すぐとなりにふわふわ遊具もあるケロ！',
  'よさこいブースでは本物の衣装や大旗でカッコいい写真がとれるケロ！',
  'おなかがすいたらステージ北側のキッチンカーへGOケロ！',
  '審査員席のちかくには高知物産展や休憩所もあるケロ！',
  '4つあつめると、先着10名さまにお菓子の詰め合わせ、その後もうまい棒2本がもらえるケロ！'
] as const;
