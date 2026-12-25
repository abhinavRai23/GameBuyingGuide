import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { runFullDealScan } from "@/lib/scanner";

export const maxDuration = 30;

async function handleScan() {
  const db = await readDb();
  const result = await runFullDealScan(db.games);

  db.games = result.games;
  db.scan = {
    ...db.scan,
    lastScanAt: result.lastScanAt,
    freebies: result.freebies,
    hotDeals: result.hotDeals,
    sources: result.sources,
  };

  // On Vercel (read-only serverless FS), persist only when writable locally
  try {
    await writeDb(db);
  } catch {
    // Ephemeral / read-only environment — still return live scan results cleanly
  }
  return NextResponse.json({
    scan: db.scan,
    games: db.games,
  });
}

// Supports twice-daily automated cron triggers (e.g. GET /api/deals/scan?source=cron)
export async function GET() {
  return handleScan();
}

export async function POST() {
  return handleScan();
}

export async function PATCH(req: NextRequest) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Scan schedule is managed by vercel.json on hosted deployments." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as { scanFrequencyPerDay?: 1 | 2 };
    const db = await readDb();
    if (body.scanFrequencyPerDay === 1 || body.scanFrequencyPerDay === 2) {
      db.scan.scanFrequencyPerDay = body.scanFrequencyPerDay;
      await writeDb(db);
    }
    return NextResponse.json({ scan: db.scan });
  } catch {
    return NextResponse.json({ error: "Invalid scan config." }, { status: 400 });
  }
}
