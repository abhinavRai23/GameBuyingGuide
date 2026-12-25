import { GameRecord, LiveDeal, StoreId } from "./types";

export const USD_TO_INR_APPROX = 86;
export const DEFAULT_EPIC_PREFERENCE_GAP_INR = 20;

export function getDealInrEstimate(deal: LiveDeal): number {
  if (deal.isFree) return 0;
  if (deal.priceInr !== null && deal.priceInr !== undefined) return deal.priceInr;
  if (deal.priceUsd !== undefined && deal.priceUsd !== null) {
    return Math.round(deal.priceUsd * USD_TO_INR_APPROX);
  }
  return 999999;
}

/**
 * Picks the best live deal for a game, honoring the user's Epic-first launcher
 * preference (if Epic carries the game and is cheaper or within `epicGapInr`,
 * recommend Epic so games stay consolidated in one launcher).
 * Respects `epicModWarning` (e.g. Skyrim SE SKSE mods).
 */
export function pickBestDeal(
  game: GameRecord,
  epicGapInr = DEFAULT_EPIC_PREFERENCE_GAP_INR
): LiveDeal | undefined {
  if (!game.liveDeals || game.liveDeals.length === 0) return undefined;

  const sorted = [...game.liveDeals].sort((a, b) => {
    if (a.isFree !== b.isFree) return a.isFree ? -1 : 1;
    return getDealInrEstimate(a) - getDealInrEstimate(b);
  });

  const cheapest = sorted[0];
  if (cheapest.isFree || cheapest.store === "epic" || game.epicModWarning) {
    return cheapest;
  }

  const epicDeal = sorted.find((d) => d.store === "epic");
  if (epicDeal && epicGapInr >= 0) {
    const epicPrice = getDealInrEstimate(epicDeal);
    const cheapestPrice = getDealInrEstimate(cheapest);
    if (epicPrice <= cheapestPrice + epicGapInr) {
      return epicDeal;
    }
  }

  return cheapest;
}

export function getPreferredStore(
  game: GameRecord,
  epicGapInr = DEFAULT_EPIC_PREFERENCE_GAP_INR
): StoreId {
  const best = pickBestDeal(game, epicGapInr);
  return best?.store || game.bestStore;
}

export function hasEpicPresence(game: GameRecord): boolean {
  return (
    game.bestStore === "epic" ||
    Boolean(game.previouslyFreeOnEpic) ||
    game.liveDeals.some((d) => d.store === "epic")
  );
}

export interface StoreMeta {
  id: StoreId;
  name: string;
  shortName: string;
  color: string;
  badgeClass: string;
  notes: string;
}

export const STORE_META: Record<StoreId, StoreMeta> = {
  steam: {
    id: "steam",
    name: "Steam",
    shortName: "Steam",
    color: "#38bdf8",
    badgeClass: "bg-sky-500/15 text-sky-300 border-sky-500/30",
    notes: "INR regional pricing, Steam Input, Workshop & SKSE mod support.",
  },
  epic: {
    id: "epic",
    name: "Epic Games Store",
    shortName: "Epic",
    color: "#a78bfa",
    badgeClass: "bg-violet-500/15 text-violet-300 border-violet-500/30",
    notes: "INR pricing + Epic Rewards cashback. Free games every Thursday & Dec 17–31 Holiday Giveaway.",
  },
  gog: {
    id: "gog",
    name: "GOG.com",
    shortName: "GOG",
    color: "#f472b6",
    badgeClass: "bg-pink-500/15 text-pink-300 border-pink-500/30",
    notes: "DRM-free offline installers — awesome for classics & modding (billed in USD).",
  },
  ubisoft: {
    id: "ubisoft",
    name: "Ubisoft Store",
    shortName: "Ubisoft",
    color: "#60a5fa",
    badgeClass: "bg-blue-500/15 text-blue-300 border-blue-500/30",
    notes: "Direct Ubisoft Connect launcher; matches major seasonal sales.",
  },
  other: {
    id: "other",
    name: "Other Store",
    shortName: "Other",
    color: "#94a3b8",
    badgeClass: "bg-slate-500/15 text-slate-300 border-slate-500/30",
    notes: "Fanatical, Humble, GreenManGaming, or standalone installer.",
  },
};

export function getSteamCoverUrl(steamAppId?: number, customUrl?: string): string | null {
  if (customUrl && customUrl.trim().length > 0) return customUrl.trim();
  if (!steamAppId) return null;
  return `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${steamAppId}/header.jpg`;
}

export function getStoreSearchUrl(store: StoreId, title: string, steamAppId?: number): string {
  const q = encodeURIComponent(title);
  switch (store) {
    case "steam":
      return steamAppId
        ? `https://store.steampowered.com/app/${steamAppId}/`
        : `https://store.steampowered.com/search/?term=${q}`;
    case "epic":
      return `https://store.epicgames.com/en-IN/browse?q=${q}`;
    case "gog":
      return `https://www.gog.com/en/games?query=${q}`;
    case "ubisoft":
      return `https://store.ubisoft.com/search?q=${q}`;
    default:
      return `https://isthereanydeal.com/search/?q=${q}`;
  }
}

export function mapCheapSharkStore(storeName: string): StoreId {
  const lower = storeName.toLowerCase();
  if (lower.includes("steam")) return "steam";
  if (lower.includes("epic")) return "epic";
  if (lower.includes("gog")) return "gog";
  if (lower.includes("uplay") || lower.includes("ubisoft")) return "ubisoft";
  return "other";
}

export const CHEAPSHARK_STORES: Record<string, string> = {
  "1": "Steam",
  "2": "GamersGate",
  "3": "GreenManGaming",
  "7": "GOG",
  "8": "Origin / EA",
  "11": "Humble Store",
  "13": "Ubisoft Connect",
  "15": "Fanatical",
  "21": "WinGameStore",
  "23": "GameBillet",
  "25": "Epic Games Store",
  "27": "Gamesplanet",
  "30": "IndieGala",
  "35": "DreamGame",
};

export const SALE_CALENDAR_2026 = [
  {
    store: "GOG Winter Sale",
    storeId: "gog" as StoreId,
    dates: "Dec 11–13, 2026 → Early Jan",
    highlight: "DRM-free classics & offline installers (billed in USD). Great for Skyrim, Shadow of Mordor, Alan Wake & Dishonored.",
  },
  {
    store: "Steam Winter Sale",
    storeId: "steam" as StoreId,
    dates: "Starts ~Dec 17, 2026",
    highlight: "Best INR regional pricing for MGSV, Sniper Elite 3, Splinter Cell Blacklist, Skyrim SE (SKSE mods) & AC Black Flag.",
  },
  {
    store: "Epic Holiday Sale & Daily Freebies",
    storeId: "epic" as StoreId,
    dates: "Dec 17–31, 2026 (Daily Free Game)",
    highlight: "INR pricing + Epic Rewards cashback. Check daily for 24-hour AAA giveaways (previously gave away Tomb Raider, Dishonored, BioShock & Control).",
  },
];
