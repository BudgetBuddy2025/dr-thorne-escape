import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { ACHIEVEMENTS } from "@/lib/achievements";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");

  if (!userId) {
    return NextResponse.json(
      ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false, unlocked_at: null, time_seconds: null }))
    );
  }

  try {
    // Try with time_seconds; fall back gracefully if column not yet added
    let rows: Array<{ achievement_id: string; unlocked_at: string; time_seconds: number | null }> = [];

    const withTime = await supabaseAdmin
      .from("user_achievements")
      .select("achievement_id, unlocked_at, time_seconds")
      .eq("user_id", userId);

    if (withTime.error) {
      console.error("[achievements GET] query error:", withTime.error.message);
      // Column missing — retry without time_seconds
      if (withTime.error.message?.includes("time_seconds") || withTime.error.code === "42703") {
        const fallback = await supabaseAdmin
          .from("user_achievements")
          .select("achievement_id, unlocked_at")
          .eq("user_id", userId);
        rows = (fallback.data ?? []).map((r) => ({ ...r, time_seconds: null }));
      } else {
        return NextResponse.json(
          ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false, unlocked_at: null, time_seconds: null }))
        );
      }
    } else {
      rows = withTime.data ?? [];
    }

    console.log("[achievements GET] raw rows:", rows);

    const unlockedMap = new Map(
      rows.map((r) => [r.achievement_id, { unlocked_at: r.unlocked_at, time_seconds: r.time_seconds ?? null }])
    );

    return NextResponse.json(
      ACHIEVEMENTS.map((a) => ({
        ...a,
        unlocked: unlockedMap.has(a.id),
        unlocked_at: unlockedMap.get(a.id)?.unlocked_at ?? null,
        time_seconds: unlockedMap.get(a.id)?.time_seconds ?? null,
      }))
    );
  } catch (err) {
    console.error("[achievements GET] outer catch:", err);
    return NextResponse.json(
      ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false, unlocked_at: null, time_seconds: null }))
    );
  }
}
