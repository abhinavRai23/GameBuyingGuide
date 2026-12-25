"use client";

import { useState } from "react";
import { Crosshair, Compass, EyeOff, Flame, Sword } from "lucide-react";
import { getSteamCoverUrl } from "@/lib/stores";
import { GameCategory } from "@/lib/types";

interface GameCoverProps {
  title: string;
  category: GameCategory;
  steamAppId?: number;
  customCoverUrl?: string;
  className?: string;
}

const CATEGORY_VISUALS: Record<
  GameCategory,
  { gradient: string; Icon: typeof Crosshair }
> = {
  "Stealth & Tactical Assassination": {
    gradient: "from-slate-900 via-indigo-950 to-emerald-950",
    Icon: EyeOff,
  },
  "Sniper & Tactical Squad Shooters": {
    gradient: "from-slate-900 via-zinc-900 to-amber-950",
    Icon: Crosshair,
  },
  "Story-Driven FPS & TPS": {
    gradient: "from-slate-900 via-sky-950 to-indigo-950",
    Icon: Flame,
  },
  "Open-World Action & Exploration": {
    gradient: "from-slate-900 via-teal-950 to-cyan-950",
    Icon: Compass,
  },
  "Action-Adventure & RPG Classics": {
    gradient: "from-slate-900 via-purple-950 to-rose-950",
    Icon: Sword,
  },
};

export function GameCover({
  title,
  category,
  steamAppId,
  customCoverUrl,
  className = "",
}: GameCoverProps) {
  const src = getSteamCoverUrl(steamAppId, customCoverUrl);
  const [failed, setFailed] = useState(false);
  const visual = CATEGORY_VISUALS[category] || CATEGORY_VISUALS["Story-Driven FPS & TPS"];
  const Icon = visual.Icon;

  if (!src || failed) {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-4 text-center transition-[filter] duration-200 ease-out ${visual.gradient} ${className}`}
      >
        <div className="mb-2 rounded-full border border-white/15 bg-white/5 p-3">
          <Icon className="h-6 w-6 text-slate-200/80" />
        </div>
        <p className="line-clamp-2 text-xs font-semibold tracking-wide text-slate-200/90">
          {title}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${title} cover art`}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`block h-full w-full object-cover transition-[filter] duration-200 ease-out ${className}`}
    />
  );
}
