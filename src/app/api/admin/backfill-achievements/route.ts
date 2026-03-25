import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { checkAndGrantAchievements } from "@/lib/achievements";

const MIGRATION_SECRET = "dr-thorne-migrate-2026";

export async function GET(req: NextRequest) {
  if (req.headers.get("x-migration-secret") !== MIGRATION_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch all user IDs from profiles
  const { data: profiles, error: profilesError } = await supabaseAdmin
    .from("profiles")
    .select("id");

  if (profilesError || !profiles) {
    return NextResponse.json({ error: "Failed to fetch profiles" }, { status: 500 });
  }

  const granted: Array<{ userId: string; achievement_id: string }> = [];
  let usersProcessed = 0;

  for (const profile of profiles) {
    const userId = profile.id;
    try {
      const newBadges = await checkAndGrantAchievements(userId, supabaseAdmin);
      for (const badge of newBadges) {
        console.log(`[backfill] granted ${badge} to ${userId}`);
        granted.push({ userId, achievement_id: badge });
      }
      usersProcessed += 1;
    } catch (err) {
      console.error(`[backfill] error processing user ${userId}:`, err);
    }
  }

  return NextResponse.json({
    ok: true,
    usersProcessed,
    badgesGranted: granted.length,
    granted,
  });
}
