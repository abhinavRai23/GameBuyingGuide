import fs from "node:fs/promises";
import path from "node:path";
import { SEED_GAMES } from "@/data/seed-games";
import { DEFAULT_PROFILES } from "./hardware";
import { DatabaseState } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");

function createInitialDb(): DatabaseState {
  return {
    activeProfileId: DEFAULT_PROFILES[0].id,
    profiles: DEFAULT_PROFILES,
    games: SEED_GAMES,
    scan: {
      lastScanAt: null,
      scanFrequencyPerDay: 2,
      freebies: [],
      hotDeals: [],
      sources: [],
    },
  };
}

export async function readDb(): Promise<DatabaseState> {
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;

    if (!parsed.games || !Array.isArray(parsed.games) || parsed.games.length === 0) {
      const initial = createInitialDb();
      try {
        await writeDb(initial);
      } catch {
        // Read-only serverless FS (e.g., Vercel)
      }
      return initial;
    }

    return {
      activeProfileId: parsed.activeProfileId || DEFAULT_PROFILES[0].id,
      profiles:
        parsed.profiles && parsed.profiles.length > 0
          ? parsed.profiles
          : DEFAULT_PROFILES,
      games: parsed.games,
      scan: parsed.scan || {
        lastScanAt: null,
        scanFrequencyPerDay: 2,
        freebies: [],
        hotDeals: [],
        sources: [],
      },
    };
  } catch {
    const initial = createInitialDb();
    try {
      await writeDb(initial);
    } catch {
      // Read-only serverless FS (e.g., Vercel)
    }
    return initial;
  }
}

export async function writeDb(state: DatabaseState): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(state, null, 2), "utf-8");
  await fs.rename(tmpPath, DB_PATH);
}
