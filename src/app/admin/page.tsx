"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const ADMIN_EMAIL = "sidmc1984@gmail.com";

type TabType = "users" | "progress" | "scores" | "fragments" | "achievements";

interface Stats {
  totalUsers: number;
  totalEscapes: number;
  totalCoreEscapes: number;
  totalFragments: number;
  totalAchievements: number;
}

interface AchievementRow {
  id: string;
  username: string;
  achievement_id: string;
  unlocked_at: string;
}

interface UserRow {
  rank: number;
  id: string;
  username: string;
  email: string;
  is_admin: boolean;
  created_at: string;
}

interface ProgressRow {
  id: string;
  username: string;
  npc_id: string;
  difficulty_level: string;
  completed: boolean;
  completed_at: string | null;
}

interface ScoreRow {
  id: string;
  username: string;
  npc_id: string;
  moves: number;
  time_seconds: number;
  escaped: boolean;
  difficulty_level: string;
  daily_key: string;
  created_at: string;
}

interface FragmentRow {
  id: string;
  username: string;
  npc_id: string;
  fragment_text: string;
  collected_at: string;
}

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "2-digit", month: "short", year: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
}

function formatTime(secs: number): string {
  const m = Math.floor(secs / 60).toString().padStart(2, "0");
  const s = (secs % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

const DIFF_COLOR: Record<string, string> = {
  breach: "#00ff41",
  deep_breach: "#ff6600",
  core: "#ffd700",
};

const TH = "text-left py-2 pr-3 font-normal tracking-widest text-[11px] text-gray-600 uppercase whitespace-nowrap";
const TD = "py-2 pr-3 text-[11px] align-top";

export default function AdminPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  const [tab, setTab] = useState<TabType>("users");
  const [stats, setStats] = useState<Stats | null>(null);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [usersLoaded, setUsersLoaded] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [progressLoaded, setProgressLoaded] = useState(false);
  const [progressFilter, setProgressFilter] = useState("");

  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [scoresLoaded, setScoresLoaded] = useState(false);

  const [fragments, setFragments] = useState<FragmentRow[]>([]);
  const [fragmentsLoaded, setFragmentsLoaded] = useState(false);

  const [adminAchievements, setAdminAchievements] = useState<AchievementRow[]>([]);
  const [achievementsLoaded, setAchievementsLoaded] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [backfillResult, setBackfillResult] = useState<string | null>(null);

  const uid = user?.id ?? "";

  // Gate — email-only, no is_admin check
  useEffect(() => {
    if (isLoading) return;
    if (!user || user.email !== ADMIN_EMAIL) {
      router.replace("/");
    }
  }, [user, isLoading, router]);

  // Stats on mount
  useEffect(() => {
    if (!uid) return;
    fetch(`/api/admin?userId=${uid}&section=stats`)
      .then((r) => r.json())
      .then((d) => { if (!d.error) setStats(d); })
      .catch(() => {});
  }, [uid]);

  const loadTab = useCallback((t: TabType) => {
    if (!uid) return;
    if (t === "users" && !usersLoaded) {
      fetch(`/api/admin?userId=${uid}&section=users`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) { setUsers(d); setUsersLoaded(true); } })
        .catch(() => {});
    }
    if (t === "progress" && !progressLoaded) {
      fetch(`/api/admin?userId=${uid}&section=progress`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) { setProgress(d); setProgressLoaded(true); } })
        .catch(() => {});
    }
    if (t === "scores" && !scoresLoaded) {
      fetch(`/api/admin?userId=${uid}&section=scores`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) { setScores(d); setScoresLoaded(true); } })
        .catch(() => {});
    }
    if (t === "fragments" && !fragmentsLoaded) {
      fetch(`/api/admin?userId=${uid}&section=fragments`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) { setFragments(d); setFragmentsLoaded(true); } })
        .catch(() => {});
    }
    if (t === "achievements" && !achievementsLoaded) {
      fetch(`/api/admin?userId=${uid}&section=achievements`)
        .then((r) => r.json())
        .then((d) => { if (Array.isArray(d)) { setAdminAchievements(d); setAchievementsLoaded(true); } })
        .catch(() => {});
    }
  }, [uid, usersLoaded, progressLoaded, scoresLoaded, fragmentsLoaded, achievementsLoaded]);

  useEffect(() => { loadTab(tab); }, [tab, loadTab]);

  const toggleAdmin = async (targetId: string, current: boolean) => {
    setTogglingId(targetId);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: uid, action: "toggle_admin", targetUserId: targetId, value: !current }),
      });
      if (res.ok) {
        setUsers((prev) => prev.map((u) => u.id === targetId ? { ...u, is_admin: !current } : u));
      }
    } finally {
      setTogglingId(null);
    }
  };

  if (isLoading || !user || user.email !== ADMIN_EMAIL) {
    return (
      <main className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-700 flex items-center justify-center">
        <div className="text-xs tracking-widest">CHECKING CLEARANCE...</div>
      </main>
    );
  }

  const filteredProgress = progressFilter.trim()
    ? progress.filter((r) =>
        r.username.toLowerCase().includes(progressFilter.toLowerCase()) ||
        r.npc_id.toLowerCase().includes(progressFilter.toLowerCase())
      )
    : progress;

  return (
    <main className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 px-4 py-8">
      <div className="max-w-6xl mx-auto">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-800">
          <div>
            <div className="text-xs tracking-[0.4em] text-gray-600 mb-1">DR. THORNE: PHANTOM SECTOR</div>
            <div className="text-xl font-bold tracking-widest" style={{ color: "#00ff41" }}>
              ADMIN PANEL
            </div>
          </div>
          <button
            onClick={() => router.push("/")}
            className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase border border-gray-800 px-3 py-1.5 transition-colors"
          >
            ← BACK
          </button>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
          {[
            { label: "TOTAL USERS", value: stats?.totalUsers ?? "—", color: "#d1d5db" },
            { label: "TOTAL ESCAPES", value: stats?.totalEscapes ?? "—", color: "#00ff41" },
            { label: "CORE ESCAPES", value: stats?.totalCoreEscapes ?? "—", color: "#ffd700" },
            { label: "VAULT FRAGMENTS", value: stats?.totalFragments ?? "—", color: "#ffd700" },
            { label: "ACHIEVEMENTS", value: stats?.totalAchievements ?? "—", color: "#ff6600" },
          ].map(({ label, value, color }) => (
            <div key={label} className="border border-gray-800 bg-[#0d0d0d] px-4 py-3">
              <div className="text-gray-600 text-[10px] tracking-widest mb-1">{label}</div>
              <div className="text-2xl font-bold tracking-widest" style={{ color }}>
                {value}
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-800 mb-6">
          {(["users", "progress", "scores", "fragments", "achievements"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="px-5 py-2.5 text-xs tracking-widest uppercase transition-colors"
              style={{
                color: tab === t ? "#00ff41" : "#555",
                borderBottom: tab === t ? "2px solid #00ff41" : "2px solid transparent",
              }}
            >
              {t.toUpperCase()}
            </button>
          ))}
        </div>

        {/* USERS TAB */}
        {tab === "users" && (
          <div className="overflow-x-auto">
            {!usersLoaded ? (
              <div className="text-gray-700 text-xs tracking-widest text-center py-10">LOADING...</div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className={TH}>#</th>
                    <th className={TH}>USERNAME</th>
                    <th className={TH}>EMAIL</th>
                    <th className={TH}>JOINED</th>
                    <th className={TH}>ADMIN</th>
                    <th className={TH}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b border-gray-900 hover:bg-[#0d0d0d]">
                      <td className={TD} style={{ color: "#555" }}>#{u.rank}</td>
                      <td className={TD} style={{ color: "#d1d5db" }}>{u.username}</td>
                      <td className={TD} style={{ color: "#888" }}>{u.email}</td>
                      <td className={TD} style={{ color: "#555" }}>{fmt(u.created_at)}</td>
                      <td className={TD}>
                        {u.is_admin ? (
                          <span className="border border-green-800 text-green-400 px-1.5 py-0.5 tracking-widest text-[10px]">ADMIN</span>
                        ) : (
                          <span className="text-gray-700">—</span>
                        )}
                      </td>
                      <td className={TD}>
                        {u.id === uid ? (
                          <span className="text-gray-700 text-[10px]">SELF</span>
                        ) : (
                          <button
                            onClick={() => toggleAdmin(u.id, u.is_admin)}
                            disabled={togglingId === u.id}
                            className="text-[10px] tracking-widest uppercase border px-2 py-0.5 transition-colors disabled:opacity-30"
                            style={{
                              color: u.is_admin ? "#ef4444" : "#00ff41",
                              borderColor: u.is_admin ? "#ef444440" : "#00ff4140",
                            }}
                          >
                            {togglingId === u.id ? "..." : u.is_admin ? "REVOKE" : "GRANT"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* PROGRESS TAB */}
        {tab === "progress" && (
          <div>
            <div className="mb-4">
              <input
                type="text"
                value={progressFilter}
                onChange={(e) => setProgressFilter(e.target.value)}
                placeholder="Filter by username or npc_id..."
                className="bg-[#111] border border-gray-700 text-gray-300 text-xs px-3 py-2 w-full max-w-sm font-mono tracking-widest focus:outline-none focus:border-green-700 transition-colors"
              />
            </div>
            {!progressLoaded ? (
              <div className="text-gray-700 text-xs tracking-widest text-center py-10">LOADING...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-800">
                      <th className={TH}>USERNAME</th>
                      <th className={TH}>NPC</th>
                      <th className={TH}>LEVEL</th>
                      <th className={TH}>COMPLETED</th>
                      <th className={TH}>COMPLETED AT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProgress.map((row) => (
                      <tr key={row.id} className="border-b border-gray-900 hover:bg-[#0d0d0d]">
                        <td className={TD} style={{ color: "#d1d5db" }}>{row.username}</td>
                        <td className={TD} style={{ color: "#888" }}>{row.npc_id}</td>
                        <td className={TD}>
                          <span
                            className="tracking-widest"
                            style={{ color: DIFF_COLOR[row.difficulty_level] ?? "#888" }}
                          >
                            {row.difficulty_level.toUpperCase().replace("_", " ")}
                          </span>
                        </td>
                        <td className={TD}>
                          {row.completed ? (
                            <span style={{ color: "#00ff41" }}>YES</span>
                          ) : (
                            <span style={{ color: "#ef4444" }}>NO</span>
                          )}
                        </td>
                        <td className={TD} style={{ color: "#555" }}>{fmt(row.completed_at)}</td>
                      </tr>
                    ))}
                    {filteredProgress.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-gray-700 tracking-widest">NO RESULTS</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* SCORES TAB */}
        {tab === "scores" && (
          <div className="overflow-x-auto">
            {!scoresLoaded ? (
              <div className="text-gray-700 text-xs tracking-widest text-center py-10">LOADING...</div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className={TH}>AGENT</th>
                    <th className={TH}>NPC</th>
                    <th className={TH}>LEVEL</th>
                    <th className={TH}>MOVES</th>
                    <th className={TH}>TIME</th>
                    <th className={TH}>ESCAPED</th>
                    <th className={TH}>DAILY KEY</th>
                    <th className={TH}>DATE</th>
                  </tr>
                </thead>
                <tbody>
                  {scores.map((row) => (
                    <tr key={row.id} className="border-b border-gray-900 hover:bg-[#0d0d0d]">
                      <td className={TD} style={{ color: "#d1d5db" }}>{row.username}</td>
                      <td className={TD} style={{ color: "#888" }}>{row.npc_id}</td>
                      <td className={TD}>
                        <span style={{ color: DIFF_COLOR[row.difficulty_level] ?? "#888" }}>
                          {(row.difficulty_level ?? "—").toUpperCase().replace("_", " ")}
                        </span>
                      </td>
                      <td className={TD} style={{ color: "#d1d5db" }}>{row.moves}</td>
                      <td className={TD} style={{ color: "#888" }}>{formatTime(row.time_seconds)}</td>
                      <td className={TD}>
                        {row.escaped ? (
                          <span style={{ color: "#00ff41" }}>YES</span>
                        ) : (
                          <span style={{ color: "#ef4444" }}>NO</span>
                        )}
                      </td>
                      <td className={TD} style={{ color: "#555" }}>{row.daily_key ?? "—"}</td>
                      <td className={TD} style={{ color: "#555" }}>{fmt(row.created_at)}</td>
                    </tr>
                  ))}
                  {scores.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-gray-700 tracking-widest">NO SCORES YET</td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* FRAGMENTS TAB */}
        {tab === "fragments" && (
          <div className="overflow-x-auto">
            {!fragmentsLoaded ? (
              <div className="text-gray-700 text-xs tracking-widest text-center py-10">LOADING...</div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className={TH}>AGENT</th>
                    <th className={TH}>NPC</th>
                    <th className={TH}>FRAGMENT</th>
                    <th className={TH}>COLLECTED AT</th>
                  </tr>
                </thead>
                <tbody>
                  {fragments.map((row) => (
                    <tr key={row.id} className="border-b border-gray-900 hover:bg-[#0d0d0d]">
                      <td className={TD} style={{ color: "#d1d5db" }}>{row.username}</td>
                      <td className={TD} style={{ color: "#888" }}>{row.npc_id}</td>
                      <td className={`${TD} max-w-xs`} style={{ color: "#ffd700" }}>
                        {row.fragment_text}
                      </td>
                      <td className={TD} style={{ color: "#555" }}>{fmt(row.collected_at)}</td>
                    </tr>
                  ))}
                  {fragments.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-gray-700 tracking-widest">
                        NO FRAGMENTS COLLECTED YET
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* ACHIEVEMENTS TAB */}
        {tab === "achievements" && (
          <div>
            {/* Backfill action */}
            <div className="mb-6 flex items-center gap-4 border border-gray-800 px-4 py-3">
              <button
                onClick={async () => {
                  setBackfilling(true);
                  setBackfillResult(null);
                  try {
                    const res = await fetch("/api/admin/backfill-achievements", {
                      headers: { "x-migration-secret": "dr-thorne-migrate-2026" },
                    });
                    const d = await res.json();
                    if (d.ok) {
                      setBackfillResult(`${d.badgesGranted} badge${d.badgesGranted !== 1 ? "s" : ""} granted to ${d.usersProcessed} agents`);
                      // Reload achievements list
                      setAchievementsLoaded(false);
                      fetch(`/api/admin?userId=${uid}&section=achievements`)
                        .then((r) => r.json())
                        .then((data) => { if (Array.isArray(data)) { setAdminAchievements(data); setAchievementsLoaded(true); } })
                        .catch(() => {});
                    } else {
                      setBackfillResult(`Error: ${d.error ?? "unknown"}`);
                    }
                  } catch (err) {
                    setBackfillResult(`Error: ${String(err)}`);
                  } finally {
                    setBackfilling(false);
                  }
                }}
                disabled={backfilling}
                className="text-xs tracking-widest uppercase border px-4 py-2 transition-colors disabled:opacity-30"
                style={{ color: "#ff6600", borderColor: "#ff660060" }}
              >
                {backfilling ? "RUNNING..." : "[ BACKFILL ACHIEVEMENTS ]"}
              </button>
              {backfillResult && (
                <span className="text-xs tracking-widest" style={{ color: "#00ff41" }}>
                  {backfillResult}
                </span>
              )}
            </div>
          <div className="overflow-x-auto">
            {!achievementsLoaded ? (
              <div className="text-gray-700 text-xs tracking-widest text-center py-10">LOADING...</div>
            ) : (
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-800">
                    <th className={TH}>AGENT</th>
                    <th className={TH}>ACHIEVEMENT</th>
                    <th className={TH}>UNLOCKED AT</th>
                  </tr>
                </thead>
                <tbody>
                  {adminAchievements.map((row) => (
                    <tr key={row.id} className="border-b border-gray-900 hover:bg-[#0d0d0d]">
                      <td className={TD} style={{ color: "#d1d5db" }}>{row.username}</td>
                      <td className={TD} style={{ color: "#ffd700" }}>
                        {row.achievement_id.toUpperCase().replace(/_/g, " ")}
                      </td>
                      <td className={TD} style={{ color: "#555" }}>{fmt(row.unlocked_at)}</td>
                    </tr>
                  ))}
                  {adminAchievements.length === 0 && (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-gray-700 tracking-widest">
                        NO ACHIEVEMENTS UNLOCKED YET
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
          </div>
        )}

      </div>
    </main>
  );
}
