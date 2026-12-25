"use client";

import { useState } from "react";
import { AlertCircle, Loader2, Plus, Search } from "lucide-react";
import { GameCategory, GameRecord, OwnershipStatus, StoreId } from "@/lib/types";
import { ModalDialog } from "./ModalDialog";

interface AddGameModalProps {
  open: boolean;
  onClose: () => void;
  existingGames: GameRecord[];
  onOpenExisting: (id: string) => void;
  onCreate: (payload: Partial<GameRecord>) => Promise<string | null>;
}

function normalizeBaseTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/™|®|:|-|–|—|'|’/g, " ")
    .replace(
      /\b(the|edition|definitive|remastered|goty|game of the year|director s cut|classic|redux|dx11|special|original|uhd|enhanced|legacy|story mode|complete|ultimate|anniversary|deathinitive|20 year celebration)\b/g,
      " "
    )
    .replace(/\s+/g, " ")
    .trim();
}

const CATEGORIES: GameCategory[] = [
  "Stealth & Tactical Assassination",
  "Sniper & Tactical Squad Shooters",
  "Story-Driven FPS & TPS",
  "Open-World Action & Exploration",
  "Action-Adventure & RPG Classics",
];

interface LookupResult {
  steamAppId: number;
  title: string;
  image?: string;
  priceInr?: number | null;
}

