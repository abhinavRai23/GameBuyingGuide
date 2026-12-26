"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Cpu,
  Database,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  HardDrive,
  Heart,
  LayoutGrid,
  Library,
  List,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Tag,
} from "lucide-react";
import { estimatePlayability, formatInr, formatResolution } from "@/lib/hardware";
import {
  applyPersonalOverlayToGames,
  applyPersonalOverlayToProfiles,
  clearPersonalOverlay,
  createEmptyOverlay,
  loadPersonalOverlay,
  PersonalGameOverride,
  PersonalOverlay,
  savePersonalOverlay,
} from "@/lib/local-state";
import { computeGameScores } from "@/lib/scoring";
import {
  DEFAULT_EPIC_PREFERENCE_GAP_INR,
  getDealInrEstimate,
  getPreferredStore,
  getStoreSearchUrl,
  hasEpicPresence,
  pickBestDeal,
  STORE_META,
} from "@/lib/stores";
import {
  DatabaseState,
  GameCategory,
  GameRecord,
  PlayabilityTier,
  StoreId,
  SystemProfile,
} from "@/lib/types";
import { AddGameModal } from "./AddGameModal";
import { DataBackupModal } from "./DataBackupModal";
import { DealsRadarView } from "./DealsRadarView";
import { GameCover } from "./GameCover";
import { GameDetailModal } from "./GameDetailModal";
import { RigProfilerView } from "./RigProfilerView";

type TabId = "discover" | "deals" | "library" | "rig";
type LibraryFilter = "wishlist" | "owned";
type OwnedProgressFilter = "ALL" | "backlog" | "playing" | "completed";
type SortId =
  | "smart_overall"
  | "best_value"
  | "playable_gfx"
  | "gfx_desc"
  | "story_desc"
  | "fps_desc"
  | "price_asc"
  | "discount_desc"
  | "size_asc"
  | "rating_desc"
  | "year_desc"
  | "title_asc";

type EraFilter = "ALL" | "modern" | "ps4" | "classic" | "retro";

const CATEGORIES: Array<"ALL" | GameCategory> = [
  "ALL",
  "Stealth & Tactical Assassination",
  "Sniper & Tactical Squad Shooters",
  "Story-Driven FPS & TPS",
  "Open-World Action & Exploration",
  "Action-Adventure & RPG Classics",
];

const TIER_BADGE: Record<PlayabilityTier, string> = {
  smooth: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  playable: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  tunable: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  lag: "border-rose-500/40 bg-rose-500/15 text-rose-300",
};

const FILTER_STORAGE_KEY = "gamebuyguide:filters:v1";

interface PortalClientProps {
  initialState: DatabaseState;
}

