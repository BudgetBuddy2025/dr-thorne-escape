import Redis from "ioredis";
import { NextRequest, NextResponse } from "next/server";
import { getDailyKey } from "@/lib/dailyChallenge";
import { supabaseAdmin } from "@/lib/supabaseServer";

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

export async function GET() {
  const key = getDailyKey();

  // Try Supabase first
  try {
    const { data, error } = await supabaseAdmin
      .from("scores")
      .select("username, moves, time_seconds, escaped")
      .eq("daily_key", key)
      .order("escaped", { ascending: false })
      .order("moves", { ascending: true })
      .order("time_seconds", { ascending: true })
      .limit(10);

    if (!error && data && data.length > 0) {
      return NextResponse.json(
        data.map((row) => ({
          name: row.username,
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
    const { name, moves, time, escaped, npcId, userId } = body;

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

    // Save to Supabase if user is authenticated
    if (userId && typeof userId === "string") {
      await supabaseAdmin.from("scores").insert({
        user_id: userId,
        username: entry.name,
        npc_id: npcId ?? "unknown",
        moves: entry.moves,
        time_seconds: entry.time,
        escaped: entry.escaped,
        daily_key: key,
      });
    }

    // Always save to Redis as backup
    const raw = await redis.get(key);
    const existing: LeaderboardEntry[] = raw ? JSON.parse(raw) : [];
    const updated = sorted([...existing, entry]).slice(0, 50);
    await redis.setex(key, 48 * 60 * 60, JSON.stringify(updated));

    // Return top 10 from Supabase if available, else Redis
    try {
      const { data, error } = await supabaseAdmin
        .from("scores")
        .select("username, moves, time_seconds, escaped")
        .eq("daily_key", key)
        .order("escaped", { ascending: false })
        .order("moves", { ascending: true })
        .order("time_seconds", { ascending: true })
        .limit(10);

      if (!error && data) {
        return NextResponse.json(
          data.map((row) => ({
            name: row.username,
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
  } catch {
    return NextResponse.json({ error: "Service unavailable" }, { status: 503 });
  }
}
