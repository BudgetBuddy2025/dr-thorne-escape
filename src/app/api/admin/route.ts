import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { checkAndGrantAchievements } from "@/lib/achievements";

const ADMIN_EMAIL = "sidmc1984@gmail.com";

async function verifyAdmin(userId: string): Promise<boolean> {
  const [{ data: userData }, { data: profile }] = await Promise.all([
    supabaseAdmin.auth.admin.getUserById(userId),
    supabaseAdmin.from("profiles").select("is_admin").eq("id", userId).maybeSingle(),
  ]);
  if (!userData?.user) return false;
  if (userData.user.email !== ADMIN_EMAIL) return false;
  return profile?.is_admin === true;
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId");
  const section = req.nextUrl.searchParams.get("section");

  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ok = await verifyAdmin(userId);
  if (!ok) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  // STATS
  if (section === "stats") {
    const [usersRes, escapesRes, coreRes, fragmentsRes, achievementsRes] = await Promise.all([
      supabaseAdmin.from("profiles").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("scores").select("id", { count: "exact", head: true }).eq("escaped", true),
      supabaseAdmin.from("scores").select("id", { count: "exact", head: true }).eq("escaped", true).eq("difficulty_level", "core"),
      supabaseAdmin.from("vault_fragments").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("user_achievements").select("id", { count: "exact", head: true }),
    ]);
    return NextResponse.json({
      totalUsers: usersRes.count ?? 0,
      totalEscapes: escapesRes.count ?? 0,
      totalCoreEscapes: coreRes.count ?? 0,
      totalFragments: fragmentsRes.count ?? 0,
      totalAchievements: achievementsRes.count ?? 0,
    });
  }

  // USERS
  if (section === "users") {
    const [{ data: profiles }, { data: authData }] = await Promise.all([
      supabaseAdmin.from("profiles").select("id, username, is_admin, created_at").order("created_at", { ascending: false }),
      supabaseAdmin.auth.admin.listUsers({ perPage: 1000 }),
    ]);

    if (!profiles) return NextResponse.json([]);

    const emailMap: Record<string, string> = {};
    for (const u of authData?.users ?? []) {
      emailMap[u.id] = u.email ?? "";
    }

    return NextResponse.json(
      profiles.map((p, i) => ({
        rank: i + 1,
        id: p.id,
        username: p.username ?? "(no username)",
        email: emailMap[p.id] ?? "",
        is_admin: p.is_admin ?? false,
        created_at: p.created_at,
      }))
    );
  }

  // PROGRESS
  if (section === "progress") {
    const [{ data: rows }, { data: profiles }] = await Promise.all([
      supabaseAdmin.from("user_progress").select("id, user_id, npc_id, difficulty_level, completed, completed_at").order("completed_at", { ascending: false, nullsFirst: false }),
      supabaseAdmin.from("profiles").select("id, username"),
    ]);

    const usernameMap: Record<string, string> = {};
    for (const p of profiles ?? []) {
      usernameMap[p.id] = p.username ?? p.id.slice(0, 8);
    }

    return NextResponse.json(
      (rows ?? []).map((row) => ({
        id: row.id,
        username: usernameMap[row.user_id] ?? row.user_id.slice(0, 8),
        npc_id: row.npc_id,
        difficulty_level: row.difficulty_level,
        completed: row.completed,
        completed_at: row.completed_at,
      }))
    );
  }

  // SCORES
  if (section === "scores") {
    const { data } = await supabaseAdmin
      .from("scores")
      .select("id, username, npc_id, moves, time_seconds, escaped, difficulty_level, daily_key, created_at")
      .order("created_at", { ascending: false })
      .limit(500);

    return NextResponse.json(data ?? []);
  }

  // FRAGMENTS
  if (section === "fragments") {
    const [{ data: rows }, { data: profiles }] = await Promise.all([
      supabaseAdmin.from("vault_fragments").select("id, user_id, npc_id, fragment_text, created_at").order("created_at", { ascending: false }),
      supabaseAdmin.from("profiles").select("id, username"),
    ]);

    const usernameMap: Record<string, string> = {};
    for (const p of profiles ?? []) {
      usernameMap[p.id] = p.username ?? p.id.slice(0, 8);
    }

    return NextResponse.json(
      (rows ?? []).map((row) => ({
        id: row.id,
        username: usernameMap[row.user_id] ?? row.user_id.slice(0, 8),
        npc_id: row.npc_id,
        fragment_text: row.fragment_text,
        collected_at: row.created_at,
      }))
    );
  }

  // ACHIEVEMENTS
  if (section === "achievements") {
    const [{ data: rows }, { data: profiles }] = await Promise.all([
      supabaseAdmin
        .from("user_achievements")
        .select("id, user_id, achievement_id, unlocked_at")
        .order("unlocked_at", { ascending: false }),
      supabaseAdmin.from("profiles").select("id, username"),
    ]);

    const usernameMap: Record<string, string> = {};
    for (const p of profiles ?? []) {
      usernameMap[p.id] = p.username ?? p.id.slice(0, 8);
    }

    return NextResponse.json(
      (rows ?? []).map((row) => ({
        id: row.id,
        username: usernameMap[row.user_id] ?? row.user_id.slice(0, 8),
        achievement_id: row.achievement_id,
        unlocked_at: row.unlocked_at,
      }))
    );
  }

  return NextResponse.json({ error: "Unknown section" }, { status: 400 });
}

export async function POST(req: NextRequest) {
  let body: { userId: string; action: string; targetUserId?: string; value?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const { userId, action, targetUserId, value } = body;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ok = await verifyAdmin(userId);
  if (!ok) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  if (action === "backfill_achievements") {
    // Find all distinct users who have at least one escaped=true, difficulty_level=breach score
    const { data: scoredUsers, error: suErr } = await supabaseAdmin
      .from("scores")
      .select("user_id")
      .eq("escaped", true)
      .eq("difficulty_level", "breach")
      .not("user_id", "is", null);

    if (suErr) return NextResponse.json({ error: suErr.message }, { status: 500 });

    const userIds = [...new Set((scoredUsers ?? []).map((r: { user_id: string }) => r.user_id))];
    let granted = 0;

    for (const uid of userIds) {
      const newBadges = await checkAndGrantAchievements(uid, supabaseAdmin).catch(() => [] as string[]);
      granted += newBadges.length;
    }

    return NextResponse.json({ ok: true, usersProcessed: userIds.length, badgesGranted: granted });
  }

  if (action === "toggle_admin") {
    if (!targetUserId) return NextResponse.json({ error: "targetUserId required" }, { status: 400 });
    if (targetUserId === userId) return NextResponse.json({ error: "Cannot modify self" }, { status: 400 });

    const { error } = await supabaseAdmin
      .from("profiles")
      .update({ is_admin: value })
      .eq("id", targetUserId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
