import { GameRecord, LiveDeal, OwnershipStatus, SystemProfile } from "./types";

export const PERSONAL_STORAGE_KEY = "gamebuyguide:personal:v1";

export interface PersonalGameOverride {
  status?: OwnershipStatus;
  ownedStore?: GameRecord["ownedStore"];
  whyILikeIt?: string;
  summary?: string;
  rating?: number;
  graphicsScore?: number;
  storyScore?: number;
  targetBuyPriceInr?: number | null;
  optimizationTip?: string;
  launchOption?: string;
  tags?: string[];
  previouslyFreeOnEpic?: boolean;
  /** User-logged exact Epic India INR price (null = explicitly cleared) */
  manualEpicDeal?: LiveDeal | null;
}

export interface PersonalOverlay {
  version: 1;
  updatedAt: string;
  gameOverrides: Record<string, PersonalGameOverride>;
  customGames: GameRecord[];
  removedGameIds: string[];
  activeProfileId?: string;
  customProfiles?: SystemProfile[];
}

export function createEmptyOverlay(): PersonalOverlay {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    gameOverrides: {},
    customGames: [],
    removedGameIds: [],
  };
}

export function loadPersonalOverlay(): PersonalOverlay {
  if (typeof window === "undefined") return createEmptyOverlay();
  try {
    const raw = window.localStorage.getItem(PERSONAL_STORAGE_KEY);
    if (!raw) return createEmptyOverlay();
    const parsed = JSON.parse(raw) as Partial<PersonalOverlay>;
    if (parsed && typeof parsed === "object") {
      return {
        version: 1,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
        gameOverrides:
          parsed.gameOverrides && typeof parsed.gameOverrides === "object"
            ? parsed.gameOverrides
            : {},
        customGames: Array.isArray(parsed.customGames) ? parsed.customGames : [],
        removedGameIds: Array.isArray(parsed.removedGameIds) ? parsed.removedGameIds : [],
        activeProfileId:
          typeof parsed.activeProfileId === "string" ? parsed.activeProfileId : undefined,
        customProfiles: Array.isArray(parsed.customProfiles) ? parsed.customProfiles : undefined,
      };
    }
  } catch {
    // Ignore corrupt localStorage data
  }
  return createEmptyOverlay();
}

