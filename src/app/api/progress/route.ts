import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { checkAndGrantAchievements } from "@/lib/achievements";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId required" }, { status: 400 });

  const [progressRes, fragmentsRes] = await Promise.all([
    supabaseAdmin.from("user_progress").select("*").eq("user_id", userId),
    supabaseAdmin.from("vault_fragments").select("*").eq("user_id", userId),
  ]);

  return NextResponse.json({
    progress: progressRes.data ?? [],
    fragments: fragmentsRes.data ?? [],
  });
}

export async function POST(req: NextRequest) {
  let body: {
    userId: string;
    npcId: string;
    difficultyLevel: string;
    completed: boolean;
    fragmentText?: string;
    timeSeconds?: number;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { userId, npcId, difficultyLevel, completed, fragmentText, timeSeconds } = body;
  console.log("[progress POST] badge grant time_seconds:", timeSeconds ?? null);
  if (!userId || !npcId || !difficultyLevel) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const { error: progressError } = await supabaseAdmin
    .from("user_progress")
    .upsert(
      {
        user_id: userId,
        npc_id: npcId,
        difficulty_level: difficultyLevel,
        completed,
        ...(completed ? { completed_at: new Date().toISOString() } : {}),
      },
      { onConflict: "user_id,npc_id,difficulty_level" }
    );

  if (progressError) {
    return NextResponse.json({ error: progressError.message }, { status: 500 });
  }

  if (completed && difficultyLevel === "core" && fragmentText) {
    await supabaseAdmin
      .from("vault_fragments")
      .upsert(
        { user_id: userId, npc_id: npcId, fragment_text: fragmentText },
        { onConflict: "user_id,npc_id" }
      );
  }

  const [progressRes, fragmentsRes, newAchievements] = await Promise.all([
    supabaseAdmin.from("user_progress").select("*").eq("user_id", userId),
    supabaseAdmin.from("vault_fragments").select("*").eq("user_id", userId),
    checkAndGrantAchievements(userId, supabaseAdmin, timeSeconds).catch((e) => {
      console.error("[progress POST] achievement check failed:", e);
      return [] as string[];
    }),
  ]);

  return NextResponse.json({
    progress: progressRes.data ?? [],
    fragments: fragmentsRes.data ?? [],
    newAchievements,
  });
}
