import { getDealInrEstimate, pickBestDeal } from "./stores";
import { GameRecord, PlayabilityEstimate } from "./types";

/**
 * Curated 2026 Graphics & Story scores (1–10 scale) so older classics
 * aren't automatically ranked above richer, better-looking playable games
 * just because they hit 60 FPS on legacy engines.
 */
export const CURATED_SCORES_2026: Record<
  string,
  { gfx: number; story: number }
> = {
  // 1. Stealth & Tactical Assassination
  "splinter-cell-blacklist": { gfx: 7.9, story: 7.6 },
  "splinter-cell-conviction": { gfx: 6.4, story: 7.7 },
  "splinter-cell-chaos-theory": { gfx: 5.5, story: 7.4 },
  dishonored: { gfx: 7.6, story: 8.6 },
  "hitman-absolution": { gfx: 7.8, story: 7.2 },
  "hitman-blood-money": { gfx: 5.2, story: 7.0 },
  "hitman-woa": { gfx: 8.9, story: 7.8 },
  "mgsv-phantom-pain": { gfx: 8.9, story: 8.0 },
  "mgsv-ground-zeroes": { gfx: 8.6, story: 7.4 },
  "mark-of-the-ninja": { gfx: 7.8, story: 7.9 },

  // 2. Sniper & Tactical Squad Shooters
  "sniper-elite-3": { gfx: 7.5, story: 6.2 },
  "sniper-elite-4": { gfx: 8.3, story: 6.8 },
  "sniper-elite-v2-remastered": { gfx: 7.1, story: 6.1 },
  "sniper-ghost-warrior-2": { gfx: 6.4, story: 5.5 },
  "sniper-ghost-warrior-contracts-2": { gfx: 8.4, story: 6.0 },
  "sniper-ghost-warrior-3": { gfx: 7.4, story: 5.6 },
  "ghost-recon-future-soldier": { gfx: 7.1, story: 6.8 },
  "ghost-recon-aw2": { gfx: 5.0, story: 6.0 },
  "spec-ops-the-line": { gfx: 6.9, story: 9.4 },
  "brothers-in-arms-hells-highway": { gfx: 5.6, story: 8.2 },

  // 3. Story-Driven FPS & TPS
  "max-payne-3": { gfx: 8.4, story: 8.5 },
  "max-payne-2": { gfx: 4.8, story: 8.7 },
  "metro-2033-redux": { gfx: 8.0, story: 8.4 },
  "metro-last-light-redux": { gfx: 8.2, story: 8.5 },
  "bioshock-infinite": { gfx: 8.5, story: 9.4 },
  "bioshock-remastered": { gfx: 7.7, story: 9.2 },
  "call-of-juarez-gunslinger": { gfx: 7.2, story: 7.8 },
  "wolfenstein-new-order": { gfx: 8.0, story: 8.6 },
  "cod-mw2-2009": { gfx: 6.6, story: 8.3 },
  "crysis-3": { gfx: 8.8, story: 6.4 },
  "prey-2017": { gfx: 8.2, story: 8.8 },
  "control-ultimate-edition": { gfx: 9.0, story: 8.3 },
  "portal-2": { gfx: 7.5, story: 9.2 },
  "resident-evil-5": { gfx: 6.5, story: 6.8 },
  "the-last-of-us-part-1": { gfx: 9.6, story: 9.7 },

  // 4. Open-World Action & Exploration
  "far-cry-3": { gfx: 7.5, story: 8.5 },
  "far-cry-4": { gfx: 8.3, story: 7.9 },
  "sleeping-dogs-de": { gfx: 7.8, story: 8.6 },
  "mad-max": { gfx: 8.3, story: 7.2 },
  "watch-dogs": { gfx: 7.7, story: 7.4 },
  "just-cause-2": { gfx: 6.1, story: 5.0 },
  "just-cause-3": { gfx: 8.0, story: 4.9 },
  "fallout-4": { gfx: 7.6, story: 7.4 },
  "gta-v": { gfx: 8.5, story: 8.7 },
  "gta-v-enhanced": { gfx: 9.3, story: 8.7 },
  "mafia-2-classic": { gfx: 6.8, story: 8.8 },
  "mafia-2-definitive": { gfx: 7.9, story: 8.8 },
  "mafia-definitive-edition": { gfx: 9.0, story: 9.0 },
  "the-forest": { gfx: 7.0, story: 6.9 },
  "red-dead-redemption-2": { gfx: 9.7, story: 9.8 },
  "red-dead-redemption-1": { gfx: 7.4, story: 9.3 },
  "marvels-spider-man-2": { gfx: 9.5, story: 8.6 },
  "horizon-zero-dawn": { gfx: 9.1, story: 8.6 },
  "days-gone": { gfx: 8.8, story: 8.1 },
  "forza-horizon-5": { gfx: 9.5, story: 4.8 },

  // 5. Action-Adventure & RPG Classics
  "tomb-raider-2013": { gfx: 8.0, story: 7.9 },
  "rise-of-the-tomb-raider": { gfx: 8.8, story: 7.8 },
  "shadow-of-the-tomb-raider": { gfx: 9.1, story: 7.4 },
  "ac4-black-flag": { gfx: 8.1, story: 8.8 },
  "ac-rogue": { gfx: 7.6, story: 7.9 },
  "ac-2": { gfx: 5.8, story: 9.1 },
  "ac-brotherhood": { gfx: 6.2, story: 8.8 },
  "ac-revelations": { gfx: 6.6, story: 8.9 },
  "ac-3-remastered": { gfx: 7.5, story: 7.6 },
  "batman-arkham-city": { gfx: 7.9, story: 8.7 },
  "shadow-of-mordor": { gfx: 8.3, story: 7.6 },
  "deus-ex-hr": { gfx: 7.0, story: 9.0 },
  "resident-evil-4-uhd": { gfx: 5.9, story: 8.1 },
  "skyrim-se": { gfx: 7.9, story: 8.5 },
  "alan-wake": { gfx: 7.1, story: 8.8 },
  "beyond-two-souls": { gfx: 7.9, story: 7.8 },
  "heavy-rain": { gfx: 7.1, story: 8.3 },
  "outlast-2": { gfx: 8.2, story: 7.5 },
  "darksiders-2-deathinitive": { gfx: 7.2, story: 7.1 },
  "black-myth-wukong": { gfx: 9.8, story: 8.3 },
  "god-of-war-2018": { gfx: 9.4, story: 9.5 },
  "god-of-war-ragnarok": { gfx: 9.6, story: 9.3 },
  "detroit-become-human": { gfx: 9.0, story: 9.1 },
  "elden-ring": { gfx: 9.3, story: 8.4 },
  "age-of-empires-4": { gfx: 8.1, story: 6.5 },
  "uncharted-legacy-of-thieves": { gfx: 9.3, story: 9.2 },
  "fallout-new-vegas": { gfx: 4.9, story: 9.6 },
  "disco-elysium-final-cut": { gfx: 8.3, story: 9.8 },
  "the-room": { gfx: 7.1, story: 6.8 },
  "the-room-4-old-sins": { gfx: 8.2, story: 7.6 },
  // Common custom user additions matched by title fallback
  "batman-arkham-knight-heoy": { gfx: 9.0, story: 8.4 },
  "the-witcher-3-wild-hunt-remastered-jrln": { gfx: 9.3, story: 9.6 },
  "hogwarts-legacy-n270": { gfx: 9.4, story: 7.8 },
};

