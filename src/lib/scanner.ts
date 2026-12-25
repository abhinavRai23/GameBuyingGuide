import { CHEAPSHARK_STORES, getDealInrEstimate, mapCheapSharkStore, USD_TO_INR_APPROX } from "./stores";
import {
  FreebieItem,
  GameRecord,
  HotDealItem,
  LiveDeal,
  ScanSourceStatus,
} from "./types";

function cleanSearchTitle(title: string): string {
  return title
    .replace(/™|®/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/™|®|:|-|–|—|'|’/g, " ")
    .replace(/\b(game of the year|goty|edition|remastered|definitive|director s cut|classic|redux|dx11|special|original|uhd|20 year celebration)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function matchGameByTitle(
  games: GameRecord[],
  candidateTitle: string,
  steamAppId?: string | number
): GameRecord | undefined {
  if (steamAppId) {
    const numId = Number(steamAppId);
    const byId = games.find((g) => g.steamAppId === numId);
    if (byId) return byId;
  }
  const norm = normalizeTitle(candidateTitle);
  if (norm.length < 4) return undefined;

  return games.find((g) => {
    const gn = normalizeTitle(g.title);
    return gn === norm || (gn.length >= 6 && norm.includes(gn)) || (norm.length >= 6 && gn.includes(norm));
  });
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 10000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "GameBuyGuide/1.0 (+local-portal)",
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

interface EpicPromotionsResponse {
  data?: {
    Catalog?: {
      searchStore?: {
        elements?: Array<{
          id: string;
          title: string;
          description?: string;
          productSlug?: string | null;
          urlSlug?: string | null;
          keyImages?: Array<{ type: string; url: string }>;
          offerMappings?: Array<{ pageSlug?: string; pageType?: string }>;
          catalogNs?: { mappings?: Array<{ pageSlug?: string; pageType?: string }> };
          price?: {
            totalPrice?: {
              discountPrice?: number;
              originalPrice?: number;
            };
          };
          promotions?: {
            promotionalOffers?: Array<{
              promotionalOffers?: Array<{
                startDate?: string;
                endDate?: string;
                discountSetting?: { discountPercentage?: number };
              }>;
            }>;
            upcomingPromotionalOffers?: Array<{
              promotionalOffers?: Array<{
                startDate?: string;
                endDate?: string;
                discountSetting?: { discountPercentage?: number };
              }>;
            }>;
          };
        }>;
      };
    };
  };
}

export async function scanEpicFreebies(
  games: GameRecord[]
): Promise<{ freebies: FreebieItem[]; status: ScanSourceStatus; matchedDeals: Map<string, LiveDeal> }> {
  const nowIso = new Date().toISOString();
  const matchedDeals = new Map<string, LiveDeal>();

  try {
    const data = await fetchJsonWithTimeout<EpicPromotionsResponse>(
      "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=IN&allowCountries=IN",
      10000
    );
    const elements = data?.data?.Catalog?.searchStore?.elements ?? [];
    const freebies: FreebieItem[] = [];

    for (const el of elements) {
      const currentOffer = el.promotions?.promotionalOffers?.[0]?.promotionalOffers?.[0];
      const upcomingOffer = el.promotions?.upcomingPromotionalOffers?.[0]?.promotionalOffers?.[0];
      const isFreeNow =
        el.price?.totalPrice?.discountPrice === 0 &&
        (currentOffer?.discountSetting?.discountPercentage === 0 || Boolean(currentOffer));
      const isFreeUpcoming =
        Boolean(upcomingOffer) && upcomingOffer?.discountSetting?.discountPercentage === 0;

      if (!isFreeNow && !isFreeUpcoming) continue;

      const slug =
        el.catalogNs?.mappings?.find((m) => m.pageType === "productHome")?.pageSlug ||
        el.offerMappings?.find((m) => m.pageType === "productHome")?.pageSlug ||
        el.productSlug ||
        el.urlSlug ||
        "";
      const url = slug
        ? `https://store.epicgames.com/en-US/p/${slug.replace(/^\/+|\/home$/g, "")}`
        : `https://store.epicgames.com/en-US/free-games`;

      const image =
        el.keyImages?.find((i) => i.type === "OfferImageWide")?.url ||
        el.keyImages?.find((i) => i.type === "DieselStoreFrontWide")?.url ||
        el.keyImages?.find((i) => i.type === "Thumbnail")?.url;

      const matched = matchGameByTitle(games, el.title);

      freebies.push({
        id: `epic-${el.id}`,
        title: el.title,
        store: "epic",
        status: isFreeNow ? "active" : "upcoming",
        description: el.description || "Free giveaway on Epic Games Store.",
        imageUrl: image,
        url,
        endsAt: isFreeNow ? currentOffer?.endDate : upcomingOffer?.endDate,
        startsAt: isFreeNow ? currentOffer?.startDate : upcomingOffer?.startDate,
        matchedGameId: matched?.id,
      });

      if (matched && isFreeNow) {
        matchedDeals.set(matched.id, {
          store: "epic",
          priceInr: 0,
          regularPriceInr: null,
          discountPercent: 100,
          isFree: true,
          dealUrl: url,
          source: "epic",
          checkedAt: nowIso,
          expiresAt: currentOffer?.endDate,
        });
      }
    }

    return {
      freebies,
      matchedDeals,
      status: {
        source: "epic_freebies",
        label: "Epic Games Freebies",
        ok: true,
        count: freebies.length,
        message:
          freebies.length > 0
            ? `Found ${freebies.filter((f) => f.status === "active").length} active & ${freebies.filter((f) => f.status === "upcoming").length} upcoming free games.`
            : "Connected to Epic, no free promotions returned right now.",
        checkedAt: nowIso,
      },
    };
  } catch (err) {
    return {
      freebies: [],
      matchedDeals,
      status: {
        source: "epic_freebies",
        label: "Epic Games Freebies",
        ok: false,
        count: 0,
        message: err instanceof Error ? err.message : "Epic API unreachable",
        checkedAt: nowIso,
      },
    };
  }
}

interface SteamAppDetailsMap {
  [appId: string]: {
    success: boolean;
    data?: {
      price_overview?: {
        currency: string;
        initial: number;
        final: number;
        discount_percent: number;
      };
    };
  };
}

export async function scanSteamPrices(
  games: GameRecord[]
): Promise<{ dealsByGameId: Map<string, LiveDeal>; status: ScanSourceStatus }> {
  const nowIso = new Date().toISOString();
  const dealsByGameId = new Map<string, LiveDeal>();
  const appIdToGame = new Map<string, GameRecord>();

  for (const g of games) {
    if (g.steamAppId) {
      appIdToGame.set(String(g.steamAppId), g);
    }
  }

  const allIds = Array.from(appIdToGame.keys());
  const chunkSize = 18;
  let fetchedCount = 0;
  let errorCount = 0;

  for (let i = 0; i < allIds.length; i += chunkSize) {
    const chunk = allIds.slice(i, i + chunkSize);
    const url = `https://store.steampowered.com/api/appdetails?appids=${chunk.join(",")}&cc=in&filters=price_overview`;
    try {
      const json = await fetchJsonWithTimeout<SteamAppDetailsMap>(url, 10000);
      for (const appId of chunk) {
        const entry = json[appId];
        const po = entry?.data?.price_overview;
        const game = appIdToGame.get(appId);
        if (!entry?.success || !po || !game) continue;

        const priceInr = Math.round(po.final / 100);
        const regularInr = Math.round(po.initial / 100);
        dealsByGameId.set(game.id, {
          store: "steam",
          priceInr,
          regularPriceInr: regularInr,
          discountPercent: po.discount_percent,
          isFree: priceInr === 0,
          dealUrl: `https://store.steampowered.com/app/${appId}/`,
          source: "steam",
          checkedAt: nowIso,
        });
        fetchedCount++;
      }
    } catch {
      errorCount++;
    }
  }

  return {
    dealsByGameId,
    status: {
      source: "steam_prices",
      label: "Steam Store (India INR)",
      ok: fetchedCount > 0,
      count: fetchedCount,
      message:
        fetchedCount > 0
          ? `Fetched live INR prices for ${fetchedCount} of ${allIds.length} Steam titles${errorCount > 0 ? ` (${errorCount} batch failed)` : ""}.`
          : "Steam price endpoint unreachable or rate-limited (keeping curated sale estimates).",
      checkedAt: nowIso,
    },
  };
}

interface CheapSharkDealRaw {
  dealID: string;
  title: string;
  storeID: string;
  salePrice: string;
  normalPrice: string;
  savings: string;
  steamAppID: string | null;
  thumb?: string;
  metacriticScore?: string;
}

export async function scanCheapSharkDeals(
  games: GameRecord[]
): Promise<{
  hotDeals: HotDealItem[];
  matchedDeals: Map<string, LiveDeal[]>;
  status: ScanSourceStatus;
}> {
  const nowIso = new Date().toISOString();
  const hotDeals: HotDealItem[] = [];
  const matchedDeals = new Map<string, LiveDeal[]>();

  try {
    const raw = await fetchJsonWithTimeout<CheapSharkDealRaw[]>(
      "https://www.cheapshark.com/api/1.0/deals?storeID=1,7,11,13,15,25&onSale=1&lowerPrice=0&pageSize=36&sortBy=DealRating",
      10000
    );

    for (const d of raw) {
      const storeName = CHEAPSHARK_STORES[d.storeID] || "PC Store";
      const storeId = mapCheapSharkStore(storeName);
      const saleUsd = Number.parseFloat(d.salePrice);
      const normalUsd = Number.parseFloat(d.normalPrice);
      const savings = Math.round(Number.parseFloat(d.savings));
      const matched = matchGameByTitle(games, d.title, d.steamAppID || undefined);
      const dealUrl = `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(d.dealID)}`;

      hotDeals.push({
        id: d.dealID,
        title: d.title,
        storeName,
        storeId,
        salePriceUsd: saleUsd,
        normalPriceUsd: normalUsd,
        approxSaleInr: Math.round(saleUsd * USD_TO_INR_APPROX),
        savingsPercent: savings,
        steamAppId: d.steamAppID || undefined,
        thumb: d.thumb,
        dealUrl,
        metacriticScore: d.metacriticScore ? Number(d.metacriticScore) : undefined,
        matchedGameId: matched?.id,
      });

      if (matched) {
        const list = matchedDeals.get(matched.id) || [];
        list.push({
          store: storeId,
          priceInr: null,
          regularPriceInr: null,
          priceUsd: saleUsd,
          regularPriceUsd: normalUsd,
          discountPercent: savings,
          isFree: saleUsd === 0,
          dealUrl,
          source: "cheapshark",
          checkedAt: nowIso,
        });
        matchedDeals.set(matched.id, list);
      }
    }

    return {
      hotDeals,
      matchedDeals,
      status: {
        source: "cheapshark_deals",
        label: "Multi-Store Deals (Steam / GOG / Epic / Fanatical / Humble)",
        ok: true,
        count: hotDeals.length,
        message: `Scanned ${hotDeals.length} top deals across major PC sellers (${matchedDeals.size} matched your catalog).`,
        checkedAt: nowIso,
      },
    };
  } catch (err) {
    return {
      hotDeals: [],
      matchedDeals,
      status: {
        source: "cheapshark_deals",
        label: "Multi-Store Deals (CheapShark)",
        ok: false,
        count: 0,
        message: err instanceof Error ? err.message : "CheapShark API unreachable",
        checkedAt: nowIso,
      },
    };
  }
}

export async function scanEpicDeals(
  games: GameRecord[]
): Promise<{ matchedDeals: Map<string, LiveDeal>; status: ScanSourceStatus }> {
  const nowIso = new Date().toISOString();
  const matchedDeals = new Map<string, LiveDeal>();

  const considerDeal = (game: GameRecord, d: CheapSharkDealRaw) => {
    const saleUsd = Number.parseFloat(d.salePrice);
    const normalUsd = Number.parseFloat(d.normalPrice);
    const savings = Math.round(Number.parseFloat(d.savings));
    if (Number.isNaN(saleUsd)) return;
    const candidate: LiveDeal = {
      store: "epic",
      priceInr: null,
      regularPriceInr: null,
      priceUsd: saleUsd,
      regularPriceUsd: Number.isNaN(normalUsd) ? null : normalUsd,
      discountPercent: Number.isNaN(savings) ? 0 : savings,
      isFree: saleUsd === 0,
      dealUrl: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(d.dealID)}`,
      source: "epic_deals",
      checkedAt: nowIso,
    };
    const existing = matchedDeals.get(game.id);
    if (!existing || getDealInrEstimate(candidate) < getDealInrEstimate(existing)) {
      matchedDeals.set(game.id, candidate);
    }
  };

  try {
    // 1. Broad sweep of live Epic Games Store deals (storeID=25 on CheapShark)
    const broadUrls = [
      "https://www.cheapshark.com/api/1.0/deals?storeID=25&onSale=1&pageSize=60&pageNumber=0&sortBy=DealRating",
      "https://www.cheapshark.com/api/1.0/deals?storeID=25&onSale=1&pageSize=60&pageNumber=1&sortBy=DealRating",
      "https://www.cheapshark.com/api/1.0/deals?storeID=25&onSale=1&pageSize=60&pageNumber=0&sortBy=Savings",
    ];
    let scannedCount = 0;
    const batchResults = await Promise.allSettled(
      broadUrls.map((u) => fetchJsonWithTimeout<CheapSharkDealRaw[]>(u, 10000))
    );
    for (const r of batchResults) {
      if (r.status !== "fulfilled" || !Array.isArray(r.value)) continue;
      scannedCount += r.value.length;
      for (const d of r.value) {
        const gn = normalizeTitle(d.title);
        if (gn.length < 4) continue;
        const matched = games.find((g) => normalizeTitle(g.title) === gn);
        if (matched) considerDeal(matched, d);
      }
    }

    // 2. Targeted lookup on Epic for unmatched wishlist & top catalog games
    const priorityUnmatched = games
      .filter((g) => !matchedDeals.has(g.id))
      .sort((a, b) => {
        if (a.status === "wishlist" && b.status !== "wishlist") return -1;
        if (b.status === "wishlist" && a.status !== "wishlist") return 1;
        if (a.previouslyFreeOnEpic && !b.previouslyFreeOnEpic) return -1;
        if (b.previouslyFreeOnEpic && !a.previouslyFreeOnEpic) return 1;
        return b.releaseYear - a.releaseYear;
      })
      .slice(0, 24);

    const chunkSize = 4;
    for (let i = 0; i < priorityUnmatched.length; i += chunkSize) {
      const chunk = priorityUnmatched.slice(i, i + chunkSize);
      await Promise.allSettled(
        chunk.map(async (game) => {
          const term = cleanSearchTitle(game.title);
          if (term.length < 3) return;
          const url = `https://www.cheapshark.com/api/1.0/deals?storeID=25&title=${encodeURIComponent(term)}&pageSize=4`;
          const hits = await fetchJsonWithTimeout<CheapSharkDealRaw[]>(url, 8000);
          if (!Array.isArray(hits)) return;
          const targetNorm = normalizeTitle(game.title);
          for (const d of hits) {
            if (normalizeTitle(d.title) === targetNorm) {
              considerDeal(game, d);
            }
          }
        })
      );
    }

    return {
      matchedDeals,
      status: {
        source: "epic_deals",
        label: "Epic Games Store Deals (via CheapShark USD)",
        ok: scannedCount > 0 || matchedDeals.size > 0,
        count: matchedDeals.size,
        message:
          matchedDeals.size > 0
            ? `Found ${matchedDeals.size} catalog matches on Epic (scanned ${scannedCount} live deals + ${priorityUnmatched.length} targeted checks; USD approx — INR may be even lower + Rewards!).`
            : `Scanned ${scannedCount} live Epic deals; no direct catalog matches returned.`,
        checkedAt: nowIso,
      },
    };
  } catch (err) {
    return {
      matchedDeals,
      status: {
        source: "epic_deals",
        label: "Epic Games Store Deals",
        ok: false,
        count: 0,
        message: err instanceof Error ? err.message : "Epic deal feed unreachable",
        checkedAt: nowIso,
      },
    };
  }
}