export function PortalClient({ initialState }: PortalClientProps) {
  const [baseGames, setBaseGames] = useState<GameRecord[]>(initialState.games);
  const [baseProfiles] = useState<SystemProfile[]>(initialState.profiles);
  const [baseActiveProfileId] = useState<string>(initialState.activeProfileId);
  const [overlay, setOverlay] = useState<PersonalOverlay>(createEmptyOverlay);
  const [scan, setScan] = useState(initialState.scan);
  const overlayLoadedRef = useRef(false);

  // Load this visitor's private browser overrides after mount (hydration-safe)
  useEffect(() => {
    setOverlay(loadPersonalOverlay());
    overlayLoadedRef.current = true;
  }, []);

  // Persist personal overlay strictly in this browser's localStorage
  useEffect(() => {
    if (!overlayLoadedRef.current) return;
    savePersonalOverlay(overlay);
  }, [overlay]);

  // Effective catalog = shared base catalog + live deals + this browser's personal overlay
  const games = useMemo(
    () => applyPersonalOverlayToGames(baseGames, overlay),
    [baseGames, overlay]
  );

  const { profiles, activeProfileId } = useMemo(
    () => applyPersonalOverlayToProfiles(baseProfiles, baseActiveProfileId, overlay),
    [baseProfiles, baseActiveProfileId, overlay]
  );

  const [tab, setTab] = useState<TabId>("discover");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | GameCategory>("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | PlayabilityTier>("ALL");
  const [storeFilter, setStoreFilter] = useState<"ALL" | StoreId>("ALL");
  const [maxSizeGb, setMaxSizeGb] = useState<number>(999);
  const [maxPriceInr, setMaxPriceInr] = useState<number>(999999);
  const [minGraphics, setMinGraphics] = useState<number>(0);
  const [minStory, setMinStory] = useState<number>(0);
  const [minFps, setMinFps] = useState<number>(0);
  const [minDiscount, setMinDiscount] = useState<number>(0);
  const [eraFilter, setEraFilter] = useState<EraFilter>("ALL");
  const [hideOwned, setHideOwned] = useState(false);
  const [hideUnplayable, setHideUnplayable] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [onlyEpicFreeHistory, setOnlyEpicFreeHistory] = useState(false);
  const [onlyEpicAvailable, setOnlyEpicAvailable] = useState(false);
  const [epicGapInr, setEpicGapInr] = useState<number>(DEFAULT_EPIC_PREFERENCE_GAP_INR);
  const [onlyLiveDeals, setOnlyLiveDeals] = useState(false);
  const [sortBy, setSortBy] = useState<SortId>("smart_overall");

  const [libraryFilter, setLibraryFilter] = useState<LibraryFilter>("wishlist");
  const [ownedProgressFilter, setOwnedProgressFilter] = useState<OwnedProgressFilter>("ALL");
  const [ownedStoreFilter, setOwnedStoreFilter] = useState<"ALL" | StoreId>("ALL");

  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [dataOpen, setDataOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const filtersLoadedRef = useRef(false);

  // Restore saved filters, sort, tab, and view on client mount (hydration-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FILTER_STORAGE_KEY);
      if (raw) {
        const s = JSON.parse(raw) as Partial<{
          tab: TabId;
          viewMode: "grid" | "table";
          searchQuery: string;
          categoryFilter: "ALL" | GameCategory;
          tierFilter: "ALL" | PlayabilityTier;
          storeFilter: "ALL" | StoreId;
          maxSizeGb: number;
          maxPriceInr: number;
          minGraphics: number;
          minStory: number;
          minFps: number;
          minDiscount: number;
          eraFilter: EraFilter;
          hideOwned: boolean;
          hideUnplayable: boolean;
          onlyWishlist: boolean;
          showAdvancedFilters: boolean;
          onlyEpicFreeHistory: boolean;
          onlyEpicAvailable: boolean;
          epicGapInr: number;
          onlyLiveDeals: boolean;
          sortBy: SortId;
          libraryFilter: LibraryFilter;
          ownedProgressFilter: OwnedProgressFilter;
          ownedStoreFilter: "ALL" | StoreId;
        }>;
        if (s.tab === "discover" || s.tab === "deals" || s.tab === "library" || s.tab === "rig") {
          setTab(s.tab);
        }
        if (s.viewMode === "grid" || s.viewMode === "table") setViewMode(s.viewMode);
        if (typeof s.searchQuery === "string") setSearchQuery(s.searchQuery);
        if (s.categoryFilter) setCategoryFilter(s.categoryFilter);
        if (s.tierFilter) setTierFilter(s.tierFilter);
        if (s.storeFilter) setStoreFilter(s.storeFilter);
        if (typeof s.maxSizeGb === "number") setMaxSizeGb(s.maxSizeGb);
        if (typeof s.maxPriceInr === "number") setMaxPriceInr(s.maxPriceInr);
        if (typeof s.minGraphics === "number") setMinGraphics(s.minGraphics);
        if (typeof s.minStory === "number") setMinStory(s.minStory);
        if (typeof s.minFps === "number") setMinFps(s.minFps);
        if (typeof s.minDiscount === "number") setMinDiscount(s.minDiscount);
        if (s.eraFilter) setEraFilter(s.eraFilter);
        if (typeof s.hideOwned === "boolean") setHideOwned(s.hideOwned);
        if (typeof s.hideUnplayable === "boolean") setHideUnplayable(s.hideUnplayable);
        if (typeof s.onlyWishlist === "boolean") setOnlyWishlist(s.onlyWishlist);
        if (typeof s.showAdvancedFilters === "boolean") setShowAdvancedFilters(s.showAdvancedFilters);
        if (typeof s.onlyEpicFreeHistory === "boolean") setOnlyEpicFreeHistory(s.onlyEpicFreeHistory);
        if (typeof s.onlyEpicAvailable === "boolean") setOnlyEpicAvailable(s.onlyEpicAvailable);
        if (typeof s.epicGapInr === "number") setEpicGapInr(s.epicGapInr);
        if (typeof s.onlyLiveDeals === "boolean") setOnlyLiveDeals(s.onlyLiveDeals);
        if (s.sortBy) setSortBy(s.sortBy);
        if (s.libraryFilter === "wishlist" || s.libraryFilter === "owned") {
          setLibraryFilter(s.libraryFilter);
        }
        if (s.ownedProgressFilter) setOwnedProgressFilter(s.ownedProgressFilter);
        if (s.ownedStoreFilter) setOwnedStoreFilter(s.ownedStoreFilter);
      }
    } catch {
      // Ignore corrupt localStorage entries
    } finally {
      filtersLoadedRef.current = true;
    }
  }, []);

  // Persist filter, sort, tab, and view changes across refreshes
  useEffect(() => {
    if (!filtersLoadedRef.current) return;
    try {
      window.localStorage.setItem(
        FILTER_STORAGE_KEY,
        JSON.stringify({
          tab,
          viewMode,
          searchQuery,
          categoryFilter,
          tierFilter,
          storeFilter,
          maxSizeGb,
          maxPriceInr,
          minGraphics,
          minStory,
          minFps,
          minDiscount,
          eraFilter,
          hideOwned,
          hideUnplayable,
          onlyWishlist,
          showAdvancedFilters,
          onlyEpicFreeHistory,
          onlyEpicAvailable,
          epicGapInr,
          onlyLiveDeals,
          sortBy,
          libraryFilter,
          ownedProgressFilter,
          ownedStoreFilter,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    tab,
    viewMode,
    searchQuery,
    categoryFilter,
    tierFilter,
    storeFilter,
    maxSizeGb,
    maxPriceInr,
    minGraphics,
    minStory,
    minFps,
    minDiscount,
    eraFilter,
    hideOwned,
    hideUnplayable,
    onlyWishlist,
    showAdvancedFilters,
    onlyEpicFreeHistory,
    onlyEpicAvailable,
    epicGapInr,
    onlyLiveDeals,
    sortBy,
    libraryFilter,
    ownedProgressFilter,
    ownedStoreFilter,
  ]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const activeProfile = useMemo(
    () => profiles.find((p) => p.id === activeProfileId) || profiles[0],
    [profiles, activeProfileId]
  );

  const gamesWithEstimates = useMemo(
    () =>
      games.map((game) => {
        const estimate = estimatePlayability(game, activeProfile);
        const scores = computeGameScores(game, estimate, epicGapInr);
        return { game, estimate, scores };
      }),
    [games, activeProfile, epicGapInr]
  );

  const stats = useMemo(() => {
    const playableCount = gamesWithEstimates.filter(
      (x) => x.estimate.tier === "smooth" || x.estimate.tier === "playable"
    ).length;
    const wishlistCount = games.filter((g) => g.status === "wishlist").length;
    const ownedCount = games.filter(
      (g) => g.status === "owned" || g.status === "playing" || g.status === "completed"
    ).length;
    const ownedSizeGb = games
      .filter(
        (g) => g.status === "owned" || g.status === "playing" || g.status === "completed"
      )
      .reduce((sum, g) => sum + g.sizeGb, 0);
    const liveDealsCount = games.filter((g) => g.liveDeals.length > 0).length;
    const activeFreebiesCount = scan.freebies.filter((f) => f.status === "active").length;
    return {
      total: games.length,
      playableCount,
      wishlistCount,
      ownedCount,
      ownedSizeGb,
      liveDealsCount,
      activeFreebiesCount,
    };
  }, [games, gamesWithEstimates, scan.freebies]);

  const activeAdvancedCount =
    (maxSizeGb < 999 ? 1 : 0) +
    (maxPriceInr < 999999 ? 1 : 0) +
    (minGraphics > 0 ? 1 : 0) +
    (minStory > 0 ? 1 : 0) +
    (minFps > 0 ? 1 : 0) +
    (minDiscount > 0 ? 1 : 0) +
    (eraFilter !== "ALL" ? 1 : 0) +
    (storeFilter !== "ALL" ? 1 : 0) +
    (onlyEpicFreeHistory ? 1 : 0) +
    (onlyEpicAvailable ? 1 : 0) +
    (onlyLiveDeals ? 1 : 0);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = gamesWithEstimates.filter(({ game, estimate, scores }) => {
      const isOwned =
        game.status === "owned" ||
        game.status === "playing" ||
        game.status === "completed";
      if (hideOwned && isOwned) return false;
      if (onlyWishlist && game.status !== "wishlist") return false;
      if (hideUnplayable && estimate.tier === "lag") return false;
      if (categoryFilter !== "ALL" && game.category !== categoryFilter) return false;
      if (tierFilter !== "ALL" && estimate.tier !== tierFilter) return false;
      if (storeFilter !== "ALL" && getPreferredStore(game, epicGapInr) !== storeFilter) return false;
      if (game.sizeGb > maxSizeGb) return false;
      if (scores.effectivePriceInr > maxPriceInr) return false;
      if (scores.graphicsScore < minGraphics) return false;
      if (scores.storyScore < minStory) return false;
      if (estimate.fpsMin < minFps) return false;
      if (scores.discountPercent < minDiscount) return false;
      if (eraFilter === "modern" && game.releaseYear < 2018) return false;
      if (eraFilter === "ps4" && (game.releaseYear < 2013 || game.releaseYear > 2017)) return false;
      if (eraFilter === "classic" && (game.releaseYear < 2008 || game.releaseYear > 2012)) return false;
      if (eraFilter === "retro" && game.releaseYear >= 2008) return false;
      if (onlyEpicFreeHistory && !game.previouslyFreeOnEpic) return false;
      if (onlyEpicAvailable && !hasEpicPresence(game)) return false;
      if (onlyLiveDeals && game.liveDeals.length === 0) return false;
      if (q) {
        const hay = `${game.title} ${game.category} ${game.summary} ${game.whyILikeIt} ${game.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      switch (sortBy) {
        case "smart_overall":
          return b.scores.overallScore - a.scores.overallScore || b.scores.graphicsScore - a.scores.graphicsScore;
        case "best_value":
          return b.scores.valueScore - a.scores.valueScore || b.scores.overallScore - a.scores.overallScore;
        case "playable_gfx":
          return (
            b.scores.playabilityScore * 0.45 +
            b.scores.graphicsScore * 10 * 0.55 -
            (a.scores.playabilityScore * 0.45 + a.scores.graphicsScore * 10 * 0.55)
          );
        case "gfx_desc":
          return b.scores.graphicsScore - a.scores.graphicsScore || b.scores.overallScore - a.scores.overallScore;
        case "story_desc":
          return b.scores.storyScore - a.scores.storyScore || b.scores.overallScore - a.scores.overallScore;
        case "fps_desc":
          return (
            b.estimate.fpsMin +
            b.estimate.fpsMax -
            (a.estimate.fpsMin + a.estimate.fpsMax)
          );
        case "price_asc":
          return a.scores.effectivePriceInr - b.scores.effectivePriceInr;
        case "discount_desc":
          return b.scores.discountPercent - a.scores.discountPercent || b.scores.overallScore - a.scores.overallScore;
        case "size_asc":
          return a.game.sizeGb - b.game.sizeGb;
        case "rating_desc":
          return b.game.rating - a.game.rating || b.scores.overallScore - a.scores.overallScore;
        case "year_desc":
          return b.game.releaseYear - a.game.releaseYear;
        case "title_asc":
          return a.game.title.localeCompare(b.game.title);
      }
    });
  }, [
    gamesWithEstimates,
    searchQuery,
    hideOwned,
    onlyWishlist,
    hideUnplayable,
    categoryFilter,
    tierFilter,
    storeFilter,
    maxSizeGb,
    maxPriceInr,
    minGraphics,
    minStory,
    minFps,
    minDiscount,
    eraFilter,
    onlyEpicFreeHistory,
    onlyEpicAvailable,
    epicGapInr,
    onlyLiveDeals,
    sortBy,
  ]);

  const ownedProgressCounts = useMemo(() => {
    let backlog = 0;
    let playing = 0;
    let completed = 0;
    for (const g of games) {
      if (g.status === "owned") backlog++;
      else if (g.status === "playing") playing++;
      else if (g.status === "completed") completed++;
    }
    return { all: backlog + playing + completed, backlog, playing, completed };
  }, [games]);

  const libraryItems = useMemo(() => {
    return gamesWithEstimates.filter(({ game }) => {
      if (libraryFilter === "wishlist") {
        return game.status === "wishlist";
      }
      const isOwned =
        game.status === "owned" ||
        game.status === "playing" ||
        game.status === "completed";
      if (!isOwned) return false;
      if (ownedProgressFilter === "backlog" && game.status !== "owned") return false;
      if (ownedProgressFilter === "playing" && game.status !== "playing") return false;
      if (ownedProgressFilter === "completed" && game.status !== "completed") return false;
      if (
        ownedStoreFilter !== "ALL" &&
        (game.ownedStore || game.bestStore) !== ownedStoreFilter
      ) {
        return false;
      }
      return true;
    });
  }, [gamesWithEstimates, libraryFilter, ownedProgressFilter, ownedStoreFilter]);

  const selectedEntry = useMemo(
    () => gamesWithEstimates.find((x) => x.game.id === selectedGameId) || null,
    [gamesWithEstimates, selectedGameId]
  );

  // Personal State Handlers — stored strictly in this browser's localStorage
  // so visitors never overwrite the shared catalog or anyone else's data.
  const handlePatchGame = async (
    id: string,
    patch: Partial<GameRecord> & { manualEpicPriceInr?: number | null }
  ) => {
    const existingGame = games.find((g) => g.id === id);
    if (!existingGame) return;

    setOverlay((prev) => {
      const nextOverrides = { ...prev.gameOverrides };
      const currentOv: PersonalGameOverride = { ...(nextOverrides[id] || {}) };

      if (patch.status !== undefined) currentOv.status = patch.status;
      if (patch.ownedStore !== undefined) currentOv.ownedStore = patch.ownedStore;
      if (patch.whyILikeIt !== undefined) currentOv.whyILikeIt = patch.whyILikeIt;
      if (patch.summary !== undefined) currentOv.summary = patch.summary;
      if (patch.rating !== undefined) {
        currentOv.rating = Math.max(0, Math.min(5, Number(patch.rating)));
      }
      if (patch.graphicsScore !== undefined) {
        currentOv.graphicsScore = Math.max(1, Math.min(10, Number(patch.graphicsScore)));
      }
      if (patch.storyScore !== undefined) {
        currentOv.storyScore = Math.max(1, Math.min(10, Number(patch.storyScore)));
      }
      if (patch.targetBuyPriceInr !== undefined) {
        currentOv.targetBuyPriceInr =
          patch.targetBuyPriceInr === null ? null : Number(patch.targetBuyPriceInr);
      }
      if (patch.optimizationTip !== undefined) currentOv.optimizationTip = patch.optimizationTip;
      if (patch.launchOption !== undefined) currentOv.launchOption = patch.launchOption;
      if (patch.tags !== undefined) currentOv.tags = patch.tags;
      if (patch.previouslyFreeOnEpic !== undefined) {
        currentOv.previouslyFreeOnEpic = patch.previouslyFreeOnEpic;
      }

      if (patch.manualEpicPriceInr !== undefined) {
        if (
          patch.manualEpicPriceInr !== null &&
          Number.isFinite(Number(patch.manualEpicPriceInr))
        ) {
          const priceInr = Math.max(0, Math.round(Number(patch.manualEpicPriceInr)));
          currentOv.manualEpicDeal = {
            store: "epic",
            priceInr,
            regularPriceInr: null,
            discountPercent: 0,
            isFree: priceInr === 0,
            dealUrl: getStoreSearchUrl("epic", existingGame.title, existingGame.steamAppId),
            source: "curated",
            checkedAt: new Date().toISOString(),
          };
        } else {
          currentOv.manualEpicDeal = null;
        }
      }

      nextOverrides[id] = currentOv;
      return { ...prev, gameOverrides: nextOverrides };
    });

    if (patch.manualEpicPriceInr !== undefined) {
      showToast(
        patch.manualEpicPriceInr === null
          ? "Cleared saved Epic INR price (saved locally)."
          : `Saved Epic India price: ₹${Math.round(patch.manualEpicPriceInr)} (saved locally).`
      );
    }
  };

  const handleCreateGame = async (payload: Partial<GameRecord>): Promise<string | null> => {
    if (!payload.title || !payload.category) {
      return "Title and category are required.";
    }
    const normTitle = (s: string) =>
      s
        .toLowerCase()
        .replace(/™|®|:|-|–|—|'|’/g, " ")
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const incomingTitle = normTitle(payload.title);
    const incomingAppId = payload.steamAppId ? Number(payload.steamAppId) : undefined;
    const duplicate = games.find(
      (g) =>
        (incomingAppId && g.steamAppId === incomingAppId) ||
        normTitle(g.title) === incomingTitle
    );
    if (duplicate) {
      return `"${duplicate.title}" is already in your catalog.`;
    }

    const slug = payload.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const newGame: GameRecord = {
      id: `${slug}-${Date.now().toString(36).slice(-4)}`,
      title: payload.title.trim(),
      category: payload.category,
      releaseYear: Number(payload.releaseYear) || 2020,
      steamAppId: incomingAppId,
      customCoverUrl: payload.customCoverUrl?.trim() || undefined,
      sizeGb: Number(payload.sizeGb) || 15,
      mx110FpsMin: Number(payload.mx110FpsMin) || 30,
      mx110FpsMax: Number(payload.mx110FpsMax) || 45,
      mx110Res: payload.mx110Res || "1366×768",
      mx110Preset: payload.mx110Preset || "Low–Med",
      optimizationTip: payload.optimizationTip?.trim() || undefined,
      launchOption: payload.launchOption?.trim() || undefined,
      minRamGb: Number(payload.minRamGb) || 8,
      minVramGb: Number(payload.minVramGb) || 2,
      targetGpuScore: Number(payload.targetGpuScore) || 100,
      bestStore: payload.bestStore || "steam",
      expectedSaleInrMin: Number(payload.expectedSaleInrMin) || 199,
      expectedSaleInrMax: Number(payload.expectedSaleInrMax) || 399,
      previouslyFreeOnEpic: Boolean(payload.previouslyFreeOnEpic),
      summary: payload.summary?.trim() || "Added to your personal GameBuyGuide directory.",
      whyILikeIt: payload.whyILikeIt?.trim() || "",
      tags: Array.isArray(payload.tags) ? payload.tags.filter(Boolean) : [],
      rating: Number(payload.rating) || 0,
      status: payload.status || "wishlist",
      ownedStore: payload.ownedStore,
      targetBuyPriceInr: payload.targetBuyPriceInr ? Number(payload.targetBuyPriceInr) : undefined,
      liveDeals: [],
      isCustom: true,
    };

    setOverlay((prev) => ({
      ...prev,
      customGames: [newGame, ...prev.customGames],
    }));
    showToast(`Added "${newGame.title}" privately to this browser!`);
    return null;
  };

  const handleDeleteGame = async (id: string) => {
    setOverlay((prev) => {
      const isCustom = prev.customGames.some((g) => g.id === id);
      if (isCustom) {
        const nextOverrides = { ...prev.gameOverrides };
        delete nextOverrides[id];
        return {
          ...prev,
          customGames: prev.customGames.filter((g) => g.id !== id),
          gameOverrides: nextOverrides,
        };
      }
      if (prev.removedGameIds.includes(id)) return prev;
      return {
        ...prev,
        removedGameIds: [...prev.removedGameIds, id],
      };
    });
    showToast("Removed from your browser view.");
  };

  const handleSelectProfile = async (id: string) => {
    setOverlay((prev) => ({ ...prev, activeProfileId: id }));
    const found = profiles.find((p) => p.id === id);
    if (found) showToast(`Switched rig to ${found.name} (saved locally)`);
  };

  const handleUpsertProfile = async (profile: SystemProfile) => {
    setOverlay((prev) => {
      const existing = prev.customProfiles || [];
      const idx = existing.findIndex((p) => p.id === profile.id);
      const nextCustom =
        idx >= 0
          ? existing.map((p, i) => (i === idx ? profile : p))
          : [...existing, profile];
      return {
        ...prev,
        activeProfileId: profile.id,
        customProfiles: nextCustom,
      };
    });
    showToast(`Active PC saved locally: ${profile.name}`);
  };

  const handleImportOverlay = (imported: PersonalOverlay) => {
    setOverlay(imported);
    showToast("Personal backup imported into this browser!");
  };

  const handleResetOverlay = () => {
    clearPersonalOverlay();
    setOverlay(createEmptyOverlay());
    showToast("Cleared local overrides — showing shared catalog.");
  };

  const handleRunScan = async () => {
    setScanning(true);
    try {
      const res = await fetch("/api/deals/scan", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setScan(data.scan);
        setBaseGames(data.games);
        const okCount = data.scan.sources.filter((s: { ok: boolean }) => s.ok).length;
        showToast(
          `Scan complete! ${okCount}/${data.scan.sources.length} store feeds responded.`
        );
      } else {
        showToast("Deal scan failed — check connection.");
      }
    } catch {
      showToast("Could not reach deal scanner backend.");
    } finally {
      setScanning(false);
    }
  };

  const handleSetScanFrequency = async (freq: 1 | 2) => {
    setScan((prev) => ({ ...prev, scanFrequencyPerDay: freq }));
    showToast(
      freq === 2
        ? "Schedule preference set to twice daily (note: Vercel Hobby runs once daily)."
        : "Schedule preference set to once daily (9 AM IST)."
    );
  };

  const quickToggleWishlist = async (e: React.MouseEvent, game: GameRecord) => {
    e.stopPropagation();
    const nextStatus = game.status === "wishlist" ? "none" : "wishlist";
    await handlePatchGame(game.id, { status: nextStatus });
    showToast(
      nextStatus === "wishlist"
        ? `Added "${game.title}" to Wishlist`
        : `Removed "${game.title}" from Wishlist`
    );
  };

  const quickToggleOwned = async (e: React.MouseEvent, game: GameRecord) => {
    e.stopPropagation();
    const isOwned =
      game.status === "owned" || game.status === "playing" || game.status === "completed";
    await handlePatchGame(game.id, {
      status: isOwned ? "none" : "owned",
      ownedStore: isOwned ? undefined : game.ownedStore || game.bestStore,
    });
    showToast(
      isOwned
        ? `Marked "${game.title}" as not owned`
        : `Marked "${game.title}" as Owned (${STORE_META[game.bestStore].shortName})`
    );
  };

  return (
    <div className="min-h-screen pb-16">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d14]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <div className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-white">
                GameBuy<span className="text-emerald-400">Guide</span>
              </div>
              <div className="text-[11px] text-slate-400">
                Spec-matched directory · Deals · Wishlist
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Active Rig Quick Pill */}
            <button
              type="button"
              onClick={() => setTab("rig")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3 py-1.5 text-xs text-slate-200 transition hover:border-emerald-500/50"
            >
              <Cpu className="h-3.5 w-3.5 text-emerald-400" />
              <span className="max-w-[140px] truncate font-medium sm:max-w-[200px]">
                {activeProfile.name}
              </span>
              <span className="hidden rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 md:inline">
                {formatResolution(activeProfile.resolution)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDataOpen(true)}
              title="Export, import, or reset your browser-private data"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:bg-slate-700 hover:text-white"
            >
              <Database className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">My Data</span>
            </button>

            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Game</span>
            </button>

            <button
              type="button"
              onClick={handleRunScan}
              disabled={scanning}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
              <span>{scanning ? "Scanning..." : "Scan Deals"}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
          {(
            [
              { id: "discover", label: "Discover", count: stats.total, Icon: LayoutGrid },
              {
                id: "deals",
                label: "Deals & Freebies Radar",
                count: stats.activeFreebiesCount + stats.liveDealsCount,
                Icon: Flame,
              },
              {
                id: "library",
                label: "My Library & Wishlist",
                count: stats.wishlistCount + stats.ownedCount,
                Icon: Library,
              },
              { id: "rig", label: "My PC Rig", Icon: Cpu },
            ] as const
          ).map(({ id, label, Icon, ...rest }) => {
            const active = tab === id;
            const count = "count" in rest ? rest.count : undefined;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active
                        ? "bg-emerald-500/25 text-emerald-200"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {tab === "discover" && (
          <div className="space-y-5">
            {/* Hero Sale + Optimization Banner */}
            <section className="relative overflow-hidden rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-[#0f1f27] via-[#111a2c] to-[#1a162d] p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="max-w-2xl space-y-2">
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
                      <Sparkles className="h-3 w-3" />
                      Winter Sale 2026 Live Radar
                    </span>
                    <span className="rounded-full bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 ring-1 ring-violet-500/30">
                      Epic Daily Freebies Dec 17–31
                    </span>
                  </div>
                  <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    Games Matched to Your Exact PC
                  </h1>
                  <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                    Showing FPS &amp; graphics estimates for{" "}
                    <strong className="text-white">{activeProfile.name}</strong> (
                    {activeProfile.gpuName} · {activeProfile.ramGb}GB RAM ·{" "}
                    {formatResolution(activeProfile.resolution)}).{" "}
                    {activeProfile.notes && (
                      <span className="text-emerald-300/90">{activeProfile.notes}</span>
                    )}
                  </p>
                </div>

                {/* Summary Stat Pills */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:shrink-0">
                  <div className="rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Catalog
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-white">{stats.total}</div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                      40+ FPS Fit
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-emerald-300">
                      {stats.playableCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLibraryFilter("wishlist");
                      setTab("library");
                    }}
                    className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-left transition hover:bg-rose-500/20"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-rose-300/80">
                      Wishlist
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-rose-200">
                      {stats.wishlistCount}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLibraryFilter("owned");
                      setTab("library");
                    }}
                    className="rounded-xl border border-sky-500/25 bg-sky-500/10 px-3.5 py-2.5 text-left transition hover:bg-sky-500/20"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-sky-300/80">
                      Owned
                    </div>
                    <div className="mt-0.5 text-lg font-bold text-sky-200">
                      {stats.ownedCount}
                    </div>
                  </button>
                </div>
              </div>
            </section>

            {/* Filter Toolbar */}
            <section className="space-y-3 rounded-2xl border border-slate-800/90 bg-slate-900/60 p-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search title, stealth, sniper, story twist, SKSE, DX11..."
                    className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortId)}
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-2 text-xs font-medium text-emerald-200 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="smart_overall">Sort: Best Overall (2026 Score)</option>
                    <option value="best_value">Sort: Best Value (Score + Price)</option>
                    <option value="playable_gfx">Sort: Playable + Graphics</option>
                    <option value="gfx_desc">Sort: Best Graphics (2026)</option>
                    <option value="story_desc">Sort: Best Story</option>
                    <option value="fps_desc">Sort: Highest FPS</option>
                    <option value="price_asc">Sort: Lowest Price</option>
                    <option value="discount_desc">Sort: Biggest Discount</option>
                    <option value="size_asc">Sort: Smallest SSD</option>
                    <option value="rating_desc">Sort: My Rating</option>
                    <option value="year_desc">Sort: Newest</option>
                    <option value="title_asc">Sort: A–Z</option>
                  </select>

                  <select
                    value={tierFilter}
                    onChange={(e) =>
                      setTierFilter(e.target.value as "ALL" | PlayabilityTier)
                    }
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="ALL">All PC Fit</option>
                    <option value="smooth">Smooth (50–60+ FPS)</option>
                    <option value="playable">Playable (40–50 FPS)</option>
                    <option value="tunable">Tunable (30–40 FPS)</option>
                    <option value="lag">Lag Risk (&lt;30 FPS)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowAdvancedFilters((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition ${
                      showAdvancedFilters || activeAdvancedCount > 0
                        ? "border-sky-500/50 bg-sky-500/15 text-sky-200"
                        : "border-slate-700 bg-slate-950 text-slate-200 hover:border-slate-600"
                    }`}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    Filters
                    {activeAdvancedCount > 0 && (
                      <span className="rounded-full bg-sky-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                        {activeAdvancedCount}
                      </span>
                    )}
                  </button>

                  <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-label="Grid view"
                      className={`rounded-md p-1.5 transition ${
                        viewMode === "grid"
                          ? "bg-slate-700 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("table")}
                      aria-label="Table view"
                      className={`rounded-md p-1.5 transition ${
                        viewMode === "table"
                          ? "bg-slate-700 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <List className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Focus Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setHideOwned((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    hideOwned
                      ? "bg-emerald-500 text-slate-950"
                      : "border border-slate-700/90 bg-slate-950/70 text-slate-200 hover:border-emerald-500/50"
                  }`}
                >
                  <Check className="h-3 w-3" /> Hide Owned
                </button>
                <button
                  type="button"
                  onClick={() => setHideUnplayable((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    hideUnplayable
                      ? "bg-amber-400 text-slate-950"
                      : "border border-slate-700/90 bg-slate-950/70 text-slate-200 hover:border-amber-400/50"
                  }`}
                >
                  <Cpu className="h-3 w-3" /> Hide Laggy (&lt;30 FPS)
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyWishlist((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    onlyWishlist
                      ? "bg-rose-500 text-white"
                      : "border border-slate-700/90 bg-slate-950/70 text-slate-200 hover:border-rose-400/50"
                  }`}
                >
                  <Heart className="h-3 w-3" /> Wishlist Only
                </button>

                <span className="mx-1 hidden h-4 w-px bg-slate-800 sm:inline-block" />
                {CATEGORIES.map((c) => {
                  const active = categoryFilter === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategoryFilter(c)}
                      className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                        active
                          ? "bg-emerald-500 text-slate-950"
                          : "border border-slate-700/80 bg-slate-950/60 text-slate-300 hover:border-slate-600 hover:text-white"
                      }`}
                    >
                      {c === "ALL" ? `All (${games.length})` : c}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setOnlyEpicAvailable((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    onlyEpicAvailable
                      ? "bg-violet-500 text-white"
                      : "border border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                  }`}
                >
                  <Sparkles className="h-3 w-3" /> On Epic Store
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyEpicFreeHistory((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    onlyEpicFreeHistory
                      ? "bg-violet-500 text-white"
                      : "border border-violet-500/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                  }`}
                >
                  <Gift className="h-3 w-3" /> Check Epic Free History
                </button>

                <button
                  type="button"
                  onClick={() => setOnlyLiveDeals((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition ${
                    onlyLiveDeals
                      ? "bg-sky-500 text-slate-950"
                      : "border border-sky-500/35 bg-sky-500/10 text-sky-200 hover:bg-sky-500/20"
                  }`}
                >
                  <Tag className="h-3 w-3" /> Live Deals ({stats.liveDealsCount})
                </button>
              </div>

              {/* Collapsible Advanced Filters Panel */}
              {showAdvancedFilters && (
                <div className="grid gap-3 rounded-xl border border-slate-800 bg-slate-950/65 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Min FPS (Action Dip Floor)</span>
                    <select
                      value={minFps}
                      onChange={(e) => setMinFps(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={0}>Any FPS</option>
                      <option value={30}>30+ FPS</option>
                      <option value={35}>35+ FPS</option>
                      <option value={40}>40+ FPS</option>
                      <option value={45}>45+ FPS</option>
                      <option value={50}>50+ FPS</option>
                      <option value={55}>55+ FPS</option>
                      <option value={60}>Locked 60 FPS</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Max Price (INR ₹)</span>
                    <select
                      value={maxPriceInr}
                      onChange={(e) => setMaxPriceInr(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={999999}>Any Price</option>
                      <option value={0}>Free Only</option>
                      <option value={100}>≤ ₹100</option>
                      <option value={200}>≤ ₹200</option>
                      <option value={300}>≤ ₹300</option>
                      <option value={500}>≤ ₹500</option>
                      <option value={1000}>≤ ₹1,000</option>
                      <option value={2000}>≤ ₹2,000</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Min Graphics (2026)</span>
                    <select
                      value={minGraphics}
                      onChange={(e) => setMinGraphics(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                    >
                      <option value={0}>Any Visuals</option>
                      <option value={6}>6.0+ (Decent)</option>
                      <option value={7}>7.0+ (Holds Up)</option>
                      <option value={8}>8.0+ (Looks Great)</option>
                      <option value={8.5}>8.5+ (Stunning)</option>
                      <option value={9}>9.0+ (Showcase)</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Min Story Score</span>
                    <select
                      value={minStory}
                      onChange={(e) => setMinStory(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                    >
                      <option value={0}>Any Story</option>
                      <option value={6}>6.0+</option>
                      <option value={7}>7.0+ (Good)</option>
                      <option value={8}>8.0+ (Great)</option>
                      <option value={9}>9.0+ (Masterpiece)</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Release Era</span>
                    <select
                      value={eraFilter}
                      onChange={(e) => setEraFilter(e.target.value as EraFilter)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="ALL">Any Era</option>
                      <option value="modern">Modern (2018+)</option>
                      <option value="ps4">PS4 Era (2013–2017)</option>
                      <option value="classic">Classic (2008–2012)</option>
                      <option value="retro">Retro (Before 2008)</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Min Discount</span>
                    <select
                      value={minDiscount}
                      onChange={(e) => setMinDiscount(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={0}>Any Discount</option>
                      <option value={50}>50%+ Off</option>
                      <option value={75}>75%+ Off</option>
                      <option value={90}>90%+ Off</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Max SSD Size</span>
                    <select
                      value={maxSizeGb}
                      onChange={(e) => setMaxSizeGb(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value={999}>Any Size</option>
                      <option value={10}>≤ 10 GB</option>
                      <option value={20}>≤ 20 GB</option>
                      <option value={35}>≤ 35 GB</option>
                      <option value={55}>≤ 55 GB</option>
                      <option value={100}>≤ 100 GB</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Best Store</span>
                    <select
                      value={storeFilter}
                      onChange={(e) => setStoreFilter(e.target.value as "ALL" | StoreId)}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="ALL">All Stores</option>
                      <option value="steam">Best: Steam</option>
                      <option value="epic">Best: Epic</option>
                      <option value="gog">Best: GOG</option>
                      <option value="ubisoft">Best: Ubisoft</option>
                    </select>
                  </label>

                  <label className="space-y-1 text-[11px] text-slate-400">
                    <span>Prefer Epic Launcher Tolerance</span>
                    <select
                      value={epicGapInr}
                      onChange={(e) => setEpicGapInr(Number(e.target.value))}
                      className="w-full rounded-lg border border-violet-500/40 bg-slate-900 px-2.5 py-1.5 text-xs text-violet-100 focus:border-violet-400 focus:outline-none"
                    >
                      <option value={0}>₹0 (Strictly cheapest store)</option>
                      <option value={10}>Prefer Epic if ≤ ₹10 more</option>
                      <option value={20}>Prefer Epic if ≤ ₹20 more</option>
                      <option value={50}>Prefer Epic if ≤ ₹50 more</option>
                      <option value={100}>Prefer Epic if ≤ ₹100 more</option>
                    </select>
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        setMaxPriceInr(999999);
                        setMinGraphics(0);
                        setMinStory(0);
                        setMinFps(0);
                        setMinDiscount(0);
                        setEraFilter("ALL");
                        setMaxSizeGb(999);
                        setStoreFilter("ALL");
                        setOnlyEpicFreeHistory(false);
                        setOnlyEpicAvailable(false);
                        setOnlyLiveDeals(false);
                      }}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
                    >
                      Clear Advanced Filters
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Count line */}
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Showing <strong className="text-white">{filteredGames.length}</strong> of{" "}
                {games.length} games · Ranked by{" "}
                <strong className="text-emerald-300">
                  {sortBy === "smart_overall"
                    ? "Best Overall (PC + 2026 Graphics + Story)"
                    : sortBy === "best_value"
                    ? "Best Value (Score + Price)"
                    : sortBy === "playable_gfx"
                    ? "Playable + Graphics"
                    : sortBy === "gfx_desc"
                    ? "Graphics (2026)"
                    : sortBy === "story_desc"
                    ? "Story Score"
                    : sortBy === "fps_desc"
                    ? "Highest FPS"
                    : sortBy === "price_asc"
                    ? "Lowest Price"
                    : sortBy === "discount_desc"
                    ? "Biggest Discount"
                    : sortBy === "size_asc"
                    ? "Smallest SSD"
                    : sortBy === "rating_desc"
                    ? "My Rating"
                    : sortBy === "year_desc"
                    ? "Newest"
                    : "A–Z"}
                </strong>
              </span>
              {(categoryFilter !== "ALL" ||
                tierFilter !== "ALL" ||
                hideOwned ||
                hideUnplayable ||
                onlyWishlist ||
                activeAdvancedCount > 0 ||
                searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter("ALL");
                    setTierFilter("ALL");
                    setStoreFilter("ALL");
                    setMaxSizeGb(999);
                    setMaxPriceInr(999999);
                    setMinGraphics(0);
                    setMinStory(0);
                    setMinFps(0);
                    setMinDiscount(0);
                    setEraFilter("ALL");
                    setHideOwned(false);
                    setHideUnplayable(false);
                    setOnlyWishlist(false);
                    setOnlyEpicFreeHistory(false);
                    setOnlyEpicAvailable(false);
                    setOnlyLiveDeals(false);
                    setSearchQuery("");
                  }}
                  className="text-emerald-400 hover:underline"
                >
                  Reset all
                </button>
              )}
            </div>

            {/* Catalog Display */}
            {filteredGames.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
                No games match your current filters. Try resetting filters or adding a new game!
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredGames.map(({ game, estimate, scores }) => {
                  const live = pickBestDeal(game, epicGapInr);
                  const isOwned =
                    game.status === "owned" ||
                    game.status === "playing" ||
                    game.status === "completed";
                  const isWish = game.status === "wishlist";

                  return (
                    <article
                      key={game.id}
                      onClick={() => setSelectedGameId(game.id)}
                      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900 transition-[transform,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-600/90 hover:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.65)]"
                    >
                      {/* Cover Art (sits behind solid z-10 card body so bottom edge never clips or flickers) */}
                      <div className="relative z-0 shrink-0 aspect-[460/215] overflow-hidden bg-slate-900">
                        <GameCover
                          title={game.title}
                          category={game.category}
                          steamAppId={game.steamAppId}
                          customCoverUrl={game.customCoverUrl}
                          className="group-hover:brightness-110"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900 via-slate-900/45 to-transparent" />

                        {/* Top badges */}
                        <div className="pointer-events-none absolute left-2.5 right-2.5 top-2.5 z-10 flex items-start justify-between gap-2">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${TIER_BADGE[estimate.tier]}`}
                          >
                            {estimate.fpsMin === estimate.fpsMax
                              ? `~${estimate.fpsMax} FPS`
                              : `${estimate.fpsMin}–${estimate.fpsMax} FPS`}
                          </span>

                          <div className="pointer-events-auto flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => quickToggleWishlist(e, game)}
                              title={isWish ? "Remove from Wishlist" : "Add to Wishlist"}
                              className={`rounded-full p-1.5 transition ${
                                isWish
                                  ? "bg-rose-500 text-white"
                                  : "bg-slate-950/75 text-slate-200 ring-1 ring-white/10 hover:bg-rose-500/90"
                              }`}
                            >
                              <Heart
                                className={`h-3.5 w-3.5 ${isWish ? "fill-white" : ""}`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => quickToggleOwned(e, game)}
                              title={isOwned ? "Mark not owned" : "Mark as Owned"}
                              className={`rounded-full p-1.5 transition ${
                                isOwned
                                  ? "bg-emerald-500 text-slate-950"
                                  : "bg-slate-950/75 text-slate-200 ring-1 ring-white/10 hover:bg-emerald-500/90 hover:text-slate-950"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Bottom overlay pills */}
                        <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 z-10 flex items-center justify-between text-[10px]">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-950/85 px-1.5 py-0.5 text-slate-200 ring-1 ring-white/10">
                            <HardDrive className="h-3 w-3 text-slate-400" />
                            {game.sizeGb} GB
                          </span>
                          {live?.isFree ? (
                            <span className="rounded bg-emerald-500 px-2 py-0.5 font-bold text-slate-950">
                              FREE NOW
                            </span>
                          ) : game.previouslyFreeOnEpic ? (
                            <span className="inline-flex items-center gap-1 rounded bg-violet-600/90 px-1.5 py-0.5 font-semibold text-white">
                              <Gift className="h-2.5 w-2.5" /> Epic Free Hist.
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Body (solid z-10 bg-slate-900 cleanly masks the bottom edge of the cover) */}
                      <div className="relative z-10 flex flex-1 flex-col bg-slate-900 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="line-clamp-1 text-sm font-semibold text-white group-hover:text-emerald-300">
                            {game.title}
                          </h2>
                          <span
                            title={`2026 Smart Score: ${scores.overallScore}/100 (Playability + Graphics + Story)`}
                            className={`inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                              scores.overallScore >= 85
                                ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                                : scores.overallScore >= 72
                                ? "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/35"
                                : scores.overallScore >= 55
                                ? "bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30"
                                : "bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30"
                            }`}
                          >
                            {scores.overallScore}
                          </span>
                        </div>

                        {/* Compact 2026 Graphics / Story / Year strip */}
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-medium">
                          <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-sky-300">
                            GFX {scores.graphicsScore.toFixed(1)}
                          </span>
                          <span className="rounded bg-violet-500/10 px-1.5 py-0.5 text-violet-300">
                            Story {scores.storyScore.toFixed(1)}
                          </span>
                          <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-slate-400">
                            {game.releaseYear}
                          </span>
                          {scores.visualLabel === "Dated" && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                              Dated
                            </span>
                          )}
                        </div>

                        {estimate.resolutionBreakdown && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                            <span className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5">
                              1080p:{" "}
                              <strong className="text-emerald-300">
                                {estimate.resolutionBreakdown[0].fpsMin}–
                                {estimate.resolutionBreakdown[0].fpsMax}
                              </strong>
                            </span>
                            <span className="rounded border border-slate-700/80 bg-slate-950/70 px-1.5 py-0.5">
                              1440p:{" "}
                              <strong className="text-sky-300">
                                {estimate.resolutionBreakdown[1].fpsMin}–
                                {estimate.resolutionBreakdown[1].fpsMax}
                              </strong>
                            </span>
                          </div>
                        )}

                        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-400">
                          {game.whyILikeIt || game.summary}
                        </p>

                        <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5 text-xs">
                          <span
                            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${
                              STORE_META[live?.store || game.bestStore].badgeClass
                            }`}
                          >
                            {STORE_META[live?.store || game.bestStore].shortName}
                          </span>

                          <div className="flex items-center gap-1.5 font-semibold">
                            {live ? (
                              <>
                                {live.discountPercent > 0 && (
                                  <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[10px] text-emerald-300">
                                    -{live.discountPercent}%
                                  </span>
                                )}
                                <span className="text-emerald-300">
                                  {live.isFree
                                    ? "FREE"
                                    : live.priceInr !== null
                                    ? formatInr(live.priceInr)
                                    : `~${formatInr(getDealInrEstimate(live))}`}
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-200">
                                ~{formatInr(game.expectedSaleInrMin)}–
                                {formatInr(game.expectedSaleInrMax)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              /* Table View matching user's Winter Sale comparison style */
              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-3">Game Title</th>
                      <th className="px-3 py-3">2026 Score</th>
                      <th className="px-3 py-3">Best Store &amp; Price</th>
                      <th className="px-3 py-3">SSD &amp; {activeProfile.name} Settings</th>
                      <th className="px-3 py-3">Why It&apos;s Worth Buying</th>
                      <th className="px-4 py-3 text-right">Library</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredGames.map(({ game, estimate, scores }) => {
                      const live = pickBestDeal(game, epicGapInr);
                      const isOwned =
                        game.status === "owned" ||
                        game.status === "playing" ||
                        game.status === "completed";
                      const isWish = game.status === "wishlist";
                      return (
                        <tr
                          key={game.id}
                          onClick={() => setSelectedGameId(game.id)}
                          className="cursor-pointer transition hover:bg-slate-800/40"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-20 shrink-0 overflow-hidden rounded bg-slate-950">
                                <GameCover
                                  title={game.title}
                                  category={game.category}
                                  steamAppId={game.steamAppId}
                                  customCoverUrl={game.customCoverUrl}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-white">{game.title}</div>
                                <div className="text-[11px] text-slate-400">
                                  {game.category} · {game.releaseYear}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                                  scores.overallScore >= 85
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : scores.overallScore >= 72
                                    ? "bg-sky-500/20 text-sky-300"
                                    : scores.overallScore >= 55
                                    ? "bg-amber-500/15 text-amber-300"
                                    : "bg-rose-500/15 text-rose-300"
                                }`}
                              >
                                {scores.overallScore}/100
                              </span>
                              <span className="text-[10px] text-slate-400">
                                GFX {scores.graphicsScore.toFixed(1)} · Story {scores.storyScore.toFixed(1)}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                  STORE_META[live?.store || game.bestStore].badgeClass
                                }`}
                              >
                                {STORE_META[live?.store || game.bestStore].shortName}
                              </span>
                              <span className="font-semibold text-emerald-300">
                                {live
                                  ? live.isFree
                                    ? "FREE NOW"
                                    : live.priceInr !== null
                                    ? `${formatInr(live.priceInr)} (-${live.discountPercent}%)`
                                    : `~${formatInr(getDealInrEstimate(live))} (-${live.discountPercent}%)`
                                  : `~${formatInr(game.expectedSaleInrMin)}–${formatInr(game.expectedSaleInrMax)}`}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-medium text-white">
                              ~{game.sizeGb} GB · {formatResolution(estimate.resolution)}{" "}
                              {estimate.preset}
                            </div>
                            <div className="text-[11px] text-emerald-300">
                              {estimate.fpsMin}–{estimate.fpsMax} FPS
                            </div>
                            {estimate.resolutionBreakdown && (
                              <div className="mt-0.5 text-[10px] text-slate-400">
                                1080p: {estimate.resolutionBreakdown[0].fpsMin}–
                                {estimate.resolutionBreakdown[0].fpsMax} · 1440p:{" "}
                                {estimate.resolutionBreakdown[1].fpsMin}–
                                {estimate.resolutionBreakdown[1].fpsMax}
                              </div>
                            )}
                          </td>
                          <td className="max-w-xs px-3 py-3 text-slate-300">
                            <div className="line-clamp-2">{game.whyILikeIt || game.summary}</div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => quickToggleWishlist(e, game)}
                                className={`rounded-lg border p-1.5 ${
                                  isWish
                                    ? "border-rose-400/50 bg-rose-500/20 text-rose-300"
                                    : "border-slate-700 bg-slate-800/60 text-slate-400 hover:text-white"
                                }`}
                              >
                                <Heart className={`h-3.5 w-3.5 ${isWish ? "fill-rose-400" : ""}`} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => quickToggleOwned(e, game)}
                                className={`rounded-lg border p-1.5 ${
                                  isOwned
                                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-300"
                                    : "border-slate-700 bg-slate-800/60 text-slate-400 hover:text-white"
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <a
                                href={getStoreSearchUrl(game.bestStore, game.title, game.steamAppId)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-lg border border-slate-700 bg-slate-800/60 p-1.5 text-slate-400 hover:text-white"
                              >
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === "deals" && (
          <DealsRadarView
            scan={scan}
            games={games}
            scanning={scanning}
            epicGapInr={epicGapInr}
            onSetEpicGapInr={setEpicGapInr}
            onRunScan={handleRunScan}
            onSetFrequency={handleSetScanFrequency}
            onSaveEpicPrice={(id, priceInr) =>
              handlePatchGame(id, { manualEpicPriceInr: priceInr })
            }
            onOpenGame={(g) => setSelectedGameId(g.id)}
          />
        )}

        {tab === "library" && (
          <div className="space-y-5">
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-white">My Library &amp; Wishlist</h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Track games you already own (avoid double-buying!), games you&apos;re waiting to grab on sale, and total SSD space needed (~{stats.ownedSizeGb} GB owned).
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "wishlist", label: "Wishlist", count: stats.wishlistCount },
                    { id: "owned", label: "Owned", count: ownedProgressCounts.all },
                  ] as const
                ).map((lf) => (
                  <button
                    key={lf.id}
                    type="button"
                    onClick={() => setLibraryFilter(lf.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      libraryFilter === lf.id
                        ? "bg-emerald-500 text-slate-950"
                        : "border border-slate-700 bg-slate-950 text-slate-300 hover:text-white"
                    }`}
                  >
                    {lf.label} ({lf.count})
                  </button>
                ))}
              </div>
            </section>

            {libraryFilter === "owned" && (
              <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800/80 bg-slate-900/50 p-3.5 text-xs sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-slate-400">Progress:</span>
                  {(
                    [
                      { id: "ALL", label: "All Owned", count: ownedProgressCounts.all },
                      { id: "backlog", label: "Backlog", count: ownedProgressCounts.backlog },
                      { id: "playing", label: "Playing", count: ownedProgressCounts.playing },
                      { id: "completed", label: "Completed", count: ownedProgressCounts.completed },
                    ] as const
                  ).map((pf) => (
                    <button
                      key={pf.id}
                      type="button"
                      onClick={() => setOwnedProgressFilter(pf.id)}
                      className={`rounded-full px-2.5 py-1 transition ${
                        ownedProgressFilter === pf.id
                          ? pf.id === "playing"
                            ? "bg-sky-500 font-semibold text-slate-950"
                            : pf.id === "completed"
                            ? "bg-emerald-500 font-semibold text-slate-950"
                            : "bg-slate-200 font-semibold text-slate-950"
                          : "border border-slate-700 bg-slate-950 text-slate-300 hover:text-white"
                      }`}
                    >
                      {pf.label} ({pf.count})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-slate-400">Store:</span>
                  {(["ALL", "steam", "epic", "gog", "ubisoft", "other"] as const).map((sid) => (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => setOwnedStoreFilter(sid)}
                      className={`rounded-full px-2.5 py-1 transition ${
                        ownedStoreFilter === sid
                          ? "bg-slate-200 font-semibold text-slate-950"
                          : "border border-slate-700 bg-slate-950 text-slate-300 hover:text-white"
                      }`}
                    >
                      {sid === "ALL" ? "All" : STORE_META[sid].shortName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {libraryItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center text-sm text-slate-400">
                No games in{" "}
                <strong className="capitalize text-white">
                  {libraryFilter === "owned" && ownedProgressFilter !== "ALL"
                    ? `Owned · ${ownedProgressFilter}`
                    : libraryFilter}
                </strong>{" "}
                yet. Click the Heart or Check icons on any game card in Discover!
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {libraryItems.map(({ game, estimate }) => {
                  const live = pickBestDeal(game, epicGapInr);
                  const progressLabel =
                    game.status === "playing"
                      ? "Playing"
                      : game.status === "completed"
                      ? "Completed"
                      : "Backlog";
                  const progressClass =
                    game.status === "playing"
                      ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                      : game.status === "completed"
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-slate-600/60 bg-slate-800/80 text-slate-300";
                  return (
                    <div
                      key={game.id}
                      onClick={() => setSelectedGameId(game.id)}
                      className="flex cursor-pointer gap-3.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-3 transition hover:border-slate-600"
                    >
                      <div className="h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-slate-950">
                        <GameCover
                          title={game.title}
                          category={game.category}
                          steamAppId={game.steamAppId}
                          customCoverUrl={game.customCoverUrl}
                        />
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="truncate text-sm font-semibold text-white">
                            {game.title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {estimate.fpsMin}–{estimate.fpsMax} FPS · {game.sizeGb} GB
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-semibold ${
                                STORE_META[
                                  libraryFilter === "wishlist"
                                    ? game.bestStore
                                    : game.ownedStore || game.bestStore
                                ].badgeClass
                              }`}
                            >
                              {STORE_META[
                                libraryFilter === "wishlist"
                                  ? game.bestStore
                                  : game.ownedStore || game.bestStore
                              ].shortName}
                            </span>

                            {libraryFilter === "owned" && (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${progressClass}`}
                              >
                                {progressLabel}
                              </span>
                            )}
                          </div>

                          {libraryFilter === "wishlist" && (
                            <span className="font-semibold text-emerald-300">
                              {live?.isFree
                                ? "FREE NOW!"
                                : live?.priceInr !== null && live
                                ? formatInr(live.priceInr)
                                : `Target: ${formatInr(
                                    game.targetBuyPriceInr || game.expectedSaleInrMin
                                  )}`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "rig" && (
          <RigProfilerView
            profiles={profiles}
            activeProfile={activeProfile}
            games={games}
            onSelectProfile={handleSelectProfile}
            onUpsertProfile={handleUpsertProfile}
          />
        )}
      </main>

      {/* Modals */}
      <GameDetailModal
        game={selectedEntry?.game || null}
        estimate={selectedEntry?.estimate || null}
        profile={activeProfile}
        epicGapInr={epicGapInr}
        onClose={() => setSelectedGameId(null)}
        onSavePatch={handlePatchGame}
        onDelete={handleDeleteGame}
      />

      <AddGameModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        existingGames={games}
        onOpenExisting={(id) => setSelectedGameId(id)}
        onCreate={handleCreateGame}
      />

      <DataBackupModal
        open={dataOpen}
        onClose={() => setDataOpen(false)}
        overlay={overlay}
        onImport={handleImportOverlay}
        onReset={handleResetOverlay}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full border border-emerald-500/40 bg-slate-900/95 px-4 py-2 text-xs font-medium text-emerald-200 shadow-xl backdrop-blur-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