function inferGraphicsByYear(game: GameRecord): number {
  const titleLower = game.title.toLowerCase();
  if (titleLower.includes("arkham knight")) return 9.0;
  if (titleLower.includes("witcher 3")) return 9.3;
  if (titleLower.includes("cyberpunk")) return 9.7;
  if (titleLower.includes("red dead redemption 2")) return 9.7;
  if (titleLower.includes("sleeping dogs")) return 7.8;
  if (titleLower.includes("far cry 3")) return 7.5;
  if (titleLower.includes("blood money")) return 5.2;

  const y = game.releaseYear || 2015;
  let base = 7.2;
  if (y >= 2023) base = 9.2;
  else if (y >= 2020) base = 8.7;
  else if (y >= 2017) base = 8.2;
  else if (y >= 2014) base = 7.8;
  else if (y >= 2012) base = 7.3;
  else if (y >= 2009) base = 6.3;
  else base = 5.0;

  if (
    titleLower.includes("remastered") ||
    titleLower.includes("definitive") ||
    titleLower.includes("enhanced")
  ) {
    base = Math.min(9.6, base + 0.5);
  }
  return Number(base.toFixed(1));
}

function inferStoryScore(game: GameRecord): number {
  const titleLower = game.title.toLowerCase();
  if (titleLower.includes("witcher 3")) return 9.6;
  if (titleLower.includes("arkham knight")) return 8.4;
  if (titleLower.includes("sleeping dogs")) return 8.6;
  if (titleLower.includes("far cry 3")) return 8.5;
  if (titleLower.includes("blood money")) return 7.0;

  let base = 7.0;
  if (game.rating >= 5) base = 8.2;
  else if (game.rating === 4) base = 7.4;
  else if (game.rating === 3) base = 6.4;
  if (game.tags.some((t) => /story|narrative|mystery|rpg/i.test(t))) base += 0.6;
  return Number(Math.min(9.8, base).toFixed(1));
}

