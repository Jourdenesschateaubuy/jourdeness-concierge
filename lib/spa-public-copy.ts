// G7.5C: conservative public-copy screening, not a confidentiality guarantee.
// Never apply this policy to stored internal prices or retail product content.
const PRICE_COPY_PATTERNS: readonly RegExp[] = [
  /(?:NT\s*\$|TWD|USD|HKD|新臺幣|新台幣|台幣|臺幣|\$|¥|€|£)\s*\d/iu,
  /\d[\d,.\s]*\s*(?:元|圓|塊錢|NTD|TWD|NT\$)/iu,
  /(?:原價|售價|優惠價|活動價|產地價|特價|定價|市價|會員價|折扣價|組合價|價格|價值|單價|現省|立省|折抵|滿額|限量優惠|限時優惠|限量出清|價格洽詢|LINE\s*詢價|免運|本月優惠|組合優惠|任選優惠)/iu,
  /買\s*[一二兩三四五六七八九十百零\d]+\s*(?:件|瓶|盒|組|入|支|罐|桶|包)?\s*(?:送|贈)/u,
  /(?:第\s*[一二兩三四五六七八九十\d]+\s*件|任選|加購|加價購|折扣|促銷|優惠|特惠|買贈|贈品|買送|滿\s*\d)/u,
  /\d+(?:\.\d+)?\s*折/u,
  /\d+\s*\+\s*\d+\s*(?:優惠|特價|組合|送)/u,
  /(?:price|discount|sale price|special offer|buy\s*\d+\s*get\s*\d+)\b/iu,
];

export function hasSpaPriceCopy(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.normalize("NFKC").replace(/[\u200B-\u200D\uFEFF]/g, "");
  return PRICE_COPY_PATTERNS.some(pattern => pattern.test(normalized));
}

export function spaPublicText(value: string | null | undefined): string | undefined {
  return typeof value === "string" && !hasSpaPriceCopy(value) ? value : undefined;
}

