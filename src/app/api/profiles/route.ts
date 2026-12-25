import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { SystemProfile } from "@/lib/types";

export async function PATCH(req: NextRequest) {
  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Shared catalog is read-only on hosted deployments; PC rigs are stored in your browser." },
      { status: 403 }
    );
  }
  try {
    const body = (await req.json()) as {
      activeProfileId?: string;
      upsertProfile?: SystemProfile;
      deleteProfileId?: string;
    };

    const db = await readDb();

    if (body.upsertProfile) {
      const p = body.upsertProfile;
      const idx = db.profiles.findIndex((x) => x.id === p.id);
      if (idx >= 0) {
        db.profiles[idx] = p;
      } else {
        db.profiles.push(p);
      }
      db.activeProfileId = p.id;
    }

    if (body.activeProfileId) {
      const exists = db.profiles.some((x) => x.id === body.activeProfileId);
      if (!exists) {
        return NextResponse.json({ error: "Profile not found." }, { status: 404 });
      }
      db.activeProfileId = body.activeProfileId;
    }

    if (body.deleteProfileId && db.profiles.length > 1) {
      db.profiles = db.profiles.filter((x) => x.id !== body.deleteProfileId);
      if (db.activeProfileId === body.deleteProfileId) {
        db.activeProfileId = db.profiles[0].id;
      }
    }

    await writeDb(db);
    return NextResponse.json({
      activeProfileId: db.activeProfileId,
      profiles: db.profiles,
    });
  } catch {
    return NextResponse.json({ error: "Invalid profile payload." }, { status: 400 });
  }
}
