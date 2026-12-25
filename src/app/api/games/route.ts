import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { GameRecord } from "@/lib/types";

export async function GET() {
  const db = await readDb();
  return NextResponse.json({ games: db.games });
}

export async function POST(req: NextRequest) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Shared catalog is read-only on hosted deployments; changes are stored in your browser." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as Partial<GameRecord>;
    if (!body.title || !body.category) {
      return NextResponse.json(
        { error: "Title and category are required." },
        { status: 400 }
      );
    }

    const db = await readDb();
    const normTitle = (s: string) =>
      s
        .toLowerCase()
        .replace(/™|®|:|-|–|—|'|’/g, " ")
        .replace(/[^a-z0-9]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    const incomingTitle = normTitle(body.title);
    const incomingAppId = body.steamAppId ? Number(body.steamAppId) : undefined;
    const duplicate = db.games.find(
      (g) =>
        (incomingAppId && g.steamAppId === incomingAppId) ||
        normTitle(g.title) === incomingTitle
    );
    if (duplicate) {
      return NextResponse.json(
        { error: `"${duplicate.title}" is already in your catalog.` },
        { status: 409 }
      );
    }

    const slug = body.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const id = `${slug}-${Date.now().toString(36).slice(-4)}`;

    const newGame: GameRecord = {
      id,
      title: body.title.trim(),
      category: body.category,
      releaseYear: Number(body.releaseYear) || 2020,
      steamAppId: body.steamAppId ? Number(body.steamAppId) : undefined,
      customCoverUrl: body.customCoverUrl?.trim() || undefined,
      sizeGb: Number(body.sizeGb) || 15,
      mx110FpsMin: Number(body.mx110FpsMin) || 30,
      mx110FpsMax: Number(body.mx110FpsMax) || 45,
      mx110Res: body.mx110Res || "1366×768",
      mx110Preset: body.mx110Preset || "Low–Med",
      optimizationTip: body.optimizationTip?.trim() || undefined,
      launchOption: body.launchOption?.trim() || undefined,
      minRamGb: Number(body.minRamGb) || 8,
      minVramGb: Number(body.minVramGb) || 2,
      targetGpuScore: Number(body.targetGpuScore) || 100,
      bestStore: body.bestStore || "steam",
      expectedSaleInrMin: Number(body.expectedSaleInrMin) || 199,
      expectedSaleInrMax: Number(body.expectedSaleInrMax) || 399,
      previouslyFreeOnEpic: Boolean(body.previouslyFreeOnEpic),
      summary: body.summary?.trim() || "Added to your personal GameBuyGuide directory.",
      whyILikeIt: body.whyILikeIt?.trim() || "",
      tags: Array.isArray(body.tags)
        ? body.tags.filter(Boolean).map((t) => String(t).trim())
        : [],
      rating: Number(body.rating) || 0,
      status: body.status || "wishlist",
      ownedStore: body.ownedStore,
      targetBuyPriceInr: body.targetBuyPriceInr ? Number(body.targetBuyPriceInr) : undefined,
      liveDeals: [],
      isCustom: true,
    };

    db.games.unshift(newGame);
    await writeDb(db);
    return NextResponse.json({ game: newGame }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
