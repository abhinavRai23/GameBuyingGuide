import {
  GameRecord,
  PlayabilityEstimate,
  PlayabilityTier,
  ResolutionEstimate,
  ResolutionId,
  SystemProfile,
} from "./types";

export const DEFAULT_PROFILES: SystemProfile[] = [
  {
    id: "hp-mx110",
    name: "HP Notebook 15-da0077TX",
    cpu: "Intel Core i5-8250U (4C/8T)",
    gpuName: "NVIDIA GeForce MX110 2GB",
    gpuScore: 100,
    vramGb: 2,
    ramGb: 16,
    storageType: "SSD",
    resolution: "1366x768",
    notes: "Pair 1366×768 with ReShade CAS.fx (0.50–0.60) for crisp visuals at almost zero FPS cost.",
  },
  {
    id: "intel-uhd-620",
    name: "Thin Laptop (Intel UHD 620)",
    cpu: "Intel Core i5-8250U",
    gpuName: "Intel UHD Graphics 620 (Integrated)",
    gpuScore: 52,
    vramGb: 1,
    ramGb: 8,
    storageType: "SSD",
    resolution: "1280x720",
    notes: "Best with 720p low settings, older DX9/DX11 classics, and indie stealth gems.",
  },
  {
    id: "budget-gtx-1650",
    name: "Budget Gaming (GTX 1650)",
    cpu: "Ryzen 5 5600H / i5-11400H",
    gpuName: "NVIDIA GeForce GTX 1650 4GB",
    gpuScore: 480,
    vramGb: 4,
    ramGb: 16,
    storageType: "SSD",
    resolution: "1920x1080",
    notes: "Sweet spot for 1080p High–Ultra on classics and 1080p Med on heavier modern AAA titles.",
  },
  {
    id: "mid-rtx-3060",
    name: "Mid-Range Desktop (RTX 3060)",
    cpu: "Ryzen 5 5600 / i5-12400F",
    gpuName: "NVIDIA GeForce RTX 3060 12GB",
    gpuScore: 1080,
    vramGb: 12,
    ramGb: 16,
    storageType: "SSD",
    resolution: "1920x1080",
    notes: "Runs nearly everything at 1080p Ultra 60–120+ FPS and modern AAA smoothly at 1440p.",
  },
  {
    id: "high-rtx-4070",
    name: "High-End Rig (RTX 4070)",
    cpu: "Ryzen 7 7800X3D / i7-14700K",
    gpuName: "NVIDIA GeForce RTX 4070 12GB",
    gpuScore: 1850,
    vramGb: 12,
    ramGb: 32,
    storageType: "SSD",
    resolution: "2560x1440",
    notes: "Effortless 1080p Ultra high-refresh, 1440p High–Ultra 60–100+ FPS, and solid 4K with DLSS.",
  },
];

/**
 * Calibrated real-world GPU compute scores where:
 * MX110 2GB (15W) = 100 · GTX 1650 = 480 · RTX 3060 = 1080 · RTX 4070 = 1850 · RTX 4080/4090 = 2900
 */
export const GPU_PRESETS = [
  { label: "Intel UHD / Vega 3 (Integrated)", score: 52, vramGb: 1 },
  { label: "NVIDIA MX110 / GT 1030 (2GB)", score: 100, vramGb: 2 },
  { label: "NVIDIA MX250 / MX350 / Vega 8", score: 150, vramGb: 2 },
  { label: "GTX 1050 Ti / RX 560 (4GB)", score: 320, vramGb: 4 },
  { label: "GTX 1650 / RX 570 (4GB)", score: 480, vramGb: 4 },
  { label: "RTX 2060 / GTX 1660 Super (6GB)", score: 760, vramGb: 6 },
  { label: "RTX 3060 / RX 6600 XT (8–12GB)", score: 1080, vramGb: 12 },
  { label: "RTX 4070 / RX 7800 XT (12–16GB)", score: 1850, vramGb: 12 },
  { label: "RTX 4080 / 4090 Flagship (16GB+)", score: 2900, vramGb: 16 },
];

