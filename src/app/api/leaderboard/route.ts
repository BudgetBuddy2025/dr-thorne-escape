import Redis from "ioredis";
import { NextRequest, NextResponse } from "next/server";
import { getDailyKey } from "@/lib/dailyChallenge";
import { supabaseAdmin } from "@/lib/supabaseServer";
import { checkAndGrantAchievements, ACHIEVEMENTS } from "@/lib/achievements";

const redis = new Redis(process.env.REDIS_URL!);

export interface LeaderboardEntry {
  name: string;
  moves: number;
  time: number;
  escaped: boolean;
}

function sorted(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries].sort((a, b) => {
    if (a.escaped !== b.escaped) return a.escaped ? -1 : 1;
    if (a.moves !== b.moves) return a.moves - b.moves;
    return a.time - b.time;
  });
}

/** Fetch profiles.username for a set of user_ids. Returns a map { userId -> username }. */
async function getProfileUsernames(userIds: string[]): Promise<Record<string, string>> {
  if (userIds.length === 0) return {};
  const unique = [...new Set(userIds)];
  const { data } = await supabaseAdmin
    .from("profiles")
    .select("id, username")
    .in("id", unique);
  const map: Record<string, string> = {};
  for (const p of data ?? []) {
    if (p.username) map[p.id] = p.username;
  }
  return map;
}

