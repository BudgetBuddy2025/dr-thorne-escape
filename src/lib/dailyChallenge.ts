import { NPCS } from "@/lib/npcs";

export function getDailyNpc(): string {
  const unlockedNpcs = NPCS.filter((n) => !n.locked);
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), 0, 0));
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const index = dayOfYear % unlockedNpcs.length;
  return unlockedNpcs[index].id;
}

export function getDailySeed(): string {
  return new Date().toISOString().split("T")[0]; // "YYYY-MM-DD"
}

export function getDailyKey(): string {
  return `daily-${getDailySeed()}`;
}

export function getTimeUntilMidnightUTC(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  midnight.setUTCHours(0, 0, 0, 0);
  const diff = Math.max(0, midnight.getTime() - now.getTime());
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
