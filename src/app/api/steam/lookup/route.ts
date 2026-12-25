import { NextRequest, NextResponse } from "next/server";

const STEAM_HEADERS = {
  "User-Agent": "GameBuyGuide/1.0 (+local-portal)",
  Accept: "application/json",
};

function stripHtml(text?: string): string {
  if (!text) return "";
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function parsePcRequirements(minHtml?: string, recHtml?: string, releaseYear?: number) {
  const minText = stripHtml(minHtml);
  const recText = stripHtml(recHtml);
  const combined = `${minText} ${recText}`.toLowerCase();

  // Extract storage GB (prefer largest realistic GB mention in minimum)
  let sizeGb: number | undefined;
  const storageMatch =
    minText.match(/(?:storage|hard drive|disk space)[^0-9]{0,25}(\d+(?:\.\d+)?)\s*(gb|mb)/i) ||
    recText.match(/(?:storage|hard drive|disk space)[^0-9]{0,25}(\d+(?:\.\d+)?)\s*(gb|mb)/i);
  if (storageMatch) {
    const val = Number(storageMatch[1]);
    sizeGb = storageMatch[2].toLowerCase() === "mb" ? Math.max(1, Math.round(val / 1024)) : Math.round(val);
  }

  // Extract minimum RAM GB
  let minRamGb = 8;
  const ramMatch = minText.match(/memory[^0-9]{0,20}(\d+)\s*gb/i);
  if (ramMatch) {
    minRamGb = Math.max(2, Math.min(32, Number(ramMatch[1])));
  }

  // Extract minimum VRAM GB from GPU hints
  let minVramGb = 2;
  const vramMatch = minText.match(/(\d+)\s*gb\s*(?:vram|video|ddr|gddr)/i);
  if (vramMatch) {
    minVramGb = Math.max(1, Math.min(16, Number(vramMatch[1])));
  } else if (/(rtx\s*20|rtx\s*30|rtx\s*40|rx\s*66|rx\s*67|rx\s*68|rx\s*7)/i.test(minText)) {
    minVramGb = 6;
  } else if (/(gtx\s*1060|gtx\s*1070|gtx\s*1080|gtx\s*1660|gtx\s*960|gtx\s*970|gtx\s*980|rx\s*470|rx\s*480|rx\s*570|rx\s*580)/i.test(minText)) {
    minVramGb = 4;
  } else if (/(gtx\s*1050|gtx\s*750|gtx\s*660|gtx\s*770)/i.test(minText)) {
    minVramGb = 2;
  }

  // Realistic MX110 2GB (15W laptop) FPS estimation based on real Steam GPU/VRAM/RAM reqs
  let mx110FpsMin = 30;
  let mx110FpsMax = 40;
  let mx110Preset = "Low–Med";
  let targetGpuScore = 100;

  if (minVramGb >= 6 || minRamGb >= 16 || /(rtx\s*2060|rtx\s*2070|rtx\s*3060|gtx\s*1070|gtx\s*1080|rx\s*5700|rx\s*6600)/i.test(minText)) {
    mx110FpsMin = 10;
    mx110FpsMax = 16;
    mx110Preset = "Too Heavy for MX110";
    targetGpuScore = 360;
  } else if (/(gtx\s*1060|gtx\s*970|gtx\s*980|gtx\s*1650|rx\s*480|rx\s*580)/i.test(minText) || minVramGb >= 4) {
    mx110FpsMin = 16;
    mx110FpsMax = 25;
    mx110Preset = "Low (Heavy Dips)";
    targetGpuScore = 240;
  } else if (/(gtx\s*960|gtx\s*770|gtx\s*660|gtx\s*670|gtx\s*760|hd\s*7870|r9\s*270)/i.test(minText)) {
    mx110FpsMin = 22;
    mx110FpsMax = 32;
    mx110Preset = "Low (720p tweak)";
    targetGpuScore = 165;
  } else if ((releaseYear && releaseYear <= 2012) || /directx\s*(?:version\s*)?9|256\s*mb|512\s*mb/i.test(combined)) {
    mx110FpsMin = 50;
    mx110FpsMax = 60;
    mx110Preset = "Med–High";
    targetGpuScore = 65;
  } else if (releaseYear && releaseYear <= 2015) {
    mx110FpsMin = 35;
    mx110FpsMax = 48;
    mx110Preset = "Medium";
    targetGpuScore = 95;
  }

  return { sizeGb, minRamGb, minVramGb, mx110FpsMin, mx110FpsMax, mx110Preset, targetGpuScore };
}

export async function GET(req: NextRequest) {
  const appId = req.nextUrl.searchParams.get("appId");
  const query = req.nextUrl.searchParams.get("q");

  if (appId && /^\d+$/.test(appId)) {
    try {
      const res = await fetch(
        `https://store.steampowered.com/api/appdetails?appids=${appId}&cc=in`,
        {
          cache: "no-store",
          headers: STEAM_HEADERS,
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const entry = json?.[appId];
      if (!entry?.success || !entry.data) {
        return NextResponse.json({ error: "Steam app not found." }, { status: 404 });
      }
      const d = entry.data;
      const yearMatch = String(d.release_date?.date || "").match(/(19|20)\d{2}/);
      const releaseYear = yearMatch ? Number(yearMatch[0]) : 2020;
      const specs = parsePcRequirements(
        d.pc_requirements?.minimum,
        d.pc_requirements?.recommended,
        releaseYear
      );
      return NextResponse.json({
        steamAppId: Number(appId),
        title: d.name,
        summary: stripHtml(d.short_description),
        releaseYear,
        headerImage: d.header_image,
        priceInr: d.price_overview ? Math.round(d.price_overview.final / 100) : null,
        ...specs,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Network error";
      return NextResponse.json(
        { error: `Unable to reach Steam API (${detail}).` },
        { status: 502 }
      );
    }
  }

  if (query && query.trim().length >= 2) {
    try {
      const res = await fetch(
        `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query.trim())}&l=english&cc=IN`,
        {
          cache: "no-store",
          headers: STEAM_HEADERS,
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return NextResponse.json({
        items: (json?.items || []).slice(0, 8).map(
          (item: {
            id: number;
            name: string;
            tiny_image?: string;
            price?: { final?: number; initial?: number };
          }) => ({
            steamAppId: item.id,
            title: item.name,
            image: item.tiny_image,
            priceInr: item.price?.final ? Math.round(item.price.final / 100) : null,
            initialPriceInr: item.price?.initial
              ? Math.round(item.price.initial / 100)
              : null,
          })
        ),
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Network error";
      return NextResponse.json(
        { error: `Unable to search Steam right now (${detail}).` },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(
    { error: "Enter at least 2 characters or a valid Steam App ID." },
    { status: 400 }
  );
}