/** Best display name: prefer profiles.username, fall back to scores.username, then "agent". */
function resolveName(profileMap: Record<string, string>, userId: string | null, scoreUsername: string | null): string {
  if (userId && profileMap[userId]) return profileMap[userId];
  if (scoreUsername) return scoreUsername;
  return "agent";
}

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? "daily";

  // --- GLOBAL leaderboard ---
  if (type === "global") {
    try {
      const { data, error } = await supabaseAdmin
        .from("scores")
        .select("user_id, username, escaped, difficulty_level, time_seconds")
        .eq("escaped", true);

      if (error || !data) return NextResponse.json([]);

      const profileMap = await getProfileUsernames(data.map((r) => r.user_id).filter(Boolean));

      const map = new Map<string, { username: string; total_escapes: number; core_escapes: number; total_time: number }>();
      for (const row of data) {
        const key = row.user_id ?? row.username ?? "anon";
        const displayName = resolveName(profileMap, row.user_id, row.username);
        const existing = map.get(key) ?? { username: displayName, total_escapes: 0, core_escapes: 0, total_time: 0 };
        existing.username = displayName;
        existing.total_escapes += 1;
        if (row.difficulty_level === "core") existing.core_escapes += 1;
        existing.total_time += row.time_seconds ?? 0;
        map.set(key, existing);
      }

      const ranked = Array.from(map.values())
        .sort((a, b) =>
          b.core_escapes !== a.core_escapes
            ? b.core_escapes - a.core_escapes
            : b.total_escapes - a.total_escapes
        )
        .slice(0, 50)
        .map((entry, i) => ({ ...entry, rank: i + 1 }));

      return NextResponse.json(ranked);
    } catch {
      return NextResponse.json([]);
    }
  }

  // --- NPC leaderboard ---
  if (type === "npc") {
    const npcId = req.nextUrl.searchParams.get("npcId");
    const level = req.nextUrl.searchParams.get("level") ?? "breach";
    if (!npcId) return NextResponse.json({ error: "npcId required" }, { status: 400 });

    try {
      const { data, error } = await supabaseAdmin
        .from("scores")
        .select("user_id, username, moves, time_seconds")
        .eq("npc_id", npcId)
        .eq("difficulty_level", level)
        .eq("escaped", true)
        .order("moves", { ascending: true })
        .order("time_seconds", { ascending: true })
        .limit(10);

      if (error || !data) return NextResponse.json([]);

      const profileMap = await getProfileUsernames(data.map((r) => r.user_id).filter(Boolean));

      return NextResponse.json(
        data.map((row, i) => ({
          username: resolveName(profileMap, row.user_id, row.username),
          moves: row.moves,
          time_seconds: row.time_seconds,
          rank: i + 1,
        }))
      );
    } catch {
      return NextResponse.json([]);
    }
  }

  // --- ACHIEVEMENTS leaderboard ---
  if (type === "achievements") {
    try {
      // Try with time_seconds; if column doesn't exist yet fall back gracefully
      let data: Array<{ user_id: string; achievement_id: string; time_seconds: number | null; unlocked_at: string }> | null = null;
      let hasTimeSeconds = true;

      const withTime = await supabaseAdmin
        .from("user_achievements")
        .select("user_id, achievement_id, time_seconds, unlocked_at");

      if (withTime.error) {
        console.error("[leaderboard achievements] query error:", withTime.error.message);
        // If column missing, retry without it
        if (withTime.error.message?.includes("time_seconds") || withTime.error.code === "42703") {
          hasTimeSeconds = false;
          const fallback = await supabaseAdmin
            .from("user_achievements")
            .select("user_id, achievement_id, unlocked_at");
          if (fallback.error || !fallback.data) return NextResponse.json({ perUser: [], perBadge: {} });
          data = fallback.data.map((r) => ({ ...r, time_seconds: null }));
        } else {
          return NextResponse.json({ perUser: [], perBadge: {} });
        }
      } else {
        data = withTime.data;
      }

      if (!data) return NextResponse.json({ perUser: [], perBadge: {} });
      console.log(`[leaderboard achievements] rows=${data.length} hasTimeSeconds=${hasTimeSeconds}`);

      const profileMap = await getProfileUsernames(data.map((r) => r.user_id).filter(Boolean));

      // Per-user aggregation: badge count + fastest_time
      const userMap = new Map<string, { username: string; badge_count: number; fastest_time: number | null }>();
      for (const row of data) {
        const key = row.user_id ?? "anon";
        const username = profileMap[row.user_id] ?? "agent";
        const existing = userMap.get(key) ?? { username, badge_count: 0, fastest_time: null };
        existing.username = username;
        existing.badge_count += 1;
        if (row.time_seconds != null) {
          if (existing.fastest_time === null || row.time_seconds < existing.fastest_time) {
            existing.fastest_time = row.time_seconds;
          }
        }
        userMap.set(key, existing);
      }

      const perUser = Array.from(userMap.values())
        .sort((a, b) => {
          if (b.badge_count !== a.badge_count) return b.badge_count - a.badge_count;
          if (a.fastest_time === null && b.fastest_time === null) return 0;
          if (a.fastest_time === null) return 1;
          if (b.fastest_time === null) return -1;
          return a.fastest_time - b.fastest_time;
        })
        .slice(0, 50)
        .map((entry, i) => ({ ...entry, rank: i + 1 }));

      // Per-badge: fastest earner (min time_seconds); fall back to first by unlocked_at
      const badgeMap: Record<string, { username: string; time_seconds: number | null } | null> = {};

      // Initialize all known badges as null (unclaimed)
      for (const a of ACHIEVEMENTS) {
        badgeMap[a.id] = null;
      }

      // First pass: fastest time_seconds holder
      for (const row of data) {
        if (row.time_seconds == null) continue;
        const current = badgeMap[row.achievement_id];
        if (current === null || (current.time_seconds !== null && row.time_seconds < current.time_seconds)) {
          badgeMap[row.achievement_id] = {
            username: profileMap[row.user_id] ?? "agent",
            time_seconds: row.time_seconds,
          };
        }
      }

      // Second pass: for badges with no time_seconds data, use earliest unlocked_at
      const firstEarner: Record<string, { username: string; unlocked_at: string }> = {};
      for (const row of data) {
        if (!firstEarner[row.achievement_id] || row.unlocked_at < firstEarner[row.achievement_id].unlocked_at) {
          firstEarner[row.achievement_id] = {
            username: profileMap[row.user_id] ?? "agent",
            unlocked_at: row.unlocked_at,
          };
        }
      }
      for (const achievementId of Object.keys(badgeMap)) {
        if (badgeMap[achievementId] === null && firstEarner[achievementId]) {
          badgeMap[achievementId] = {
            username: firstEarner[achievementId].username,
            time_seconds: null,
          };
        }
      }

      return NextResponse.json({ perUser, perBadge: badgeMap });
    } catch {
      return NextResponse.json({ perUser: [], perBadge: {} });
    }
  }

  // --- DAILY leaderboard (default) ---
  const key = getDailyKey();

  // Try Supabase first
  try {
    const { data, error } = await supabaseAdmin
      .from("scores")
      .select("user_id, username, moves, time_seconds, escaped")
      .eq("daily_key", key)
      .order("escaped", { ascending: false })
      .order("moves", { ascending: true })
      .order("time_seconds", { ascending: true })
      .limit(10);

    if (!error && data && data.length > 0) {
      const profileMap = await getProfileUsernames(data.map((r) => r.user_id).filter(Boolean));
      return NextResponse.json(
        data.map((row) => ({
          name: resolveName(profileMap, row.user_id, row.username),
          moves: row.moves,
          time: row.time_seconds,
          escaped: row.escaped,
        }))
      );
    }
  } catch {
    // fall through to Redis
  }

  // Fallback to Redis
  try {
    const raw = await redis.get(key);
    const entries: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
    return NextResponse.json(sorted(entries).slice(0, 10));
  } catch {
    return NextResponse.json([]);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, moves, time, escaped, npcId, userId, difficultyLevel, isDaily } = body;

    if (!name || typeof name !== "string" || name.trim().length === 0) {
      return NextResponse.json({ error: "Invalid name" }, { status: 400 });
    }
    if (typeof moves !== "number" || moves <= 0) {
      return NextResponse.json({ error: "Invalid moves" }, { status: 400 });
    }

    const entry: LeaderboardEntry = {
      name: name.trim().slice(0, 20),
      moves: Math.floor(moves),
      time: Math.max(0, Math.floor(time ?? 0)),
      escaped: Boolean(escaped),
    };

    const key = getDailyKey();
    const dailyKey = isDaily ? key : null;

    // Save to Supabase if user is authenticated
    if (userId && typeof userId === "string") {
      // Always fetch authoritative username from profiles, never trust client alone
      let resolvedUsername = entry.name;
      const { data: profileData } = await supabaseAdmin
        .from("profiles")
        .select("username")
        .eq("id", userId)
        .maybeSingle();
      if (profileData?.username) resolvedUsername = profileData.username;

      const { error: insertError } = await supabaseAdmin.from("scores").insert({
        user_id: userId,
        username: resolvedUsername,
        npc_id: npcId ?? "unknown",
        moves: entry.moves,
        time_seconds: entry.time,
        escaped: entry.escaped,
        daily_key: dailyKey,
        difficulty_level: difficultyLevel ?? "breach",
      });
      if (insertError) console.error("[leaderboard POST] Supabase insert error:", insertError);
    }

    // Only write to Redis for daily games (daily leaderboard is Redis-backed)
    if (isDaily) {
      const raw = await redis.get(key);
      const existing: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
      const updated = sorted([...existing, entry]).slice(0, 50);
      await redis.setex(key, 48 * 60 * 60, JSON.stringify(updated));

      // Return top 10 daily from Supabase if available, else Redis
      try {
        const { data, error } = await supabaseAdmin
          .from("scores")
          .select("user_id, username, moves, time_seconds, escaped")
          .eq("daily_key", key)
          .order("escaped", { ascending: false })
          .order("moves", { ascending: true })
          .order("time_seconds", { ascending: true })
          .limit(10);

        if (!error && data) {
          const profileMap = await getProfileUsernames(data.map((r) => r.user_id).filter(Boolean));
          return NextResponse.json(
            data.map((row) => ({
              name: resolveName(profileMap, row.user_id, row.username),
              moves: row.moves,
              time: row.time_seconds,
              escaped: row.escaped,
            }))
          );
        }
      } catch {
        // fall through
      }

      return NextResponse.json(updated.slice(0, 10));
    }

    // Non-daily: check achievements and acknowledge
    const newAchievements = userId
      ? await checkAndGrantAchievements(userId, supabaseAdmin, entry.time ?? undefined).catch((e) => {
          console.error("[leaderboard POST] achievement check failed:", e);
          return [] as string[];
        })
      : [];
    return NextResponse.json({ ok: true, newAchievements });
  } catch (err) {
    console.error("[leaderboard POST] outer catch:", err);
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
