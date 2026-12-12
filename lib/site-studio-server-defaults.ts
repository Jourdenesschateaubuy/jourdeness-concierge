import { DEFAULT_SITE_STUDIO_CONFIG, type SiteStudioConfig } from "./site-studio-types";

// Server-only historical ranking defaults. Do not import into client components.
const rankingCopy: ReadonlyArray<readonly [string, string]> = [
  ["$1,980", "買一送一"],
  ["單瓶 $590", "任選 3 瓶 $1,100"],
  ["單瓶 $590", "任選 3 瓶 $1,100"],
  ["限定組合", "$1,290"],
  ["單桶 $599", "任選 2 桶 $1,100｜任選 5 桶 $2,750"],
  ["加鈣 $800｜蔓越莓 $990", "任選 3 盒 $1,600"],
];

export const SERVER_SITE_STUDIO_DEFAULTS: SiteStudioConfig = {
  ...DEFAULT_SITE_STUDIO_CONFIG,
  rankings: DEFAULT_SITE_STUDIO_CONFIG.rankings.map((item, index) => ({
    ...item,
    priceLine: rankingCopy[index]?.[0] ?? "",
    promoLine: rankingCopy[index]?.[1] ?? "",
  })),
};
