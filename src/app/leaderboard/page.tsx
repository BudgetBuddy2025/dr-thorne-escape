"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { NPCS } from "@/lib/npcs";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { getDailyNpc, getDailySeed } from "@/lib/dailyChallenge";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/lib/useLanguage";

interface GlobalEntry {
  username: string;
  total_escapes: number;
  core_escapes: number;
  total_time: number;
  rank: number;
}

interface NpcEntry {
  username: string;
  moves: number;
  time_seconds: number;
  rank: number;
}

interface DailyEntry {
  name: string;
  moves: number;
  time: number;
  escaped: boolean;
}

interface AchievementUserEntry {
  rank: number;
  username: string;
  badge_count: number;
  fastest_time: number | null;
}

interface AchievementBadgeRecord {
  username: string;
  time_seconds: number | null;
}

interface AchievementsData {
  perUser: AchievementUserEntry[];
  perBadge: Record<string, AchievementBadgeRecord | null>;
}

type TabType = "global" | "daily" | "npc" | "achievements";

const RANK_PREFIX: Record<number, string> = { 1: "💀 ", 2: "👁️ ", 3: "⚡ " };

const RARITY_COLOR: Record<string, string> = {
  common: "#00ff41",
  rare: "#ff6600",
  legendary: "#ffd700",
};