/** Seamlessly upgrade older saved localStorage preset scores to the calibrated scale */
const LEGACY_SCORE_MAP: Record<number, number> = {
  135: 150,
  225: 320,
  310: 480,
  450: 760,
  620: 1080,
  1050: 1850,
  1650: 2900,
};

function getCalibratedGpuScore(profile: SystemProfile): number {
  const byId: Record<string, number> = {
    "budget-gtx-1650": 480,
    "mid-rtx-3060": 1080,
    "high-rtx-4070": 1850,
  };
  if (profile.gpuScore in LEGACY_SCORE_MAP) {
    return LEGACY_SCORE_MAP[profile.gpuScore];
  }
  if (byId[profile.id] && profile.gpuScore <= 1100 && profile.gpuScore !== byId[profile.id]) {
    return byId[profile.id];
  }
  return profile.gpuScore;
}

/** Resolution scaling relative to 1080p = 1.00 for gaming GPUs */
const RES_FACTOR_VS_1080P: Record<ResolutionId, number> = {
  "1280x720": 1.55,
  "1366x768": 1.42,
  "1600x900": 1.18,
  "1920x1080": 1.0,
  "2560x1440": 0.72,
  "3840x2160": 0.43,
};

/** Resolution scaling relative to 1366x768 = 1.00 for integrated/entry laptops */
const LOW_END_RES_SCALE: Record<ResolutionId, number> = {
  "1280x720": 1.18,
  "1366x768": 1.0,
  "1600x900": 0.78,
  "1920x1080": 0.58,
  "2560x1440": 0.36,
  "3840x2160": 0.2,
};

function required1080pGpuScore(game: GameRecord): number {
  if (game.targetGpuScore >= 380) return game.targetGpuScore * 2.1; // Heavy UE5 / modern AAA
  if (game.targetGpuScore >= 200) return game.targetGpuScore * 1.9; // Modern AAA (RDR2, GoW, Elden Ring)
  if (game.targetGpuScore >= 120) return game.targetGpuScore * 1.85; // 2016–2020 AA/AAA
  return Math.max(95, game.targetGpuScore * 1.8); // Classic DX9/DX11 titles
}

function tierFromAvg(avg: number): { tier: PlayabilityTier; label: string } {
  if (avg >= 55) return { tier: "smooth", label: "Smooth 60+" };
  if (avg >= 42) return { tier: "playable", label: "Playable" };
  if (avg >= 30) return { tier: "tunable", label: "Tunable 30+" };
  return { tier: "lag", label: "Lag Risk" };
}

function presetFromAvg(avg: number, gpuScore: number): string {
  if (avg >= 85 || (gpuScore >= 1000 && avg >= 60)) return "Ultra";
  if (avg >= 62) return "High";
  if (avg >= 45) return "Med–High";
  if (avg >= 34) return "Low–Med";
  return "Low";
}

function estimateGamingGpuAtResolution(
  game: GameRecord,
  gpuScore: number,
  vramGb: number,
  ramGb: number,
  storageType: "SSD" | "HDD",
  resolution: ResolutionId
): { fpsMin: number; fpsMax: number; preset: string; tier: PlayabilityTier; label: string } {
  const req1080 = required1080pGpuScore(game);
  const ratio = gpuScore / req1080;

  // Sublinear scaling above 1x reflects realistic CPU/engine frame ceilings
  const perfFactor =
    ratio >= 1 ? 1 + Math.pow(ratio - 1, 0.72) * 0.65 : Math.pow(ratio, 0.92);

  let baseFps = 58 * perfFactor * (RES_FACTOR_VS_1080P[resolution] ?? 1.0);

  if (ramGb < game.minRamGb) baseFps *= 0.76;
  if (vramGb < game.minVramGb) {
    const gap = game.minVramGb / Math.max(0.5, vramGb);
    baseFps *= Math.max(0.45, 1 / Math.pow(gap, 0.65));
  }
  if (storageType === "HDD" && game.sizeGb >= 40) baseFps *= 0.94;

  const engineCap = game.releaseYear <= 2012 ? 120 : 144;
  const avg = Math.max(12, Math.min(engineCap, Math.round(baseFps)));
  const fpsMin = Math.max(10, Math.round(avg * 0.85));
  const fpsMax = Math.min(engineCap, Math.max(fpsMin + 3, Math.round(avg * 1.1)));
  const preset = presetFromAvg(avg, gpuScore);
  const { tier, label } = tierFromAvg((fpsMin + fpsMax) / 2);

  return { fpsMin, fpsMax, preset, tier, label };
}

