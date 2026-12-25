import {
  GameRecord,
  PlayabilityEstimate,
  PlayabilityTier,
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
    gpuScore: 310,
    vramGb: 4,
    ramGb: 16,
    storageType: "SSD",
    resolution: "1920x1080",
    notes: "Runs all 50 classic picks effortlessly at 1080p High–Ultra 60+ FPS.",
  },
  {
    id: "mid-rtx-3060",
    name: "Mid-Range Desktop (RTX 3060)",
    cpu: "Ryzen 5 5600 / i5-12400F",
    gpuName: "NVIDIA GeForce RTX 3060 12GB",
    gpuScore: 620,
    vramGb: 12,
    ramGb: 16,
    storageType: "SSD",
    resolution: "1920x1080",
    notes: "Maxed-out 1080p / 1440p experience with high-res texture packs and mods.",
  },
  {
    id: "high-rtx-4070",
    name: "High-End Rig (RTX 4070)",
    cpu: "Ryzen 7 7800X3D / i7-14700K",
    gpuName: "NVIDIA GeForce RTX 4070 12GB",
    gpuScore: 1050,
    vramGb: 12,
    ramGb: 32,
    storageType: "SSD",
    resolution: "2560x1440",
    notes: "Ready for 1440p/4K maxed graphics, ray tracing, and modern AAA releases.",
  },
];

export const GPU_PRESETS = [
  { label: "Intel UHD / Vega 3 (Integrated)", score: 52, vramGb: 1 },
  { label: "NVIDIA MX110 / GT 1030 (2GB)", score: 100, vramGb: 2 },
  { label: "NVIDIA MX250 / MX350 / Vega 8", score: 135, vramGb: 2 },
  { label: "GTX 1050 Ti / RX 560 (4GB)", score: 225, vramGb: 4 },
  { label: "GTX 1650 / RX 570 (4GB)", score: 310, vramGb: 4 },
  { label: "RTX 2060 / GTX 1660 Super (6GB)", score: 450, vramGb: 6 },
  { label: "RTX 3060 / RX 6600 XT (8–12GB)", score: 620, vramGb: 12 },
  { label: "RTX 4070 / RX 7800 XT (12–16GB)", score: 1050, vramGb: 12 },
  { label: "RTX 4080 / 4090 Flagship (16GB+)", score: 1650, vramGb: 16 },
];

const RESOLUTION_SCALE: Record<ResolutionId, number> = {
  "1280x720": 1.15,
  "1366x768": 1.0,
  "1600x900": 0.78,
  "1920x1080": 0.58,
  "2560x1440": 0.36,
  "3840x2160": 0.2,
};

export function estimatePlayability(
  game: GameRecord,
  profile: SystemProfile
): PlayabilityEstimate {
  const warnings: string[] = [];
  const positives: string[] = [];

  // Exact match for the user's benchmarked HP MX110 rig at 1366x768
  const isBaselineMx110 =
    Math.abs(profile.gpuScore - 100) <= 5 &&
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

  // Scaled estimation relative to MX110 @ 1366x768
  const gpuRatio = profile.gpuScore / 100;
  const resFactor = RESOLUTION_SCALE[profile.resolution] ?? 1.0;

  // Games cap around 120–144 FPS visually for practical scoring, with realistic non-linear scaling
  let multiplier = Math.pow(gpuRatio, 0.78) * resFactor;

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

  // Old classics often hit CPU/engine caps around 60-120 FPS
  const engineCap = game.releaseYear <= 2012 ? 95 : 144;
  const rawMin = Math.round(game.mx110FpsMin * multiplier);
  const rawMax = Math.round(game.mx110FpsMax * multiplier);
  const fpsMin = Math.max(12, Math.min(engineCap, rawMin));
  const fpsMax = Math.max(fpsMin + 3, Math.min(engineCap, rawMax));
  const avg = (fpsMin + fpsMax) / 2;

  let preset = "Low";
  if (avg >= 75 || (profile.gpuScore >= 300 && avg >= 55)) {
    preset = "High–Ultra";
  } else if (avg >= 50) {
    preset = "Med–High";
  } else if (avg >= 36) {
    preset = "Low–Med";
  } else {
    preset = "Low (720p tweak)";
  }

  let tier: PlayabilityTier = "lag";
  let label = "Lag Risk";
  if (avg >= 52) {
    tier = "smooth";
    label = "Runs Great";
    positives.push(`GPU easily handles ${profile.resolution.replace("x", "×")}`);
  } else if (avg >= 40) {
    tier = "playable";
    label = "Playable";
  } else if (avg >= 28) {
    tier = "tunable";
    label = "Tunable 30+";
    warnings.push("Lower resolution or shadows for smoother pacing");
  } else {
    tier = "lag";
    label = "Lag Warning";
    warnings.push("Buy now for future rig or drop to 1280×720 Low");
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
