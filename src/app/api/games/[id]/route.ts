import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { getStoreSearchUrl } from "@/lib/stores";
import { GameRecord, LiveDeal } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Shared catalog is read-only on hosted deployments; changes are stored in your browser." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  try {
    const patch = (await req.json()) as Partial<GameRecord> & {
      manualEpicPriceInr?: number | null;
    };
    const db = await readDb();
    const idx = db.games.findIndex((g) => g.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Game not found." }, { status: 404 });
    }

    const allowed: Partial<GameRecord> = {};
    if (patch.status !== undefined) allowed.status = patch.status;
    if (patch.ownedStore !== undefined) allowed.ownedStore = patch.ownedStore;
    if (patch.whyILikeIt !== undefined) allowed.whyILikeIt = patch.whyILikeIt;
    if (patch.summary !== undefined) allowed.summary = patch.summary;
    if (patch.rating !== undefined) allowed.rating = Math.max(0, Math.min(5, Number(patch.rating)));
    if (patch.graphicsScore !== undefined) {
      allowed.graphicsScore = Math.max(1, Math.min(10, Number(patch.graphicsScore)));
    }
    if (patch.storyScore !== undefined) {
      allowed.storyScore = Math.max(1, Math.min(10, Number(patch.storyScore)));
    }
    if (patch.targetBuyPriceInr !== undefined) {
      allowed.targetBuyPriceInr =
        patch.targetBuyPriceInr === null ? undefined : Number(patch.targetBuyPriceInr);
    }
    if (patch.optimizationTip !== undefined) allowed.optimizationTip = patch.optimizationTip;
    if (patch.launchOption !== undefined) allowed.launchOption = patch.launchOption;
    if (patch.tags !== undefined && Array.isArray(patch.tags)) allowed.tags = patch.tags;
    if (patch.previouslyFreeOnEpic !== undefined) {
      allowed.previouslyFreeOnEpic = patch.previouslyFreeOnEpic;
    }

    const current = db.games[idx];
    let nextLiveDeals = current.liveDeals;
    if (patch.manualEpicPriceInr !== undefined) {
      const withoutManualEpic = current.liveDeals.filter(
        (d) => !(d.store === "epic" && (d.source === "curated" || patch.manualEpicPriceInr === null))
      );
      if (patch.manualEpicPriceInr !== null && Number.isFinite(Number(patch.manualEpicPriceInr))) {
        const priceInr = Math.max(0, Math.round(Number(patch.manualEpicPriceInr)));
        const manualDeal: LiveDeal = {
          store: "epic",
          priceInr,
          regularPriceInr: null,
          discountPercent: 0,
          isFree: priceInr === 0,
          dealUrl: getStoreSearchUrl("epic", current.title, current.steamAppId),
          source: "curated",
          checkedAt: new Date().toISOString(),
        };
        nextLiveDeals = [manualDeal, ...withoutManualEpic];
      } else {
        nextLiveDeals = withoutManualEpic;
      }
    }

    db.games[idx] = { ...current, ...allowed, liveDeals: nextLiveDeals };
    await writeDb(db);
    return NextResponse.json({ game: db.games[idx] });
  } catch {
    return NextResponse.json({ error: "Invalid patch body." }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Shared catalog is read-only on hosted deployments; changes are stored in your browser." },
      { status: 403 }
    );
  }
  const { id } = await context.params;
  const db = await readDb();
  const next = db.games.filter((g) => g.id !== id);
  if (next.length === db.games.length) {
    return NextResponse.json({ error: "Game not found." }, { status: 404 });
  }
  db.games = next;
  await writeDb(db);
  return NextResponse.json({ ok: true });
}
