"use client";

import { useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flame,
  Gift,
  RefreshCw,
  Sparkles,
  Tag,
} from "lucide-react";
import { formatInr } from "@/lib/hardware";
import { getDealInrEstimate, getStoreSearchUrl, pickBestDeal, SALE_CALENDAR_2026, STORE_META } from "@/lib/stores";
import { GameRecord, ScanState } from "@/lib/types";
import { GameCover } from "./GameCover";

interface DealsRadarViewProps {
  scan: ScanState;
  games: GameRecord[];
  scanning: boolean;
  epicGapInr: number;
  onSetEpicGapInr: (gap: number) => void;
  onRunScan: () => Promise<void>;
  onSetFrequency: (freq: 1 | 2) => Promise<void>;
  onSaveEpicPrice: (gameId: string, priceInr: number | null) => Promise<void>;
  onOpenGame: (game: GameRecord) => void;
}

export function DealsRadarView({
  scan,
  games,
  scanning,
  epicGapInr,
  onSetEpicGapInr,
  onRunScan,
  onSetFrequency,
  onSaveEpicPrice,
  onOpenGame,
}: DealsRadarViewProps) {
  const [dealFilter, setDealFilter] = useState<"all" | "under200" | "wishlist" | "epic">("all");
  const [epicDrafts, setEpicDrafts] = useState<Record<string, string>>({});

  const epicCheckList = games
    .filter(
      (g) =>
        (g.status === "wishlist" || g.previouslyFreeOnEpic || g.bestStore === "epic") &&
        g.status !== "owned" &&
        g.status !== "playing" &&
        g.status !== "completed" &&
        !g.epicModWarning
    )
    .sort((a, b) => {
      if (a.status === "wishlist" && b.status !== "wishlist") return -1;
      if (b.status === "wishlist" && a.status !== "wishlist") return 1;
      return (b.previouslyFreeOnEpic ? 1 : 0) - (a.previouslyFreeOnEpic ? 1 : 0);
    })
    .slice(0, 12);

  const matchedDealsGames = games
    .filter((g) => g.liveDeals.length > 0)
    .map((g) => {
      const best = pickBestDeal(g, epicGapInr) || g.liveDeals[0];
      const epicDeal = g.liveDeals.find((d) => d.store === "epic");
      const steamDeal = g.liveDeals.find((d) => d.store === "steam");
      const bestInr = getDealInrEstimate(best);
      return { game: g, best, epicDeal, steamDeal, bestInr };
    })
    .filter((item) => {
      if (dealFilter === "under200") return item.bestInr <= 200;
      if (dealFilter === "wishlist") return item.game.status === "wishlist";
      if (dealFilter === "epic") return Boolean(item.epicDeal || item.best.store === "epic");
      return true;
    })
    .sort((a, b) => {
      if (a.best.isFree !== b.best.isFree) return a.best.isFree ? -1 : 1;
      if (dealFilter === "under200") return a.bestInr - b.bestInr;
      if (a.game.status === "wishlist" && b.game.status !== "wishlist") return -1;
      if (b.game.status === "wishlist" && a.game.status !== "wishlist") return 1;
      if (a.best.store === "epic" && b.best.store !== "epic") return -1;
      if (b.best.store === "epic" && a.best.store !== "epic") return 1;
      return b.best.discountPercent - a.best.discountPercent || a.bestInr - b.bestInr;
    });

  const lastScanText = scan.lastScanAt
    ? new Date(scan.lastScanAt).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Never scanned yet — click Scan Now to pull live prices!";

  return (
    <div className="space-y-6">
      {/* Scanner Control Center */}
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-emerald-950/30 p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Live Multi-Store Deal Crawler
            </div>
            <h2 className="text-xl font-bold text-white">
              Deals, Freebies & Price Radar
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              Last scan: <span className="text-slate-200">{lastScanText}</span> · Scheduled:{" "}
              <span className="text-emerald-300">
                {scan.scanFrequencyPerDay === 2 ? "Twice daily (9:00 AM & 9:00 PM IST)" : "Once daily (9:00 AM IST)"}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 px-2.5 py-1 text-xs text-violet-200">
              <span>Prefer Epic gap:</span>
              <select
                value={epicGapInr}
                onChange={(e) => onSetEpicGapInr(Number(e.target.value))}
                className="bg-transparent font-semibold text-white focus:outline-none"
              >
                <option value={0} className="bg-slate-900">₹0 (Cheapest only)</option>
                <option value={10} className="bg-slate-900">≤ ₹10</option>
                <option value={20} className="bg-slate-900">≤ ₹20</option>
                <option value={50} className="bg-slate-900">≤ ₹50</option>
                <option value={100} className="bg-slate-900">≤ ₹100</option>
              </select>
            </label>

            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950/70 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => onSetFrequency(1)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition ${
                  scan.scanFrequencyPerDay === 1
                    ? "bg-slate-700 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                1× / day
              </button>
              <button
                type="button"
                onClick={() => onSetFrequency(2)}
                className={`rounded-md px-2.5 py-1.5 font-medium transition ${
                  scan.scanFrequencyPerDay === 2
                    ? "bg-emerald-500/25 text-emerald-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                2× / day
              </button>
            </div>

            <button
              type="button"
              onClick={onRunScan}
              disabled={scanning}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanning ? "animate-spin" : ""}`} />
              {scanning ? "Scanning Stores..." : "Scan Epic, Steam & GOG Now"}
            </button>
          </div>
        </div>

        {/* Per-source health pills */}
        {scan.sources.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {scan.sources.map((src) => (
              <div
                key={src.source}
                className={`flex items-start gap-2 rounded-xl border p-3 text-xs ${
                  src.ok
                    ? "border-emerald-500/25 bg-emerald-500/5 text-emerald-200"
                    : "border-amber-500/25 bg-amber-500/5 text-amber-200"
                }`}
              >
                {src.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-white">{src.label}</div>
                  <div className="mt-0.5 text-[11px] opacity-85">{src.message}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* December 2026 Winter Sale Calendar */}
      <section className="grid gap-3 md:grid-cols-3">
        {SALE_CALENDAR_2026.map((sale) => (
          <div
            key={sale.store}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${STORE_META[sale.storeId].badgeClass}`}>
                {sale.store}
              </span>
              <Calendar className="h-4 w-4 text-slate-500" />
            </div>
            <div className="mt-2.5 text-sm font-semibold text-white">{sale.dates}</div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">{sale.highlight}</p>
          </div>
        ))}
      </section>

      {/* Epic Freebies */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Gift className="h-4 w-4 text-violet-400" />
            Free Games Radar (Epic Holiday / Weekly Giveaways)
          </h3>
          <a
            href="https://store.epicgames.com/en-US/free-games"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-violet-300 hover:text-violet-200"
          >
            Open Epic Free Games <ExternalLink className="h-3 w-3" />
          </a>
        </div>

        {scan.freebies.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            No live freebies loaded yet. Click{" "}
            <strong className="text-emerald-300">Scan Epic, Steam &amp; GOG Now</strong>{" "}
            above to fetch current and upcoming giveaways directly from Epic Games Store.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {scan.freebies.map((f) => (
              <div
                key={f.id}
                className="flex flex-col overflow-hidden rounded-xl border border-violet-500/30 bg-slate-950/70"
              >
                {f.imageUrl && (
                  <div className="relative aspect-[16/9] overflow-hidden bg-slate-900">
                    <img
                      src={f.imageUrl}
                      alt={f.title}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        f.status === "active"
                          ? "bg-emerald-500 text-slate-950"
                          : "bg-slate-900/90 text-violet-200 ring-1 ring-violet-400/50"
                      }`}
                    >
                      {f.status === "active" ? "FREE NOW" : "UPCOMING"}
                    </span>
                  </div>
                )}
                <div className="flex flex-1 flex-col p-3.5">
                  <div className="text-sm font-semibold text-white">{f.title}</div>
                  <p className="mt-1 line-clamp-2 flex-1 text-xs text-slate-400">
                    {f.description}
                  </p>
                  {f.endsAt && (
                    <div className="mt-2 text-[11px] text-violet-300">
                      {f.status === "active" ? "Ends" : "Unlocks"}:{" "}
                      {new Date(f.endsAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </div>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-violet-200 ring-1 ring-violet-500/40 hover:bg-violet-500/30"
                    >
                      Claim on Epic <ExternalLink className="h-3 w-3" />
                    </a>
                    {f.matchedGameId && (
                      <button
                        type="button"
                        onClick={() => {
                          const g = games.find((x) => x.id === f.matchedGameId);
                          if (g) onOpenGame(g);
                        }}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300"
                      >
                        In Catalog!
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Dedicated Epic Games Store India Checker Hub */}
      <section className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-violet-950/35 via-slate-900/70 to-slate-900/90 p-5">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-white">
              <Sparkles className="h-4 w-4 text-violet-400" />
              Epic Games Store India — Quick Deal Checker
            </h3>
            <p className="mt-1 max-w-2xl text-xs text-slate-300/90">
              Epic&apos;s direct India store blocks automated price scraping (Cloudflare), so use these 1-click links to check live INR prices + Epic Rewards cashback. Log any Epic ₹ price below — it <strong className="text-violet-200">persists across scans</strong> and applies your <strong className="text-violet-200">≤ ₹{epicGapInr} Epic-first</strong> rule everywhere!
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://store.epicgames.com/en-IN/browse?sortBy=currentPrice&sortDir=ASC&priceTier=tierDiscouted"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-400"
            >
              Epic Sale (Low → High) <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://store.epicgames.com/en-IN/free-games"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
            >
              Free Games (IN) <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://gg.deals/deals/?store=4"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              GG.deals Epic <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        {epicCheckList.length > 0 && (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {epicCheckList.map((g) => {
              const steamDeal = g.liveDeals.find((d) => d.store === "steam" && d.priceInr !== null);
              const epicDeal = g.liveDeals.find((d) => d.store === "epic");
              const draft =
                epicDrafts[g.id] ??
                (epicDeal?.priceInr !== null && epicDeal?.priceInr !== undefined
                  ? String(epicDeal.priceInr)
                  : "");
              return (
                <div
                  key={g.id}
                  className="flex flex-col gap-2 rounded-xl border border-slate-800 bg-slate-950/65 p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenGame(g)}
                      className="truncate text-left font-semibold text-white hover:text-violet-300"
                    >
                      {g.title}
                    </button>
                    <a
                      href={getStoreSearchUrl("epic", g.title, g.steamAppId)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 rounded bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/35"
                    >
                      Epic IN <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                    <span>
                      Steam:{" "}
                      <strong className="text-sky-300">
                        {steamDeal ? formatInr(steamDeal.priceInr) : "—"}
                      </strong>
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={draft}
                        onChange={(e) =>
                          setEpicDrafts((prev) => ({ ...prev, [g.id]: e.target.value }))
                        }
                        onKeyDown={async (e) => {
                          if (e.key === "Enter" && draft !== "") {
                            await onSaveEpicPrice(g.id, Number(draft));
                          }
                        }}
                        placeholder="Epic ₹"
                        className="w-16 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={draft === ""}
                        onClick={() => onSaveEpicPrice(g.id, Number(draft))}
                        className="rounded bg-violet-500/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-violet-500 disabled:opacity-40"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Catalog Live Price Matches */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Tag className="h-4 w-4 text-emerald-400" />
            Live Scanned Prices for Your Directory ({matchedDealsGames.length} games)
          </h3>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: "all", label: "All Deals" },
                { id: "under200", label: "Under ₹200" },
                { id: "wishlist", label: "Wishlist" },
                { id: "epic", label: "Epic Deals" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDealFilter(f.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  dealFilter === f.id
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-slate-700 bg-slate-950 text-slate-300 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {matchedDealsGames.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            {dealFilter === "all"
              ? "Run a live scan to populate real-time INR Steam prices & multi-store discounts for your games."
              : "No matched deals in this filter right now. Try switching to All Deals or run a fresh scan."}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {matchedDealsGames.map(({ game, best, epicDeal, steamDeal, bestInr }) => {
              const hitTarget =
                game.targetBuyPriceInr !== undefined &&
                bestInr <= game.targetBuyPriceInr;
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onOpenGame(game)}
                  className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition hover:border-slate-600 ${
                    hitTarget
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : best.store === "epic"
                      ? "border-violet-500/35 bg-violet-500/5"
                      : "border-slate-800 bg-slate-950/60"
                  }`}
                >
                  <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-900">
                    <GameCover
                      title={game.title}
                      category={game.category}
                      steamAppId={game.steamAppId}
                      customCoverUrl={game.customCoverUrl}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white">{game.title}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-emerald-300">
                        {best.isFree
                          ? "FREE"
                          : best.priceInr !== null
                          ? formatInr(best.priceInr)
                          : `~${formatInr(bestInr)}`}
                      </span>
                      {best.discountPercent > 0 && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                          -{best.discountPercent}%
                        </span>
                      )}
                      {hitTarget && (
                        <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                          BUY NOW!
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">
                      <span className={best.store === "epic" ? "font-semibold text-violet-300" : ""}>
                        {STORE_META[best.store].shortName}
                      </span>
                      {epicDeal && steamDeal && (
                        <span>
                          {" "}· vs {best.store === "epic" ? `Steam ${formatInr(getDealInrEstimate(steamDeal))}` : `Epic ~${formatInr(getDealInrEstimate(epicDeal))}`}
                        </span>
                      )}
                      {game.status === "wishlist" ? " · Wishlist" : ""}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Multi-Store Hot Deals (CheapShark) */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="mb-3">
          <h3 className="flex items-center gap-2 text-base font-semibold text-white">
            <Flame className="h-4 w-4 text-amber-400" />
            Hot Multi-Store PC Deals (Global USD · Steam · GOG · Epic · Fanatical · Humble)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Prices below are US USD estimates converted to ~₹. <strong className="text-emerald-300">Steam India regional pricing is often much cheaper</strong> — exact India INR prices are highlighted whenever a game matches your catalog!
          </p>
        </div>

        {scan.hotDeals.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/50 p-6 text-center text-xs text-slate-400">
            Click Scan Now above to pull trending deep discounts across major PC game stores.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-4">Game</th>
                  <th className="py-2.5 pr-4">Store</th>
                  <th className="py-2.5 pr-4">Discount</th>
                  <th className="py-2.5 pr-4">India INR / Global USD</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {scan.hotDeals.slice(0, 24).map((d) => {
                  const matchedGame = d.matchedGameId
                    ? games.find((g) => g.id === d.matchedGameId)
                    : undefined;
                  const exactSteamIn = matchedGame?.liveDeals.find(
                    (ld) => ld.store === "steam" && ld.priceInr !== null
                  );
                  const actionUrl =
                    d.storeId === "steam" && d.steamAppId
                      ? `https://store.steampowered.com/app/${d.steamAppId}/`
                      : d.dealUrl;
                  return (
                    <tr key={d.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-4">
                        <div className="flex items-center gap-2.5">
                          {d.thumb && (
                            <img
                              src={d.thumb}
                              alt=""
                              className="h-8 w-16 rounded object-cover bg-slate-900"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{d.title}</div>
                            {d.metacriticScore ? (
                              <div className="text-[10px] text-slate-400">
                                Metacritic: {d.metacriticScore}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${STORE_META[d.storeId].badgeClass}`}
                        >
                          {d.storeName}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-300">
                          {d.salePriceUsd === 0 ? "FREE" : `-${d.savingsPercent}%`}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        {d.salePriceUsd === 0 ? (
                          <span className="font-semibold text-emerald-400">FREE</span>
                        ) : exactSteamIn ? (
                          <div className="flex flex-col">
                            <span className="font-bold text-emerald-300">
                              Steam IN: {formatInr(exactSteamIn.priceInr)} (-{exactSteamIn.discountPercent}%)
                            </span>
                            <span className="text-[10px] text-slate-400 line-through">
                              US: ~{formatInr(d.approxSaleInr)} (${d.salePriceUsd.toFixed(2)})
                            </span>
                          </div>
                        ) : (
                          <div className="font-semibold text-white">
                            ~{formatInr(d.approxSaleInr)}{" "}
                            <span className="font-normal text-slate-400">
                              (${d.salePriceUsd.toFixed(2)} US)
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {matchedGame && (
                            <button
                              type="button"
                              onClick={() => onOpenGame(matchedGame)}
                              className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
                            >
                              In Catalog
                            </button>
                          )}
                          <a
                            href={actionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
                          >
                            View Deal <ExternalLink className="h-3 w-3" />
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
      </section>
    </div>
  );
}
