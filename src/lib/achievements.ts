export interface Achievement {
  id: string;
  label: string;
  desc: string;
  icon: string;
  rarity: "common" | "rare" | "legendary";
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: "first_blood",
    label: "FIRST BLOOD",
    desc: "Your first successful escape",
    icon: "🩸",
    rarity: "common",
  },
  {
    id: "ghost",
    label: "GHOST PROTOCOL",
    desc: "Escape any NPC in 6 moves or fewer",
    icon: "👻",
    rarity: "rare",
  },
  {
    id: "speed_runner",
    label: "SPEED RUNNER",
    desc: "Escape any NPC in under 60 seconds",
    icon: "⚡",
    rarity: "rare",
  },
  {
    id: "deep_operator",
    label: "DEEP OPERATOR",
    desc: "Complete 5 NPCs at BREACH level",
    icon: "🔬",
    rarity: "rare",
  },
  {
    id: "core_breach",
    label: "CORE BREACH",
    desc: "Achieve your first CORE level escape",
    icon: "☢️",
    rarity: "legendary",
  },
  {
    id: "fragment_hunter",
    label: "FRAGMENT HUNTER",
    desc: "Collect 5 vault fragments",
    icon: "🔮",
    rarity: "common",
  },
  {
    id: "archivist",
    label: "ARCHIVIST",
    desc: "Collect all 10 vault fragments",
    icon: "📜",
    rarity: "legendary",
  },
  {
    id: "vault_cleared",
    label: "VAULT CLEARED",
    desc: "Escape the Vault",
    icon: "🏛️",
    rarity: "legendary",
  },
  {
    id: "daily_devotee",
    label: "DAILY DEVOTEE",
    desc: "Complete 3 daily challenges",
    icon: "📅",
    rarity: "common",
  },
  {
    id: "phantom_master",
    label: "PHANTOM MASTER",
    desc: "Escape all 10 NPCs at BREACH level",
    icon: "💀",
    rarity: "legendary",
  },
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function checkAndGrantAchievements(userId: string, client: any, timeSeconds?: number): Promise<string[]> {
  const [existingRes, scoresRes, progressRes, fragmentsRes] = await Promise.all([
    client.from("user_achievements").select("achievement_id").eq("user_id", userId),
    client
      .from("scores")
      .select("npc_id, escaped, moves, time_seconds, difficulty_level, daily_key")
      .eq("user_id", userId),
    client
      .from("user_progress")
      .select("npc_id, difficulty_level, completed")
      .eq("user_id", userId),
    client.from("vault_fragments").select("npc_id").eq("user_id", userId),
  ]);

  const earned = new Set<string>(
    (existingRes.data ?? []).map((r: { achievement_id: string }) => r.achievement_id)
  );
  const scores: any[] = scoresRes.data ?? [];
  const progress: any[] = progressRes.data ?? [];
  const fragments: any[] = fragmentsRes.data ?? [];

  const escapedScores = scores.filter((s) => s.escaped);
  const breachCompletions = progress.filter(
    (p) => p.difficulty_level === "breach" && p.completed
  );

  const candidates: string[] = [];

  if (!earned.has("first_blood") && escapedScores.length > 0)
    candidates.push("first_blood");

  if (!earned.has("ghost") && escapedScores.some((s) => s.moves <= 6))
    candidates.push("ghost");

  if (
    !earned.has("speed_runner") &&
    escapedScores.some((s) => s.time_seconds > 0 && s.time_seconds < 60)
  )
    candidates.push("speed_runner");

  if (!earned.has("deep_operator") && breachCompletions.length >= 5)
    candidates.push("deep_operator");

  if (!earned.has("core_breach") && escapedScores.some((s) => s.difficulty_level === "core"))
    candidates.push("core_breach");

  if (!earned.has("fragment_hunter") && fragments.length >= 5)
    candidates.push("fragment_hunter");

  if (!earned.has("archivist") && fragments.length >= 10)
    candidates.push("archivist");

  if (!earned.has("vault_cleared") && escapedScores.some((s) => s.npc_id === "the-vault"))
    candidates.push("vault_cleared");

  if (
    !earned.has("daily_devotee") &&
    escapedScores.filter((s) => s.daily_key).length >= 3
  )
    candidates.push("daily_devotee");

  if (!earned.has("phantom_master") && breachCompletions.length >= 10)
    candidates.push("phantom_master");

  if (candidates.length === 0) return [];

  const now = new Date().toISOString();
  await client.from("user_achievements").upsert(
    candidates.map((id) => ({
      user_id: userId,
      achievement_id: id,
      unlocked_at: now,
      time_seconds: timeSeconds ?? null,
    })),
    { onConflict: "user_id,achievement_id", ignoreDuplicates: true }
  );

  return candidates;
}