export async function runFullDealScan(existingGames: GameRecord[]) {
  const [epicFreeRes, epicDealsRes, steamRes, csRes] = await Promise.all([
    scanEpicFreebies(existingGames),
    scanEpicDeals(existingGames),
    scanSteamPrices(existingGames),
    scanCheapSharkDeals(existingGames),
  ]);

  const updatedGames = existingGames.map((game) => {
    // Keep best live deal per store so Steam vs Epic vs GOG side-by-side works cleanly
    const byStore = new Map<string, LiveDeal>();
    const upsert = (deal: LiveDeal) => {
      const existing = byStore.get(deal.store);
      if (!existing) {
        byStore.set(deal.store, deal);
        return;
      }
      // Prefer FREE deals, then exact INR prices (Steam/Epic freebie), then cheaper USD estimate
      if (deal.isFree && !existing.isFree) {
        byStore.set(deal.store, deal);
      } else if (existing.isFree && !deal.isFree) {
        return;
      } else if (deal.priceInr !== null && existing.priceInr === null) {
        byStore.set(deal.store, deal);
      } else if (getDealInrEstimate(deal) < getDealInrEstimate(existing)) {
        byStore.set(deal.store, deal);
      }
    };

    // Preserve user-logged exact Epic India INR prices across automated scans
    const manualEpic = game.liveDeals.find(
      (d) => d.store === "epic" && d.source === "curated" && d.priceInr !== null
    );
    if (manualEpic) upsert(manualEpic);

    const epicFreeMatch = epicFreeRes.matchedDeals.get(game.id);
    if (epicFreeMatch) upsert(epicFreeMatch);

    const epicDealMatch = epicDealsRes.matchedDeals.get(game.id);
    if (epicDealMatch) upsert(epicDealMatch);

    const steamMatch = steamRes.dealsByGameId.get(game.id);
    if (steamMatch) upsert(steamMatch);

    const csMatches = csRes.matchedDeals.get(game.id);
    if (csMatches) {
      for (const cs of csMatches) upsert(cs);
    }

    const merged = Array.from(byStore.values());
    return {
      ...game,
      liveDeals: merged.length > 0 ? merged : game.liveDeals,
    };
  });

  return {
    games: updatedGames,
    freebies: epicFreeRes.freebies,
    hotDeals: csRes.hotDeals,
    sources: [epicFreeRes.status, epicDealsRes.status, steamRes.status, csRes.status],
    lastScanAt: new Date().toISOString(),
  };
}
