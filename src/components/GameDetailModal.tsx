"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  ExternalLink,
  HardDrive,
  Heart,
  Library,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Wrench,
} from "lucide-react";
import { formatInr, formatResolution } from "@/lib/hardware";
import { computeGameScores } from "@/lib/scoring";
import { getDealInrEstimate, getStoreSearchUrl, pickBestDeal, STORE_META } from "@/lib/stores";
import {
  GameRecord,
  OwnershipStatus,
  PlayabilityEstimate,
  StoreId,
  SystemProfile,
} from "@/lib/types";
import { GameCover } from "./GameCover";
import { ModalDialog } from "./ModalDialog";

interface GameDetailModalProps {
  game: GameRecord | null;
  estimate: PlayabilityEstimate | null;
  profile: SystemProfile;
  epicGapInr?: number;
  onClose: () => void;
  onSavePatch: (id: string, patch: Partial<GameRecord> & { manualEpicPriceInr?: number | null }) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

const TOP_STATUS_OPTIONS: Array<{ id: "none" | "wishlist" | "owned"; label: string }> = [
  { id: "none", label: "Not Tracked" },
  { id: "wishlist", label: "Wishlist" },
  { id: "owned", label: "Owned" },
];

const OWNED_PROGRESS_OPTIONS: Array<{ id: "owned" | "playing" | "completed"; label: string }> = [
  { id: "owned", label: "Backlog" },
  { id: "playing", label: "Playing" },
  { id: "completed", label: "Completed" },
];

const TIER_STYLES = {
  smooth: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
  playable: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  tunable: "border-amber-500/40 bg-amber-500/10 text-amber-300",
  lag: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

export function GameDetailModal({
  game,
  estimate,
  profile,
  epicGapInr = 20,
  onClose,
  onSavePatch,
  onDelete,
}: GameDetailModalProps) {
  const [whyILikeIt, setWhyILikeIt] = useState("");
  const [optimizationTip, setOptimizationTip] = useState("");
  const [targetBuyPrice, setTargetBuyPrice] = useState("");
  const [rating, setRating] = useState(0);
  const [graphicsScoreInput, setGraphicsScoreInput] = useState("");
  const [storyScoreInput, setStoryScoreInput] = useState("");
  const [epicPriceInput, setEpicPriceInput] = useState("");
  const [savingEpicPrice, setSavingEpicPrice] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedLaunch, setCopiedLaunch] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (!game) return;
    setWhyILikeIt(game.whyILikeIt || "");
    setOptimizationTip(game.optimizationTip || "");
    setTargetBuyPrice(game.targetBuyPriceInr ? String(game.targetBuyPriceInr) : "");
    setRating(game.rating || 0);
    setGraphicsScoreInput(game.graphicsScore ? String(game.graphicsScore) : "");
    setStoryScoreInput(game.storyScore ? String(game.storyScore) : "");
    const existingEpic = game.liveDeals.find((d) => d.store === "epic" && d.priceInr !== null);
    setEpicPriceInput(existingEpic && existingEpic.priceInr !== null ? String(existingEpic.priceInr) : "");
    setSavedFlag(false);
    setConfirmRemove(false);
  }, [game]);

  if (!game || !estimate) return null;

  const scores = computeGameScores(game, estimate, epicGapInr);
  const liveBestDeal = pickBestDeal(game, epicGapInr);

  const handleSaveNotes = async () => {
    setSaving(true);
    try {
      const patch: Partial<GameRecord> = {
        whyILikeIt,
        optimizationTip,
        rating,
        targetBuyPriceInr: targetBuyPrice ? Number(targetBuyPrice) : undefined,
      };
      if (graphicsScoreInput !== "") patch.graphicsScore = Number(graphicsScoreInput);
      if (storyScoreInput !== "") patch.storyScore = Number(storyScoreInput);
      await onSavePatch(game.id, patch);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (status: OwnershipStatus) => {
    await onSavePatch(game.id, {
      status,
      ownedStore:
        status === "owned" || status === "playing" || status === "completed"
          ? game.ownedStore || game.bestStore
          : undefined,
    });
  };

  const handleCopyLaunch = async () => {
    if (!game.launchOption) return;
    await navigator.clipboard?.writeText(game.launchOption);
    setCopiedLaunch(true);
    setTimeout(() => setCopiedLaunch(false), 1500);
  };

  return (
    <ModalDialog
      open={Boolean(game)}
      onClose={onClose}
      titleId={`game-modal-${game.id}`}
      title={game.title}
      subtitle={`${game.category} · ${game.releaseYear} · ~${game.sizeGb} GB`}
      maxWidthClass="max-w-3xl"
    >
      <div className="space-y-6">
        {/* Hero Artwork & Quick Facts */}
        <div className="grid gap-5 sm:grid-cols-[1.15fr_1fr]">
          <div className="relative aspect-[460/215] overflow-hidden rounded-xl border border-slate-700/60 bg-slate-900 sm:aspect-auto sm:min-h-[190px]">
            <GameCover
              title={game.title}
              category={game.category}
              steamAppId={game.steamAppId}
              customCoverUrl={game.customCoverUrl}
            />
            {liveBestDeal?.isFree && (
              <span className="absolute left-3 top-3 rounded-full bg-emerald-500 px-3 py-1 text-xs font-bold text-slate-950 shadow">
                FREE NOW ON {STORE_META[liveBestDeal.store].shortName.toUpperCase()}
              </span>
            )}
          </div>

          <div className="flex flex-col justify-between gap-3">
            <p className="text-sm leading-relaxed text-slate-300">{game.summary}</p>

            {/* Quick specs row */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className={`rounded-xl border p-3 ${TIER_STYLES[estimate.tier]}`}>
                <div className="flex items-center gap-1.5 font-medium opacity-85">
                  <Cpu className="h-3.5 w-3.5" />
                  On Your PC
                </div>
                <div className="mt-1 text-base font-bold text-white">
                  {estimate.fpsMin === estimate.fpsMax
                    ? `~${estimate.fpsMax} FPS`
                    : `~${estimate.fpsMin}–${estimate.fpsMax} FPS`}
                </div>
                <div className="mt-0.5 opacity-90">
                  {formatResolution(estimate.resolution)} · {estimate.preset}
                </div>
              </div>

              <div className="rounded-xl border border-slate-700/60 bg-slate-800/50 p-3 text-slate-200">
                <div className="flex items-center gap-1.5 font-medium text-slate-400">
                  <Tag className="h-3.5 w-3.5" />
                  {liveBestDeal ? "Live Deal" : "Expected Sale"}
                </div>
                <div className="mt-1 text-base font-bold text-white">
                  {liveBestDeal ? (
                    liveBestDeal.isFree ? (
                      <span className="text-emerald-400">FREE</span>
                    ) : liveBestDeal.priceInr !== null ? (
                      formatInr(liveBestDeal.priceInr)
                    ) : (
                      `~${formatInr(getDealInrEstimate(liveBestDeal))}`
                    )
                  ) : (
                    `${formatInr(game.expectedSaleInrMin)}–${formatInr(game.expectedSaleInrMax)}`
                  )}
                </div>
                <div className="mt-0.5 text-slate-400">
                  Best: {STORE_META[liveBestDeal?.store || game.bestStore].shortName}
                  {liveBestDeal && liveBestDeal.discountPercent > 0
                    ? ` · -${liveBestDeal.discountPercent}%`
                    : ""}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2026 Multi-Criteria Breakdown */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3">
            <div className="text-[11px] font-medium text-emerald-300/90">Smart Score</div>
            <div className="mt-0.5 text-xl font-bold text-white">
              {scores.overallScore}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
            <div className="text-[10px] text-emerald-200/80">For {profile.name}</div>
          </div>

          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
            <div className="text-[11px] font-medium text-sky-300/90">Graphics (2026)</div>
            <div className="mt-0.5 text-xl font-bold text-white">
              {scores.graphicsScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 10</span>
            </div>
            <div className="text-[10px] text-sky-200/80">{scores.visualLabel}</div>
          </div>

          <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-3">
            <div className="text-[11px] font-medium text-violet-300/90">Story &amp; Impact</div>
            <div className="mt-0.5 text-xl font-bold text-white">
              {scores.storyScore.toFixed(1)}
              <span className="text-xs font-normal text-slate-400"> / 10</span>
            </div>
            <div className="text-[10px] text-violet-200/80">Narrative weight</div>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
            <div className="text-[11px] font-medium text-amber-300/90">Deal Value</div>
            <div className="mt-0.5 text-xl font-bold text-white">
              {scores.valueScore}
              <span className="text-xs font-normal text-slate-400"> / 100</span>
            </div>
            <div className="text-[10px] text-amber-200/80">Score vs. INR price</div>
          </div>
        </div>

        {/* Helpful Alerts */}
        {(game.previouslyFreeOnEpic || game.epicModWarning) && (
          <div className="space-y-2">
            {game.previouslyFreeOnEpic && (
              <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/35 bg-violet-500/10 p-3 text-xs text-violet-200">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                <div>
                  <span className="font-semibold">Check your Epic Games library first!</span>{" "}
                  Epic previously gave this title (or its collection) away for free.
                </div>
              </div>
            )}
            {game.epicModWarning && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div>{game.epicModWarning}</div>
              </div>
            )}
          </div>
        )}

        {/* Ownership Status & Store Picker */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Library className="h-4 w-4 text-emerald-400" />
              Library & Wishlist Status
            </h2>
            <span className="flex items-center gap-1 text-xs text-slate-400">
              <HardDrive className="h-3.5 w-3.5" />
              {game.sizeGb} GB SSD install
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {TOP_STATUS_OPTIONS.map((opt) => {
              const isOwnedState =
                game.status === "owned" ||
                game.status === "playing" ||
                game.status === "completed";
              const active = opt.id === "owned" ? isOwnedState : game.status === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (opt.id === "owned" && isOwnedState) return;
                    handleStatusChange(opt.id);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? opt.id === "wishlist"
                        ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                        : opt.id === "owned"
                        ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                        : "border-slate-500 bg-slate-700 text-white"
                      : "border-slate-700/80 bg-slate-800/60 text-slate-300 hover:border-slate-600 hover:text-white"
                  }`}
                >
                  {opt.id === "wishlist" && <Heart className="h-3.5 w-3.5" />}
                  {active && opt.id !== "wishlist" && <Check className="h-3.5 w-3.5" />}
                  {opt.label}
                </button>
              );
            })}
          </div>

          {(game.status === "owned" ||
            game.status === "playing" ||
            game.status === "completed") && (
            <div className="mt-3 space-y-2.5 border-t border-slate-800/80 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-16 text-xs text-slate-400">Progress:</span>
                {OWNED_PROGRESS_OPTIONS.map((prog) => {
                  const active = game.status === prog.id;
                  return (
                    <button
                      key={prog.id}
                      type="button"
                      onClick={() => handleStatusChange(prog.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                        active
                          ? prog.id === "playing"
                            ? "border-sky-400/60 bg-sky-500/20 text-sky-200"
                            : prog.id === "completed"
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                            : "border-slate-400/60 bg-slate-700 text-white"
                          : "border-slate-700 bg-slate-800/40 text-slate-400 hover:text-white"
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      {prog.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="w-16 text-xs text-slate-400">Owned on:</span>
                {(["steam", "epic", "gog", "ubisoft", "other"] as StoreId[]).map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => onSavePatch(game.id, { ownedStore: sid })}
                    className={`rounded-md border px-2.5 py-1 text-xs transition ${
                      game.ownedStore === sid
                        ? STORE_META[sid].badgeClass
                        : "border-slate-700 bg-slate-800/40 text-slate-400 hover:text-white"
                    }`}
                  >
                    {STORE_META[sid].shortName}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Hardware Breakdown & Launch Tweaks */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
            <Wrench className="h-4 w-4 text-sky-400" />
            PC Compatibility Breakdown ({profile.name})
          </h2>

          {estimate.resolutionBreakdown && estimate.resolutionBreakdown.length > 0 && (
            <div className="mb-3 grid grid-cols-3 gap-2">
              {estimate.resolutionBreakdown.map((r) => {
                const isSelected = r.resolution === profile.resolution;
                return (
                  <div
                    key={r.resolution}
                    className={`rounded-lg border p-2.5 text-xs ${
                      isSelected
                        ? "border-emerald-500/50 bg-emerald-500/10"
                        : "border-slate-800 bg-slate-950/60"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-white">{r.label}</span>
                      {isSelected && (
                        <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                          Active
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 text-sm font-bold ${
                        r.tier === "smooth"
                          ? "text-emerald-300"
                          : r.tier === "playable"
                          ? "text-sky-300"
                          : r.tier === "tunable"
                          ? "text-amber-300"
                          : "text-rose-300"
                      }`}
                    >
                      {r.fpsMin === r.fpsMax
                        ? `~${r.fpsMax} FPS`
                        : `${r.fpsMin}–${r.fpsMax} FPS`}
                    </div>
                    <div className="text-[10px] text-slate-400">{r.preset}</div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-1.5 text-xs">
            {estimate.positives.map((p, i) => (
              <div key={i} className="flex items-center gap-2 text-emerald-300/90">
                <Check className="h-3.5 w-3.5 shrink-0" />
                {p}
              </div>
            ))}
            {estimate.warnings.map((w, i) => (
              <div key={i} className="flex items-center gap-2 text-amber-300/90">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {w}
              </div>
            ))}
          </div>

          {game.launchOption && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs">
              <div className="truncate font-mono text-sky-300">
                Launch option: <span className="text-white">{game.launchOption}</span>
              </div>
              <button
                type="button"
                onClick={handleCopyLaunch}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-700"
              >
                {copiedLaunch ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copiedLaunch ? "Copied" : "Copy"}
              </button>
            </div>
          )}
        </div>

        {/* Store Links & Quick Epic India INR Logger */}
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Check Prices & Store Pages
          </h2>
          <div className="flex flex-wrap gap-2">
            {(["steam", "epic", "gog", "ubisoft"] as StoreId[]).map((sid) => {
              const live = game.liveDeals.find((d) => d.store === sid);
              const href = live?.dealUrl || getStoreSearchUrl(sid, game.title, game.steamAppId);
              return (
                <a
                  key={sid}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition hover:brightness-115 ${STORE_META[sid].badgeClass}`}
                >
                  {STORE_META[sid].name}
                  {live && (
                    <span className="font-bold text-white">
                      {live.isFree
                        ? "FREE"
                        : live.priceInr !== null
                        ? formatInr(live.priceInr)
                        : `~${formatInr(getDealInrEstimate(live))}`}
                    </span>
                  )}
                  <ExternalLink className="h-3 w-3 opacity-80" />
                </a>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/5 px-3 py-2.5 text-xs">
            <span className="text-violet-200">
              Log Epic India price (₹) to compare against Steam:
            </span>
            <input
              type="number"
              min={0}
              value={epicPriceInput}
              onChange={(e) => setEpicPriceInput(e.target.value)}
              placeholder="e.g. 99"
              className="w-24 rounded-lg border border-violet-500/40 bg-slate-950 px-2.5 py-1 text-xs text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={savingEpicPrice || epicPriceInput === ""}
              onClick={async () => {
                setSavingEpicPrice(true);
                try {
                  await onSavePatch(game.id, {
                    manualEpicPriceInr: Number(epicPriceInput),
                  });
                } finally {
                  setSavingEpicPrice(false);
                }
              }}
              className="rounded-lg bg-violet-500 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
            >
              {savingEpicPrice ? "Saving..." : "Save Epic ₹"}
            </button>
            {game.liveDeals.some((d) => d.store === "epic" && d.source === "curated") && (
              <button
                type="button"
                onClick={async () => {
                  setEpicPriceInput("");
                  await onSavePatch(game.id, { manualEpicPriceInr: null });
                }}
                className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-700"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Editable Personal Notes */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">
              My Notes — What I Like & Settings
            </h2>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`Rate ${star} stars`}
                  className="p-0.5 transition hover:scale-110"
                >
                  <Star
                    className={`h-4 w-4 ${
                      star <= rating
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-600"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs text-slate-400">Why I want / like this game</label>
            <textarea
              value={whyILikeIt}
              onChange={(e) => setWhyILikeIt(e.target.value)}
              rows={3}
              placeholder="e.g., Awesome sniping, twist story, great stealth sandbox..."
              className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Optimization / graphics tweak note</label>
              <input
                type="text"
                value={optimizationTip}
                onChange={(e) => setOptimizationTip(e.target.value)}
                placeholder="e.g., DX11, Volumetric Fog Off, CAS.fx 0.55"
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">Target buy alert price (INR ₹)</label>
              <input
                type="number"
                min={0}
                value={targetBuyPrice}
                onChange={(e) => setTargetBuyPrice(e.target.value)}
                placeholder="e.g., 199"
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">
                Graphics in 2026 (1–10 · default {scores.graphicsScore.toFixed(1)})
              </label>
              <input
                type="number"
                min={1}
                max={10}
                step={0.1}
                value={graphicsScoreInput}
                onChange={(e) => setGraphicsScoreInput(e.target.value)}
                placeholder={scores.graphicsScore.toFixed(1)}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500/60 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400">
                Story score (1–10 · default {scores.storyScore.toFixed(1)})
              </label>
              <input
                type="number"
                min={1}
                max={10}
                step={0.1}
                value={storyScoreInput}
                onChange={(e) => setStoryScoreInput(e.target.value)}
                placeholder={scores.storyScore.toFixed(1)}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-violet-500/60 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {onDelete ? (
              confirmRemove ? (
                <div className="inline-flex items-center gap-2">
                  <span className="text-xs text-rose-300">Remove from catalog?</span>
                  <button
                    type="button"
                    disabled={removing}
                    onClick={async () => {
                      setRemoving(true);
                      try {
                        await onDelete(game.id);
                        onClose();
                      } finally {
                        setRemoving(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-400 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {removing ? "Removing..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-700 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmRemove(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove from Catalog
                </button>
              )
            ) : (
              <div />
            )}

            <button
              type="button"
              disabled={saving}
              onClick={handleSaveNotes}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {savedFlag ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  Saved!
                </>
              ) : saving ? (
                "Saving..."
              ) : (
                "Save Notes & Target"
              )}
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