export function AddGameModal({
  open,
  onClose,
  existingGames,
  onOpenExisting,
  onCreate,
}: AddGameModalProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GameCategory>("Stealth & Tactical Assassination");
  const [releaseYear, setReleaseYear] = useState("2018");
  const [steamAppId, setSteamAppId] = useState("");
  const [sizeGb, setSizeGb] = useState("20");
  const [mx110FpsMin, setMx110FpsMin] = useState("35");
  const [mx110FpsMax, setMx110FpsMax] = useState("45");
  const [mx110Preset, setMx110Preset] = useState("Low–Med");
  const [minRamGb, setMinRamGb] = useState(8);
  const [minVramGb, setMinVramGb] = useState(2);
  const [targetGpuScore, setTargetGpuScore] = useState(100);
  const [bestStore, setBestStore] = useState<StoreId>("steam");
  const [expectedSaleInrMin, setExpectedSaleInrMin] = useState("199");
  const [expectedSaleInrMax, setExpectedSaleInrMax] = useState("399");
  const [status, setStatus] = useState<OwnershipStatus>("wishlist");
  const [summary, setSummary] = useState("");
  const [whyILikeIt, setWhyILikeIt] = useState("");
  const [optimizationTip, setOptimizationTip] = useState("");
  const [previouslyFreeOnEpic, setPreviouslyFreeOnEpic] = useState(false);

  const [lookupQuery, setLookupQuery] = useState("");
  const [lookupResults, setLookupResults] = useState<LookupResult[]>([]);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const findExistingMatch = (candidateTitle: string, appId?: number) => {
    const base = normalizeBaseTitle(candidateTitle);
    return existingGames.find(
      (g) =>
        (appId && g.steamAppId === appId) ||
        (base.length >= 4 && normalizeBaseTitle(g.title) === base)
    );
  };

  const handleSteamSearch = async () => {
    const q = lookupQuery.trim();
    if (q.length < 2) {
      setLookupError("Please enter at least 2 characters to search Steam.");
      setLookupResults([]);
      setLookupAttempted(false);
      return;
    }
    setSearching(true);
    setLookupError(null);
    setLookupAttempted(true);
    try {
      const res = await fetch(`/api/steam/lookup?q=${encodeURIComponent(q)}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setLookupResults([]);
        setLookupError(data?.error || `Steam lookup failed (HTTP ${res.status}).`);
        return;
      }
      setLookupResults(data.items || []);
    } catch {
      setLookupResults([]);
      setLookupError("Could not reach the local Steam lookup endpoint.");
    } finally {
      setSearching(false);
    }
  };

  const handlePickSteamItem = async (item: LookupResult) => {
    setTitle(item.title);
    setSteamAppId(String(item.steamAppId));
    setLookupResults([]);
    setLookupError(null);
    setLookupAttempted(false);
    if (item.priceInr) {
      setExpectedSaleInrMax(String(item.priceInr));
    }
    try {
      const res = await fetch(`/api/steam/lookup?appId=${item.steamAppId}`);
      if (res.ok) {
        const details = await res.json();
        if (details.summary) setSummary(details.summary);
        if (details.releaseYear) setReleaseYear(String(details.releaseYear));
        if (details.sizeGb) setSizeGb(String(details.sizeGb));
        if (details.mx110FpsMin) setMx110FpsMin(String(details.mx110FpsMin));
        if (details.mx110FpsMax) setMx110FpsMax(String(details.mx110FpsMax));
        if (details.mx110Preset) setMx110Preset(String(details.mx110Preset));
        if (details.minRamGb) setMinRamGb(Number(details.minRamGb));
        if (details.minVramGb) setMinVramGb(Number(details.minVramGb));
        if (details.targetGpuScore) setTargetGpuScore(Number(details.targetGpuScore));
      }
    } catch {
      // Optional auto-fill
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const errorMsg = await onCreate({
        title: title.trim(),
        category,
        releaseYear: Number(releaseYear) || 2020,
        steamAppId: steamAppId ? Number(steamAppId) : undefined,
        sizeGb: Number(sizeGb) || 15,
        mx110FpsMin: Number(mx110FpsMin) || 30,
        mx110FpsMax: Number(mx110FpsMax) || 45,
        mx110Res: "1366×768",
        mx110Preset,
        minRamGb,
        minVramGb,
        targetGpuScore,
        bestStore,
        expectedSaleInrMin: Number(expectedSaleInrMin) || 199,
        expectedSaleInrMax: Number(expectedSaleInrMax) || 399,
        status,
        summary,
        whyILikeIt,
        optimizationTip,
        previouslyFreeOnEpic,
      });
      if (errorMsg) {
        setSubmitError(errorMsg);
        return;
      }
      setTitle("");
      setSteamAppId("");
      setSummary("");
      setWhyILikeIt("");
      setOptimizationTip("");
      setLookupQuery("");
      setLookupResults([]);
      setLookupError(null);
      setLookupAttempted(false);
      setSubmitError(null);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      titleId="add-game-dialog-title"
      title="Add a Game to GameBuyGuide"
      subtitle="Search Steam to auto-fill cover art, summary & App ID, or enter any PC game manually."
      maxWidthClass="max-w-2xl"
    >
      <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5">
        <label className="mb-1.5 block text-xs font-medium text-slate-300">
          Quick Steam Lookup (auto-fills cover art & description)
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSteamSearch();
              }
            }}
            placeholder="e.g., Control, Witcher 3, Cyberpunk 2077..."
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSteamSearch}
            disabled={searching}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/20 px-3.5 py-2 text-xs font-semibold text-sky-200 ring-1 ring-sky-500/40 transition hover:bg-sky-500/30"
          >
            {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5" />}
            Lookup
          </button>
        </div>
        {lookupError && (
          <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
            <span>{lookupError}</span>
          </div>
        )}
        {!searching && !lookupError && lookupAttempted && lookupResults.length === 0 && (
          <p className="mt-2.5 text-xs text-slate-400">
            No Steam games matched &ldquo;{lookupQuery.trim()}&rdquo;. Try a shorter title or enter the game manually below.
          </p>
        )}
        {lookupResults.length > 0 && (
          <div className="mt-2.5 max-h-48 space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/90 p-1.5">
            {lookupResults.map((item) => {
              const existing = findExistingMatch(item.title, item.steamAppId);
              return (
                <button
                  key={item.steamAppId}
                  type="button"
                  onClick={() => {
                    if (existing) {
                      onClose();
                      onOpenExisting(existing.id);
                    } else {
                      handlePickSteamItem(item);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                    existing
                      ? "bg-emerald-500/10 hover:bg-emerald-500/20"
                      : "hover:bg-slate-800"
                  }`}
                >
                  {item.image && (
                    <img
                      src={item.image}
                      alt=""
                      className="h-8 w-16 rounded object-cover"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-white">{item.title}</div>
                    <div className="text-[11px] text-slate-400">
                      App ID: {item.steamAppId}
                      {item.priceInr ? ` · ₹${item.priceInr}` : ""}
                      {existing && existing.title !== item.title
                        ? ` · Matches "${existing.title}"`
                        : ""}
                    </div>
                  </div>
                  {existing && (
                    <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                      In Catalog · Open
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {submitError && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{submitError}</span>
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs text-slate-400">Game Title *</label>
            <input
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Control Ultimate Edition"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as GameCategory)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OwnershipStatus)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="wishlist">Wishlist</option>
              <option value="owned">Owned — Backlog</option>
              <option value="playing">Owned — Playing</option>
              <option value="completed">Owned — Completed</option>
              <option value="none">Catalog Only</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Steam App ID (optional)</label>
            <input
              value={steamAppId}
              onChange={(e) => setSteamAppId(e.target.value)}
              placeholder="e.g., 870780"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Year</label>
              <input
                type="number"
                value={releaseYear}
                onChange={(e) => setReleaseYear(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Size (GB)</label>
              <input
                type="number"
                value={sizeGb}
                onChange={(e) => setSizeGb(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">MX110 FPS Min</label>
              <input
                type="number"
                value={mx110FpsMin}
                onChange={(e) => setMx110FpsMin(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">MX110 FPS Max</label>
              <input
                type="number"
                value={mx110FpsMax}
                onChange={(e) => setMx110FpsMax(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">MX110 Preset</label>
            <input
              value={mx110Preset}
              onChange={(e) => setMx110Preset(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs text-slate-400">Best Store</label>
            <select
              value={bestStore}
              onChange={(e) => setBestStore(e.target.value as StoreId)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
            >
              <option value="steam">Steam</option>
              <option value="epic">Epic Games Store</option>
              <option value="gog">GOG.com</option>
              <option value="ubisoft">Ubisoft Store</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs text-slate-400">Sale Min (₹)</label>
              <input
                type="number"
                value={expectedSaleInrMin}
                onChange={(e) => setExpectedSaleInrMin(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Sale Max (₹)</label>
              <input
                type="number"
                value={expectedSaleInrMax}
                onChange={(e) => setExpectedSaleInrMax(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">What it&apos;s about</label>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief story/gameplay description..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs text-slate-400">What I like about it</label>
          <textarea
            rows={2}
            value={whyILikeIt}
            onChange={(e) => setWhyILikeIt(e.target.value)}
            placeholder="e.g., Grab during Epic Holiday sale or save for future GPU..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={previouslyFreeOnEpic}
            onChange={(e) => setPreviouslyFreeOnEpic(e.target.checked)}
            className="rounded border-slate-600 bg-slate-900 text-violet-500 focus:ring-violet-500"
          />
          Previously free on Epic Games Store (remind me to check library)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {submitting ? "Adding..." : "Add to Directory"}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
