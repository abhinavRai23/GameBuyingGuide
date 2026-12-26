export type GameCategory =
  | "Stealth & Tactical Assassination"
  | "Sniper & Tactical Squad Shooters"
  | "Story-Driven FPS & TPS"
  | "Open-World Action & Exploration"
  | "Action-Adventure & RPG Classics";

export type StoreId = "steam" | "epic" | "gog" | "ubisoft" | "other";

export type OwnershipStatus =
  | "none"
  | "wishlist"
  | "owned"
  | "playing"
  | "completed";

export type ResolutionId =
  | "1280x720"
  | "1366x768"
  | "1600x900"
  | "1920x1080"
  | "2560x1440"
  | "3840x2160";

export type PlayabilityTier = "smooth" | "playable" | "tunable" | "lag";

export interface SystemProfile {
  id: string;
  name: string;
  cpu: string;
  gpuName: string;
  /** Relative GPU compute score where MX110 2GB = 100 */
  gpuScore: number;
  vramGb: number;
  ramGb: number;
  storageType: "SSD" | "HDD";
  resolution: ResolutionId;
  notes?: string;
}

export interface LiveDeal {
  store: StoreId;
  priceInr: number | null;
  regularPriceInr: number | null;
  priceUsd?: number | null;
  regularPriceUsd?: number | null;
  discountPercent: number;
  isFree: boolean;
  dealUrl: string;
  source: "steam" | "epic" | "epic_deals" | "cheapshark" | "curated";
  checkedAt: string;
  expiresAt?: string;
}

export interface GameRecord {
  id: string;
  title: string;
  category: GameCategory;
  releaseYear: number;
  steamAppId?: number;
  customCoverUrl?: string;
  sizeGb: number;
  /** Benchmarked FPS range on HP 15-da0077TX (MX110 2GB, i5-8250U, 16GB RAM, SSD) at baselineRes */
  mx110FpsMin: number;
  mx110FpsMax: number;
  mx110Res: string;
  mx110Preset: string;
  optimizationTip?: string;
  launchOption?: string;
  /** Hardware requirements used for dynamic matcher across any rig */
  minRamGb: number;
  minVramGb: number;
  /** Relative GPU score for comfortable ~45+ FPS at 768p */
  targetGpuScore: number;
  /** Store & pricing metadata */
  bestStore: StoreId;
  expectedSaleInrMin: number;
  expectedSaleInrMax: number;
  previouslyFreeOnEpic?: boolean;
  epicModWarning?: string;
  /** Editorial & personal fields */
  summary: string;
  whyILikeIt: string;
  tags: string[];
  rating: number; // 1-5 personal rating (0 = unrated)
  /** 2026 visual & narrative scores (1-10) for multi-criteria smart sorting */
  graphicsScore?: number;
  storyScore?: number;
  /** User library tracking */
  status: OwnershipStatus;
  ownedStore?: StoreId;
  targetBuyPriceInr?: number;
  /** Live scanned deal data (if found) */
  liveDeals: LiveDeal[];
  isCustom?: boolean;
}

export interface FreebieItem {
  id: string;
  title: string;
  store: StoreId;
  status: "active" | "upcoming";
  description: string;
  imageUrl?: string;
  url: string;
  endsAt?: string;
  startsAt?: string;
  matchedGameId?: string;
}

export interface HotDealItem {
  id: string;
  title: string;
  storeName: string;
  storeId: StoreId;
  salePriceUsd: number;
  normalPriceUsd: number;
  approxSaleInr: number;
  savingsPercent: number;
  steamAppId?: string;
  thumb?: string;
  dealUrl: string;
  metacriticScore?: number;
  matchedGameId?: string;
}

export interface ScanSourceStatus {
  source: "epic_freebies" | "epic_deals" | "steam_prices" | "cheapshark_deals";
  label: string;
  ok: boolean;
  count: number;
  message: string;
  checkedAt: string;
}

export interface ScanState {
  lastScanAt: string | null;
  scanFrequencyPerDay: 1 | 2;
  freebies: FreebieItem[];
  hotDeals: HotDealItem[];
  sources: ScanSourceStatus[];
}

export interface DatabaseState {
  activeProfileId: string;
  profiles: SystemProfile[];
  games: GameRecord[];
  scan: ScanState;
}

export interface ResolutionEstimate {
  resolution: ResolutionId;
  label: string;
  fpsMin: number;
  fpsMax: number;
  preset: string;
  tier: PlayabilityTier;
}

export interface PlayabilityEstimate {
  tier: PlayabilityTier;
  label: string;
  fpsMin: number;
  fpsMax: number;
  preset: string;
  resolution: ResolutionId;
  warnings: string[];
  positives: string[];
  score: number; // 0-100 match confidence
  /** Side-by-side 1080p / 1440p / 4K estimates on gaming GPUs */
  resolutionBreakdown?: ResolutionEstimate[];
}