export function estimatePlayability(
  game: GameRecord,
  profile: SystemProfile
): PlayabilityEstimate {
  const warnings: string[] = [];
  const positives: string[] = [];
  const gpuScore = getCalibratedGpuScore(profile);

  // Exact match for the user's benchmarked HP MX110 rig at 1366x768
  const isBaselineMx110 =
    Math.abs(gpuScore - 100) <= 5 &&
    profile.resolution === "1366x768" &&
    profile.ramGb >= game.minRamGb &&
    profile.storageType === "SSD";

  if (isBaselineMx110) {
    positives.push(`Benchmarked directly on ${profile.name}`);
    if (profile.ramGb >= 16) positives.push("16GB RAM avoids open-world stutter");
    if (profile.storageType === "SSD") positives.push("SSD keeps texture streaming smooth");

    const avg = (game.mx110FpsMin + game.mx110FpsMax) / 2;
    let tier: PlayabilityTier = "playable";
    let label = "Playable";
    if (avg >= 52) {
      tier = "smooth";
      label = "Smooth 50–60 FPS";
    } else if (avg >= 40) {
      tier = "playable";
      label = "Great Fit";
    } else if (avg >= 30) {
      tier = "tunable";
      label = "Tunable (Low–Med)";
      warnings.push("Drop shadows / fog for steadier 30–40 FPS");
    } else {
      tier = "lag";
      label = "Heavy / Lag Risk";
      warnings.push("May drop below 30 FPS in heavy scenes");
    }

    return {
      tier,
      label,
      fpsMin: game.mx110FpsMin,
      fpsMax: game.mx110FpsMax,
      preset: game.mx110Preset,
      resolution: profile.resolution,
      warnings,
      positives,
      score: Math.min(100, Math.round((avg / 60) * 100)),
    };
  }

  // Dedicated / gaming GPUs (GTX 1050 Ti / GTX 1650 / RTX 2060 / 3060 / 4070+):
  // Anchor accurately against 1080p required GPU score and calculate 1080p, 1440p & 4K!
  if (gpuScore >= 200) {
    const primary = estimateGamingGpuAtResolution(
      game,
      gpuScore,
      profile.vramGb,
      profile.ramGb,
      profile.storageType,
      profile.resolution
    );

    const compareResolutions: Array<{ id: ResolutionId; label: string }> = [
      { id: "1920x1080", label: "1080p" },
      { id: "2560x1440", label: "1440p" },
      { id: "3840x2160", label: "4K" },
    ];
    const resolutionBreakdown: ResolutionEstimate[] = compareResolutions.map((r) => {
      const est = estimateGamingGpuAtResolution(
        game,
        gpuScore,
        profile.vramGb,
        profile.ramGb,
        profile.storageType,
        r.id
      );
      return {
        resolution: r.id,
        label: r.label,
        fpsMin: est.fpsMin,
        fpsMax: est.fpsMax,
        preset: est.preset,
        tier: est.tier,
      };
    });

    if (profile.ramGb < game.minRamGb) {
      warnings.push(`RAM below ${game.minRamGb}GB recommended (${profile.ramGb}GB installed)`);
    } else {
      positives.push(`${profile.ramGb}GB RAM clears ${game.minRamGb}GB req`);
    }

    if (profile.vramGb < game.minVramGb) {
      warnings.push(`VRAM tight: ${profile.vramGb}GB vs ${game.minVramGb}GB recommended`);
    } else {
      positives.push(`VRAM ok (${profile.vramGb}GB ≥ ${game.minVramGb}GB)`);
    }

    if (profile.storageType === "HDD" && game.sizeGb >= 40) {
      warnings.push("Large modern game — SSD recommended to avoid hitching");
    }

    if (primary.tier === "smooth") {
      positives.push(`Easily runs ${formatResolution(profile.resolution)} ${primary.preset}`);
    } else if (primary.tier === "lag") {
      warnings.push("Drop resolution to 1080p or enable DLSS/FSR upscaling");
    } else if (primary.tier === "tunable") {
      warnings.push("Try 1080p or DLSS/FSR Balanced for locked 60 FPS");
    }

    const avg = (primary.fpsMin + primary.fpsMax) / 2;
    return {
      tier: primary.tier,
      label: primary.label,
      fpsMin: primary.fpsMin,
      fpsMax: primary.fpsMax,
      preset: primary.preset,
      resolution: profile.resolution,
      warnings,
      positives,
      score: Math.min(100, Math.round((avg / 60) * 100)),
      resolutionBreakdown,
    };
  }

  // Entry laptops & integrated graphics (UHD 620, MX110 @ non-768p, MX250/350)
  const gpuRatio = gpuScore / 100;
  const resFactor = LOW_END_RES_SCALE[profile.resolution] ?? 1.0;
  let multiplier = Math.pow(gpuRatio, 0.85) * resFactor;

  if (profile.ramGb < game.minRamGb) {
    multiplier *= 0.74;
    warnings.push(`RAM below ${game.minRamGb}GB recommended (${profile.ramGb}GB installed)`);
  } else if (profile.ramGb >= 16) {
    positives.push(`${profile.ramGb}GB RAM comfortably clears ${game.minRamGb}GB req`);
  }

  if (profile.vramGb < game.minVramGb) {
    multiplier *= 0.78;
    warnings.push(`VRAM tight: ${profile.vramGb}GB vs ${game.minVramGb}GB recommended`);
  } else {
    positives.push(`VRAM ok (${profile.vramGb}GB ≥ ${game.minVramGb}GB)`);
  }

  if (profile.storageType === "HDD" && game.sizeGb >= 25) {
    multiplier *= 0.92;
    warnings.push("Large open-world game — SSD recommended to avoid pop-in");
  }

  const engineCap = game.releaseYear <= 2012 ? 95 : 120;
  const rawMin = Math.round(game.mx110FpsMin * multiplier);
  const rawMax = Math.round(game.mx110FpsMax * multiplier);
  const fpsMin = Math.max(10, Math.min(engineCap, rawMin));
  const fpsMax = Math.max(fpsMin + 3, Math.min(engineCap, rawMax));
  const avg = (fpsMin + fpsMax) / 2;
  const preset = avg >= 50 ? "Med–High" : avg >= 36 ? "Low–Med" : "Low (720p tweak)";
  const { tier, label } = tierFromAvg(avg);

  if (tier === "lag") {
    warnings.push("Buy now for future rig or drop to 1280×720 Low");
  } else if (tier === "tunable") {
    warnings.push("Lower resolution or shadows for smoother pacing");
  }

  return {
    tier,
    label,
    fpsMin,
    fpsMax,
    preset,
    resolution: profile.resolution,
    warnings,
    positives,
    score: Math.min(100, Math.round((avg / 60) * 100)),
  };
}

export function formatResolution(res: ResolutionId): string {
  return res.replace("x", "×");
}

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  if (amount === 0) return "FREE";
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}
