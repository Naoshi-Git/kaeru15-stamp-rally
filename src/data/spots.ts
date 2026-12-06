export type SpotId = 'ennichi' | 'shinsa' | 'booth' | 'kitchen';

export interface SpotConfig {
  readonly id: SpotId;
  readonly num: string;
  readonly qrToken: string;
  readonly passcode: string;
  readonly shortName: string;
  readonly nameHtml: string;
  readonly subCaption: string;
  readonly sealLabel: string;
  readonly hintText: string;
  readonly descText: string;
  readonly stampVariant: SpotId;
}

export const SPOTS: readonly SpotConfig[] = [
  {
    id: 'ennichi',
    num: '01',
    qrToken: 'KAERU-SPOT-1',
    passcode: '2801',
    shortName: '縁日',
    nameHtml: '<ruby>縁<rt>えん</rt></ruby><ruby>日<rt>にち</rt></ruby>',
    subCaption: '射的・輪投げ・ふわふわ遊具そば',
    sealLabel: '縁日かえる印',
    hintText: '芝生広場の西側（ふわふわ遊具のすぐ上）にある「縁日エリア」のQRポスターをさがしてね！',
    descText: '射的・輪投げ・スーパーボールすくいなど楽しい屋台がいっぱい！すぐ隣にはふわふわドーム＆スライダーもあるよ！',
    stampVariant: 'ennichi'
  },
  {
    id: 'shinsa',
    num: '02',
    qrToken: 'KAERU-SPOT-2',
    passcode: '2802',
    shortName: '審査員席',
    nameHtml: '<ruby>審<rt>しん</rt></ruby><ruby>査<rt>さ</rt></ruby><ruby>員<rt>いん</rt></ruby><ruby>席<rt>せき</rt></ruby>',
    subCaption: 'ステージ正面・高知物産展ちかく',
    sealLabel: '熱演かえる印',
    hintText: 'ステージ正面奥の「審査員席・休憩所・高知物産展」まわりのQRポスターをさがしてね！（※前の立ち見禁止エリアには入らないでね）',
    descText: '踊り子たちの迫力あふれる演舞を間近で応援できる特等エリア！すぐ後ろに休憩所と高知物産展もあります。',
    stampVariant: 'shinsa'
  },
  {
    id: 'booth',
    num: '03',
    qrToken: 'KAERU-SPOT-3',
    passcode: '2803',
    shortName: 'よさこいブース',
    nameHtml: 'よさこいブース',
    subCaption: '衣装撮影・工作・景品引換',
    sealLabel: '体験かえる印',
    hintText: '広場南側（球技エリアの隣）にある「よさこいブース」のQRをよみとろう！景品交換の受付もここにあるよ！',
    descText: '本物の衣装や大旗での記念撮影、ミニ旗づくり工作が楽しめる体験ブース！4つスタンプがそろったらスタッフに画面を見せてね！',
    stampVariant: 'booth'
  },
  {
    id: 'kitchen',
    num: '04',
    qrToken: 'KAERU-SPOT-4',
    passcode: '2804',
    shortName: 'キッチンカー',
    nameHtml: 'キッチンカー',
    subCaption: 'ステージ北側・飲食エリア',
    sealLabel: '満腹かえる印',
    hintText: 'ステージうしろ（北側の園路沿い）にある「キッチンカー・飲食エリア」のQRポスターをさがしてね！',
    descText: 'あつあつグルメやあまいスイーツが大集合！おなかいっぱい食べたらエコステーションで分別にも協力してね。',
    stampVariant: 'kitchen'
  }
] as const;

export function getSpotById(id: string): SpotConfig | undefined {
  return SPOTS.find((s) => s.id === id);
}

export function resolveSpotFromInput(raw: string): SpotConfig | null {
  if (!raw) return null;
  const text = raw.trim();
  const upper = text.toUpperCase();

  for (const sp of SPOTS) {
    if (
      upper === sp.qrToken ||
      text === sp.passcode ||
      upper.includes(sp.qrToken) ||
      text.toLowerCase() === sp.id
    ) {
      return sp;
    }
  }

  const match = text.match(/[?&#]spot=([a-z0-9_-]+)/i);
  if (match && match[1]) {
    const candidate = match[1].toLowerCase();
    return SPOTS.find((sp) => sp.id === candidate || sp.passcode === candidate) ?? null;
  }

  return null;
}