export interface GameScores2026 {
  graphicsScore: number; // 1–10
  storyScore: number; // 1–10
  playabilityScore: number; // 0–100 on active rig
  modernityScore: number; // 0–100 (2026 relevance)
  overallScore: number; // 0–100 multi-criteria smart priority
  valueScore: number; // 0–100 price + discount + overallScore
  effectivePriceInr: number;
  discountPercent: number;
  visualLabel: "Stunning" | "Holds Up" | "Decent" | "Dated";
}

export function getEffectivePriceInr(game: GameRecord, epicGapInr = 20): number {
  const live = pickBestDeal(game, epicGapInr);
  if (live) {
    const est = getDealInrEstimate(live);
    if (est < 999999) return est;
  }
  return game.expectedSaleInrMin;
}

export function getBestDiscountPercent(game: GameRecord): number {
  if (game.liveDeals.length === 0) return 0;
  return Math.max(...game.liveDeals.map((d) => (d.isFree ? 100 : d.discountPercent || 0)));
}

export function computeGameScores(
  game: GameRecord,
  estimate: PlayabilityEstimate,
  epicGapInr = 20
): GameScores2026 {
  const curated = CURATED_SCORES_2026[game.id];
  const graphicsScore =
    game.graphicsScore ?? curated?.gfx ?? inferGraphicsByYear(game);
  const storyScore =
    game.storyScore ?? curated?.story ?? inferStoryScore(game);

  // Playability score on active PC (heavily distinguishes playable vs laggy)
  const avgFps = (estimate.fpsMin + estimate.fpsMax) / 2;
  let playabilityScore = 10;
  if (avgFps >= 55) playabilityScore = 98;
  else if (avgFps >= 48) playabilityScore = 92;
  else if (avgFps >= 40) playabilityScore = 84;
  else if (avgFps >= 32) playabilityScore = 68;
  else if (avgFps >= 26) playabilityScore = 44;
  else if (avgFps >= 20) playabilityScore = 24;
  else playabilityScore = 10;

  // Modernity / 2026 feel score (controls, lighting, UI polish)
  const y = game.releaseYear || 2015;
  let modernityScore = 76;
  if (y >= 2021) modernityScore = 96;
  else if (y >= 2016) modernityScore = 90;
  else if (y >= 2013) modernityScore = 84;
  else if (y >= 2010) modernityScore = 74;
  else if (y >= 2007) modernityScore = 62;
  else modernityScore = 52;

  if (
    game.title.toLowerCase().includes("remastered") ||
    game.title.toLowerCase().includes("definitive") ||
    game.title.toLowerCase().includes("enhanced")
  ) {
    modernityScore = Math.min(96, modernityScore + 8);
  }

  // Weighted multi-criteria score:
  // 34% Playability on your PC + 35% 2026 Graphics + 21% Story + 10% Modern Polish
  let rawOverall =
    playabilityScore * 0.34 +
    graphicsScore * 10 * 0.35 +
    storyScore * 10 * 0.21 +
    modernityScore * 0.1;

  // If the game will badly lag on the active PC, cap it clearly below smooth games
  // so unplayable AAA titles drop down on MX110 but shoot to the top on RTX 3060/4070!
  if (avgFps < 20) rawOverall = Math.min(rawOverall, 46);
  else if (avgFps < 26) rawOverall = Math.min(rawOverall, 58);
  else if (avgFps < 32) rawOverall = Math.min(rawOverall, 70);

  const overallScore = Math.round(Math.max(10, Math.min(99, rawOverall)));

  // Value score balances Smart Score + INR affordability + active discount
  const effectivePriceInr = getEffectivePriceInr(game, epicGapInr);
  const discountPercent = getBestDiscountPercent(game);

  let priceFactor = 40;
  if (effectivePriceInr === 0) priceFactor = 100;
  else if (effectivePriceInr <= 100) priceFactor = 96;
  else if (effectivePriceInr <= 200) priceFactor = 89;
  else if (effectivePriceInr <= 350) priceFactor = 78;
  else if (effectivePriceInr <= 600) priceFactor = 66;
  else if (effectivePriceInr <= 1100) priceFactor = 52;
  else if (effectivePriceInr <= 1800) priceFactor = 38;
  else priceFactor = 24;

  const discountBonus = Math.min(10, discountPercent * 0.1);
  const valueScore = Math.round(
    Math.min(99, overallScore * 0.58 + priceFactor * 0.36 + discountBonus * 0.6)
  );

  let visualLabel: GameScores2026["visualLabel"] = "Dated";
  if (graphicsScore >= 8.5) visualLabel = "Stunning";
  else if (graphicsScore >= 7.0) visualLabel = "Holds Up";
  else if (graphicsScore >= 5.5) visualLabel = "Decent";

  return {
    graphicsScore,
    storyScore,
    playabilityScore,
    modernityScore,
    overallScore,
    valueScore,
    effectivePriceInr,
    discountPercent,
    visualLabel,
  };
}