export function savePersonalOverlay(overlay: PersonalOverlay): void {
  if (typeof window === "undefined") return;
  try {
    const next: PersonalOverlay = {
      ...overlay,
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(PERSONAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPersonalOverlay(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PERSONAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function mergeGameWithOverride(
  game: GameRecord,
  override?: PersonalGameOverride
): GameRecord {
  if (!override) return game;

  const merged: GameRecord = { ...game };
  if (override.status !== undefined) merged.status = override.status;
  if (override.ownedStore !== undefined) merged.ownedStore = override.ownedStore;
  if (override.whyILikeIt !== undefined) merged.whyILikeIt = override.whyILikeIt;
  if (override.summary !== undefined) merged.summary = override.summary;
  if (override.rating !== undefined) merged.rating = override.rating;
  if (override.graphicsScore !== undefined) merged.graphicsScore = override.graphicsScore;
  if (override.storyScore !== undefined) merged.storyScore = override.storyScore;
  if (override.targetBuyPriceInr !== undefined) {
    merged.targetBuyPriceInr =
      override.targetBuyPriceInr === null ? undefined : override.targetBuyPriceInr;
  }
  if (override.optimizationTip !== undefined) merged.optimizationTip = override.optimizationTip;
  if (override.launchOption !== undefined) merged.launchOption = override.launchOption;
  if (override.tags !== undefined) merged.tags = override.tags;
  if (override.previouslyFreeOnEpic !== undefined) {
    merged.previouslyFreeOnEpic = override.previouslyFreeOnEpic;
  }

  if (override.manualEpicDeal !== undefined) {
    const withoutManualEpic = merged.liveDeals.filter(
      (d) => !(d.store === "epic" && (d.source === "curated" || override.manualEpicDeal === null))
    );
    if (override.manualEpicDeal !== null) {
      merged.liveDeals = [override.manualEpicDeal, ...withoutManualEpic];
    } else {
      merged.liveDeals = withoutManualEpic;
    }
  }

  return merged;
}

export function applyPersonalOverlayToGames(
  baseGames: GameRecord[],
  overlay: PersonalOverlay
): GameRecord[] {
  const removed = new Set(overlay.removedGameIds);
  const baseIds = new Set(baseGames.map((g) => g.id));

  const mergedBase = baseGames
    .filter((g) => !removed.has(g.id))
    .map((g) => mergeGameWithOverride(g, overlay.gameOverrides[g.id]));

  const mergedCustom = overlay.customGames
    .filter((g) => !baseIds.has(g.id) && !removed.has(g.id))
    .map((g) => mergeGameWithOverride(g, overlay.gameOverrides[g.id]));

  return [...mergedCustom, ...mergedBase];
}

export function applyPersonalOverlayToProfiles(
  baseProfiles: SystemProfile[],
  baseActiveProfileId: string,
  overlay: PersonalOverlay
): { profiles: SystemProfile[]; activeProfileId: string } {
  const customMap = new Map<string, SystemProfile>();
  for (const p of overlay.customProfiles || []) {
    customMap.set(p.id, p);
  }

  const merged = baseProfiles.map((p) => customMap.get(p.id) || p);
  for (const p of overlay.customProfiles || []) {
    if (!baseProfiles.some((bp) => bp.id === p.id)) {
      merged.push(p);
    }
  }

  const candidateActive = overlay.activeProfileId || baseActiveProfileId;
  const activeProfileId = merged.some((p) => p.id === candidateActive)
    ? candidateActive
    : merged[0]?.id || baseActiveProfileId;

  return { profiles: merged, activeProfileId };
}

export function parseImportedOverlay(rawJson: string): PersonalOverlay {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== "object") {
    throw new Error("File is not a valid JSON object.");
  }

  // Case 1: Native personal overlay backup exported from My Data
  if (
    parsed.version === 1 &&
    (parsed.gameOverrides !== undefined ||
      parsed.customGames !== undefined ||
      parsed.removedGameIds !== undefined)
  ) {
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      gameOverrides:
        parsed.gameOverrides && typeof parsed.gameOverrides === "object"
          ? (parsed.gameOverrides as Record<string, PersonalGameOverride>)
          : {},
      customGames: Array.isArray(parsed.customGames)
        ? (parsed.customGames as GameRecord[])
        : [],
      removedGameIds: Array.isArray(parsed.removedGameIds)
        ? (parsed.removedGameIds as string[])
        : [],
      activeProfileId:
        typeof parsed.activeProfileId === "string" ? parsed.activeProfileId : undefined,
      customProfiles: Array.isArray(parsed.customProfiles)
        ? (parsed.customProfiles as SystemProfile[])
        : undefined,
    };
  }

  // Case 2: Full db.json snapshot — extract personal state cleanly
  if (Array.isArray(parsed.games)) {
    const overrides: Record<string, PersonalGameOverride> = {};
    const customGames: GameRecord[] = [];
    for (const g of parsed.games as GameRecord[]) {
      if (!g || typeof g.id !== "string") continue;
      if (g.isCustom) {
        customGames.push(g);
        continue;
      }
      const ov: PersonalGameOverride = {
        status: g.status,
        ownedStore: g.ownedStore,
        whyILikeIt: g.whyILikeIt,
        rating: g.rating,
        graphicsScore: g.graphicsScore,
        storyScore: g.storyScore,
        targetBuyPriceInr: g.targetBuyPriceInr ?? null,
        optimizationTip: g.optimizationTip,
        launchOption: g.launchOption,
      };
      const manualEpic = g.liveDeals?.find(
        (d) => d.store === "epic" && d.source === "curated" && d.priceInr !== null
      );
      if (manualEpic) ov.manualEpicDeal = manualEpic;
      overrides[g.id] = ov;
    }
    return {
      version: 1,
      updatedAt: new Date().toISOString(),
      gameOverrides: overrides,
      customGames,
      removedGameIds: [],
      activeProfileId:
        typeof parsed.activeProfileId === "string" ? parsed.activeProfileId : undefined,
      customProfiles: Array.isArray(parsed.profiles)
        ? (parsed.profiles as SystemProfile[])
        : undefined,
    };
  }

  throw new Error("Unrecognized backup format. Upload a GameBuyGuide JSON backup file.");
}