function formatTime(s: number): string {
  if (!s) return "—";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

function formatTimeFast(s: number | null): string {
  if (s == null) return "—";
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

export default function LeaderboardPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabType>("global");

  const [globalData, setGlobalData] = useState<GlobalEntry[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);

  const [selectedNpc, setSelectedNpc] = useState("dr-thorne");
  const [selectedLevel, setSelectedLevel] = useState<"breach" | "deep_breach" | "core">("breach");
  const [npcData, setNpcData] = useState<NpcEntry[]>([]);
  const [npcLoading, setNpcLoading] = useState(false);

  const [dailyData, setDailyData] = useState<DailyEntry[]>([]);
  const [dailyLoading, setDailyLoading] = useState(false);

  const [achievementsData, setAchievementsData] = useState<AchievementsData>({ perUser: [], perBadge: {} });
  const [achievementsLoading, setAchievementsLoading] = useState(false);

  const seed = getDailySeed();
  const dailyNpcId = getDailyNpc();
  const dailyNpc = NPCS.find((n) => n.id === dailyNpcId)!;

  const currentUsername = profile?.username ?? user?.email?.split("@")[0] ?? "";

  useEffect(() => {
    if (tab === "global") {
      setGlobalLoading(true);
      fetch("/api/leaderboard?type=global")
        .then((r) => r.json())
        .then((data) => { if (Array.isArray(data)) setGlobalData(data); })
        .catch(() => {})
        .finally(() => setGlobalLoading(false));
    } else if (tab === "daily") {
      setDailyLoading(true);
      fetch("/api/leaderboard")
        .then((r) => r.json())
        .then((data) => { if (Array.isArray(data)) setDailyData(data); })
        .catch(() => {})
        .finally(() => setDailyLoading(false));
    } else if (tab === "achievements") {
      setAchievementsLoading(true);
      fetch("/api/leaderboard?type=achievements")
        .then((r) => r.json())
        .then((data) => {
          console.log("[leaderboard] achievements raw:", data);
          if (data?.perUser) setAchievementsData(data);
        })
        .catch((err) => { console.error("[leaderboard] achievements fetch error:", err); })
        .finally(() => setAchievementsLoading(false));
    }
  }, [tab]);

  useEffect(() => {
    if (tab !== "npc") return;
    setNpcLoading(true);
    fetch(`/api/leaderboard?type=npc&npcId=${selectedNpc}&level=${selectedLevel}`)
      .then((r) => r.json())
      .then((data) => { if (Array.isArray(data)) setNpcData(data); })
      .catch(() => {})
      .finally(() => setNpcLoading(false));
  }, [tab, selectedNpc, selectedLevel]);

  const TAB_LABELS: Record<TabType, string> = {
    global: t('global_tab'),
    daily: t('daily_tab'),
    npc: t('npc_tab'),
    achievements: t('achievements_tab'),
  };

  return (
    <main className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 flex flex-col items-center px-4 py-8">
      {/* Header */}
      <div className="w-full max-w-2xl mb-6">
        <button
          onClick={() => router.push("/")}
          className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors mb-4 block"
        >
          {t('back')}
        </button>
        <div className="border-b border-gray-800 pb-4">
          <div
            className="font-bold text-2xl tracking-widest uppercase"
            style={{ color: "#00ff41" }}
          >
            {t('leaderboard')}
          </div>
          <div className="text-gray-600 text-xs tracking-widest mt-1">
            {t('leaderboard_subtitle')}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="w-full max-w-2xl mb-6">
        <div className="flex border-b border-gray-800 overflow-x-auto">
          {(["global", "daily", "npc", "achievements"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-5 py-2.5 text-xs tracking-widest uppercase transition-colors whitespace-nowrap"
              style={{
                color: tab === t ? "#00ff41" : "#555",
                borderBottom: tab === t ? "2px solid #00ff41" : "2px solid transparent",
              }}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>
      </div>

      {/* GLOBAL TAB */}
      {tab === "global" && (
        <div className="w-full max-w-2xl">
          {globalLoading ? (
            <div className="text-gray-700 text-xs text-center py-10 tracking-widest">
              {t('loading')}
            </div>
          ) : globalData.length === 0 ? (
            <div className="text-gray-700 text-xs text-center py-10 border border-gray-800 tracking-widest">
              {t('no_agents_escaped')}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-gray-600 border-b border-gray-800">
                  <th className="text-left py-2 pr-4 font-normal tracking-widest w-14">{t('rank')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('agent')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('escapes')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('core')}</th>
                  <th className="text-left py-2 font-normal tracking-widest">{t('total_time')}</th>
                </tr>
              </thead>
              <tbody>
                {globalData.map((entry) => {
                  const isMe = !!currentUsername && entry.username === currentUsername;
                  return (
                    <tr
                      key={entry.rank}
                      className="border-b border-gray-900"
                      style={isMe ? { borderLeft: "2px solid #00ff41", paddingLeft: "4px" } : {}}
                    >
                      <td className="py-2.5 pr-4 text-gray-600">
                        {RANK_PREFIX[entry.rank] ?? ""}
                        <span>#{entry.rank.toString().padStart(2, "0")}</span>
                      </td>
                      <td
                        className="py-2.5 pr-4 font-bold"
                        style={{ color: isMe ? "#00ff41" : "#d1d5db" }}
                      >
                        {entry.username}
                      </td>
                      <td className="py-2.5 pr-4 font-bold" style={{ color: "#00ff41" }}>
                        {entry.total_escapes}
                      </td>
                      <td className="py-2.5 pr-4 font-bold" style={{ color: "#ffd700" }}>
                        {entry.core_escapes}/10
                      </td>
                      <td className="py-2.5 font-bold" style={{ color: "#00ff41" }}>
                        {formatTime(entry.total_time)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* NPC TAB */}
      {tab === "npc" && (
        <div className="w-full max-w-2xl">
          <div className="flex gap-3 mb-6">
            <select
              value={selectedNpc}
              onChange={(e) => setSelectedNpc(e.target.value)}
              className="flex-1 bg-[#111] border border-gray-700 text-gray-300 text-xs px-3 py-2 font-mono tracking-widest focus:outline-none focus:border-green-700 transition-colors"
            >
              {NPCS.filter((n) => n.id !== "the-vault").map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name.toUpperCase()}
                </option>
              ))}
            </select>
            <select
              value={selectedLevel}
              onChange={(e) =>
                setSelectedLevel(e.target.value as "breach" | "deep_breach" | "core")
              }
              className="bg-[#111] border border-gray-700 text-gray-300 text-xs px-3 py-2 font-mono tracking-widest focus:outline-none focus:border-green-700 transition-colors"
            >
              <option value="breach">BREACH</option>
              <option value="deep_breach">DEEP BREACH</option>
              <option value="core">CORE</option>
            </select>
          </div>

          {npcLoading ? (
            <div className="text-gray-700 text-xs text-center py-10 tracking-widest">
              {t('loading')}
            </div>
          ) : npcData.length === 0 ? (
            <div className="text-gray-700 text-xs text-center py-10 border border-gray-800 tracking-widest">
              {t('no_escapes_sector')}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-gray-600 border-b border-gray-800">
                  <th className="text-left py-2 pr-4 font-normal tracking-widest w-14">{t('rank')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('agent')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('moves')}</th>
                  <th className="text-left py-2 font-normal tracking-widest">{t('time')}</th>
                </tr>
              </thead>
              <tbody>
                {npcData.map((entry) => {
                  const isMe = !!currentUsername && entry.username === currentUsername;
                  const npcObj = NPCS.find((n) => n.id === selectedNpc);
                  return (
                    <tr
                      key={entry.rank}
                      className="border-b border-gray-900"
                      style={isMe ? { borderLeft: "2px solid #00ff41" } : {}}
                    >
                      <td className="py-2.5 pr-4 text-gray-600">
                        {RANK_PREFIX[entry.rank] ?? ""}
                        <span>#{entry.rank.toString().padStart(2, "0")}</span>
                      </td>
                      <td
                        className="py-2.5 pr-4 font-bold"
                        style={{ color: isMe ? "#00ff41" : "#d1d5db" }}
                      >
                        {entry.username}
                      </td>
                      <td
                        className="py-2.5 pr-4 font-bold"
                        style={{ color: npcObj?.theme.primary ?? "#00ff41" }}
                      >
                        {entry.moves}
                      </td>
                      <td className="py-2.5 text-gray-400">{formatTime(entry.time_seconds)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* DAILY TAB */}
      {tab === "daily" && (
        <div className="w-full max-w-2xl">
          <div className="text-gray-600 text-xs tracking-widest uppercase mb-3 pb-2 border-b border-gray-800">
            {t('tab_daily')} — {seed}
          </div>
          {dailyLoading ? (
            <div className="text-gray-700 text-xs text-center py-10 tracking-widest">
              {t('loading')}
            </div>
          ) : dailyData.length === 0 ? (
            <div className="text-gray-700 text-xs text-center py-10 border border-gray-800">
              {t('no_entries_yet')}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="text-gray-600 border-b border-gray-800">
                  <th className="text-left py-2 pr-4 font-normal tracking-widest w-14">{t('col_rank')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('col_name')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('col_moves')}</th>
                  <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('col_time')}</th>
                  <th className="text-left py-2 font-normal tracking-widest">{t('col_status')}</th>
                </tr>
              </thead>
              <tbody>
                {dailyData.map((entry, i) => (
                  <tr key={i} className="border-b border-gray-900">
                    <td className="py-2 pr-4 text-gray-600">#{i + 1}</td>
                    <td className="py-2 pr-4 text-gray-300">{entry.name}</td>
                    <td className="py-2 pr-4 text-gray-400">{entry.moves}</td>
                    <td className="py-2 pr-4 text-gray-400">{entry.time}s</td>
                    <td
                      className="py-2 font-bold tracking-wider"
                      style={{ color: entry.escaped ? dailyNpc.theme.primary : "#dc2626" }}
                    >
                      {entry.escaped ? t('escaped') : t('lockedIn')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ACHIEVEMENTS TAB */}
      {tab === "achievements" && (
        <div className="w-full max-w-2xl">
          {achievementsLoading ? (
            <div className="text-gray-700 text-xs text-center py-10 tracking-widest">
              {t('loading')}
            </div>
          ) : (
            <>
              {/* Section A: Most Badges */}
              <div className="mb-8">
                <div className="text-gray-600 text-[10px] tracking-[0.35em] uppercase mb-3 pb-2 border-b border-gray-800">
                  {t('most_badges')}
                </div>
                {achievementsData.perUser.length === 0 ? (
                  <div className="text-gray-700 text-xs text-center py-6 border border-gray-800 tracking-widest">
                    {t('no_agents_yet')}
                  </div>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="text-gray-600 border-b border-gray-800">
                        <th className="text-left py-2 pr-4 font-normal tracking-widest w-14">{t('rank')}</th>
                        <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('agent')}</th>
                        <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('badges')}</th>
                        <th className="text-left py-2 font-normal tracking-widest">{t('fastest_time')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {achievementsData.perUser.map((entry) => {
                        const isMe = !!currentUsername && entry.username === currentUsername;
                        return (
                          <tr
                            key={entry.rank}
                            className="border-b border-gray-900"
                            style={isMe ? { borderLeft: "2px solid #00ff41" } : {}}
                          >
                            <td className="py-2.5 pr-4 text-gray-600">
                              {RANK_PREFIX[entry.rank] ?? ""}
                              <span>#{entry.rank.toString().padStart(2, "0")}</span>
                            </td>
                            <td
                              className="py-2.5 pr-4 font-bold"
                              style={{ color: isMe ? "#00ff41" : "#d1d5db" }}
                            >
                              {entry.username}
                            </td>
                            <td className="py-2.5 pr-4 font-bold" style={{ color: "#00ff41" }}>
                              {entry.badge_count}
                            </td>
                            <td className="py-2.5 text-gray-400">
                              {formatTimeFast(entry.fastest_time)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>

              {/* Section B: Badge Records */}
              <div>
                <div className="text-gray-600 text-[10px] tracking-[0.35em] uppercase mb-3 pb-2 border-b border-gray-800">
                  {t('badge_records')}
                </div>
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="text-gray-600 border-b border-gray-800">
                      <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('col_badge')}</th>
                      <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('col_rarity')}</th>
                      <th className="text-left py-2 pr-4 font-normal tracking-widest">{t('record_holder')}</th>
                      <th className="text-left py-2 font-normal tracking-widest">{t('fastest_time')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ACHIEVEMENTS.map((a) => {
                      const record = achievementsData.perBadge[a.id] ?? null;
                      const rarityColor = RARITY_COLOR[a.rarity] ?? "#00ff41";
                      return (
                        <tr key={a.id} className="border-b border-gray-900">
                          <td className="py-2.5 pr-4">
                            <span className="mr-1.5">{a.icon}</span>
                            <span style={{ color: rarityColor }}>{a.label}</span>
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className="text-[9px] tracking-widest px-1.5 py-0.5 border uppercase"
                              style={{ color: rarityColor, borderColor: rarityColor + "50" }}
                            >
                              {a.rarity}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-gray-300">
                            {record ? record.username : (
                              <span style={{ color: "#666" }}>— {t('unclaimed')}</span>
                            )}
                          </td>
                          <td className="py-2.5" style={{ color: record?.time_seconds != null ? "#00ff41" : "#666" }}>
                            {record
                              ? (record.time_seconds != null ? formatTimeFast(record.time_seconds) : "—")
                              : "—"
                            }
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
