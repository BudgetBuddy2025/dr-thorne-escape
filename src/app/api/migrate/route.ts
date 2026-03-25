import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { MIGRATION_SQL } from "@/lib/migrations";

const MIGRATION_SECRET = "dr-thorne-migrate-2026";

const ACHIEVEMENT_TIME_MIGRATION = `ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS time_seconds INT;`;

export async function GET(req: NextRequest) {
  if (req.headers.get("x-migration-secret") !== MIGRATION_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ error: profilesError }, { error: scoresError }] = await Promise.all([
    supabaseAdmin.from("profiles").select("id").limit(0),
    supabaseAdmin.from("scores").select("id").limit(0),
  ]);

  const profilesMissing = profilesError?.code === "42P01";
  const scoresMissing = scoresError?.code === "42P01";

  if (profilesMissing || scoresMissing) {
    return NextResponse.json({
      status: "migration_required",
      missing: {
        profiles: profilesMissing,
        scores: scoresMissing,
      },
      message:
        "Tables not found. Run the SQL below in your Supabase SQL Editor at supabase.com/dashboard",
      sql: MIGRATION_SQL,
    });
  }

  return NextResponse.json({
    status: "ok",
    message: "All tables exist. Run the pending_sql in your Supabase SQL Editor if not done yet.",
    pending_sql: ACHIEVEMENT_TIME_MIGRATION,
  });
}
