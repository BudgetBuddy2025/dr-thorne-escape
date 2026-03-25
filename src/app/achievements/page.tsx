"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ACHIEVEMENTS, type Achievement } from "@/lib/achievements";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/lib/useLanguage";

interface AchievementWithStatus extends Achievement {
  unlocked: boolean;
  unlocked_at: string | null;
  time_seconds: number | null;
}

function fmt(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "2-digit",
  });
}

function formatTime(s: number | null): string | null {
  if (!s) return null;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

const ProgressBar = ({ unlocked, total, t }: { unlocked: number; total: number; t: (k: string) => string }) => {
  const filled = Math.round((unlocked / total) * 20);
  const empty = 20 - filled;
  return (
    <div className="font-mono text-xs tracking-widest" style={{ color: "#00ff41" }}>
      <span style={{ color: "#00ff41" }}>{"█".repeat(filled)}</span>
      <span style={{ color: "#1a1a1a" }}>{"░".repeat(empty)}</span>
      <span className="ml-2" style={{ color: "#555" }}>
        {unlocked}/{total} {t('intel_recovered')}
      </span>
    </div>
  );
};

export default function AchievementsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [achievements, setAchievements] = useState<AchievementWithStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const url = user
      ? `/api/achievements?userId=${user.id}`
      : "/api/achievements";

    fetch(url)
      .then((r) => r.json())
      .then((data) => {
        console.log("achievements fetch response:", data);
        const earnedIds = Array.isArray(data)
          ? data.filter((a: { unlocked: boolean }) => a.unlocked).map((a: { id: string }) => a.id)
          : [];
        console.log("earned badge ids:", earnedIds);
        if (Array.isArray(data)) setAchievements(data);
      })
      .catch((err) => {
        console.error("achievements fetch error:", err);
        setAchievements(
          ACHIEVEMENTS.map((a) => ({ ...a, unlocked: false, unlocked_at: null, time_seconds: null }))
        );
      })
      .finally(() => setLoading(false));
  }, [user]);

  const unlocked = achievements.filter((a) => a.unlocked).length;

  // Sort: unlocked first, then locked — so unlocked cards get lower stagger index
  const sorted = [
    ...achievements.filter((a) => a.unlocked),
    ...achievements.filter((a) => !a.unlocked),
  ];

  return (
    <>
      <style>{`
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes rarePulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 1; }
        }
        @keyframes cardEnter {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes scanlines {
          0% { background-position: 0 0; }
          100% { background-position: 0 4px; }
        }
        .label-shimmer {
          background: linear-gradient(90deg, #ffd700 0%, #fff8dc 40%, #ffd700 60%, #b8860b 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: shimmer 3s linear infinite;
        }
        .rare-accent {
          animation: rarePulse 2s ease-in-out infinite;
        }
        .card-enter {
          animation: cardEnter 0.4s ease forwards;
          opacity: 0;
        }
        .card-common:hover {
          box-shadow: 0 0 12px #00ff4130;
          border-color: #00ff4170 !important;
        }
        .card-rare {
          transform-origin: center;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .card-rare:hover {
          box-shadow: 0 0 20px #ff660040;
          transform: scale(1.01);
        }
        .card-legendary {
          transform-origin: center;
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .card-legendary:hover {
          box-shadow: 0 0 40px #ffd70030, 0 0 80px #ffd70015;
          transform: scale(1.02);
        }
        .card-legendary:hover .legendary-icon {
          filter: drop-shadow(0 0 16px #ffd700cc) !important;
        }
        .card-locked:hover {
          border-color: #2a2a2a !important;
        }
      `}</style>

      {/* Scanline overlay */}
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          background:
            "repeating-linear-gradient(transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)",
        }}
      />

      <main
        className="min-h-[100dvh] font-mono text-gray-100 px-4 py-8"
        style={{ background: "#0a0a0a", position: "relative", zIndex: 1 }}
      >
        <div className="max-w-2xl mx-auto">

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-start justify-between mb-4">
              <div>
                <div
                  className="uppercase mb-1"
                  style={{ fontSize: "9px", letterSpacing: "0.5em", color: "#333" }}
                >
                  DR. THORNE: PHANTOM SECTOR — CLASSIFIED
                </div>
                <h1
                  className="font-bold"
                  style={{
                    fontSize: "28px",
                    letterSpacing: "0.3em",
                    color: "#ffd700",
                    textShadow: "0 0 30px #ffd70040",
                  }}
                >
                  {t('achievement_dossier')}
                </h1>
              </div>
              <button
                onClick={() => router.push("/")}
                className="text-xs tracking-widest uppercase transition-all"
                style={{
                  color: "#ff4444",
                  border: "1px solid #ff0000",
                  padding: "6px 12px",
                  background: "transparent",
                  flexShrink: 0,
                  marginTop: "4px",
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.background = "#ff000015";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.background = "transparent";
                }}
              >
                {t('back')}
              </button>
            </div>

            {/* Divider */}
            <div className="mb-4" style={{ color: "#222", fontSize: "11px", letterSpacing: "0.1em" }}>
              — — — — — — — — — — — — — — — — — — — — — — —
            </div>

            {/* Progress bar */}
            {!loading && achievements.length > 0 && (
              <ProgressBar unlocked={unlocked} total={achievements.length} t={t} />
            )}
            {loading && (
              <div style={{ color: "#333", fontSize: "11px", letterSpacing: "0.3em" }}>
                {t('retrieving_data')}
              </div>
            )}
          </div>

          {/* Badge grid */}
          {loading ? (
            <div
              className="text-center py-16 tracking-widest"
              style={{ color: "#333", fontSize: "11px" }}
            >
              {t('decrypting_dossier')}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sorted.map((a, i) => {
                const timeStr = formatTime(a.time_seconds);
                const delay = `${i * 60}ms`;

                if (!a.unlocked) {
                  return (
                    <div
                      key={a.id}
                      className="card-enter card-locked relative overflow-hidden"
                      style={{
                        animationDelay: delay,
                        border: "1px solid #1a1a1a",
                        background: "#080808",
                        padding: "16px",
                        cursor: "default",
                      }}
                    >
                      {/* CLASSIFIED stamp */}
                      <div
                        aria-hidden
                        style={{
                          position: "absolute",
                          top: "50%",
                          left: "50%",
                          transform: "translate(-50%, -50%) rotate(-25deg)",
                          fontSize: "11px",
                          letterSpacing: "0.3em",
                          color: "#ff000015",
                          fontWeight: "bold",
                          pointerEvents: "none",
                          whiteSpace: "nowrap",
                          userSelect: "none",
                        }}
                      >
                        CLASSIFIED
                      </div>

                      {/* Icon + rarity tag */}
                      <div className="flex items-start justify-between mb-3">
                        <span style={{ fontSize: "28px", filter: "grayscale(1) brightness(0.25)" }}>
                          {a.icon}
                        </span>
                        <span
                          className="uppercase tracking-widest"
                          style={{
                            fontSize: "9px",
                            color: "#1f1f1f",
                            border: "1px solid #1f1f1f",
                            padding: "2px 6px",
                          }}
                        >
                          CLASSIFIED
                        </span>
                      </div>

                      {/* Redacted label */}
                      <div
                        className="font-bold tracking-widest uppercase mb-2"
                        style={{ fontSize: "12px", color: "#1f1f1f" }}
                      >
                        ████████████
                      </div>

                      {/* Redacted desc */}
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#1a1a1a",
                          lineHeight: "1.6",
                          userSelect: "none",
                        }}
                      >
                        █████ ████ ████████ █ ████ ███████████ ████
                      </div>
                    </div>
                  );
                }

                // UNLOCKED — COMMON
                if (a.rarity === "common") {
                  return (
                    <div
                      key={a.id}
                      className="card-enter card-common relative overflow-hidden transition-all"
                      style={{
                        animationDelay: delay,
                        border: "1px solid #00ff4140",
                        background: "#0a0a0a",
                        backgroundImage:
                          "linear-gradient(#00ff410a 1px, transparent 1px), linear-gradient(90deg, #00ff410a 1px, transparent 1px)",
                        backgroundSize: "20px 20px",
                        padding: "16px",
                        boxShadow: "inset 0 0 30px #00ff4105",
                      }}
                    >
                      {/* Top edge */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: "2px",
                          background: "#00ff41",
                        }}
                      />

                      {/* Icon + rarity */}
                      <div className="flex items-start justify-between mb-3">
                        <span style={{ fontSize: "32px" }}>{a.icon}</span>
                        <span
                          className="uppercase tracking-widest"
                          style={{ fontSize: "9px", color: "#00ff41", letterSpacing: "0.3em" }}
                        >
                          COMMON
                        </span>
                      </div>

                      {/* Label */}
                      <div
                        className="font-bold tracking-widest uppercase mb-1"
                        style={{ fontSize: "12px", color: "#00ff41" }}
                      >
                        {a.label}
                      </div>

                      {/* Desc */}
                      <div style={{ fontSize: "11px", color: "#4a7a55", lineHeight: "1.6" }}>
                        {a.desc}
                      </div>

                      {/* Unlock date */}
                      {a.unlocked_at && (
                        <div
                          style={{
                            marginTop: "12px",
                            paddingTop: "8px",
                            borderTop: "1px solid #00ff4126",
                            fontSize: "10px",
                            letterSpacing: "0.2em",
                            color: "#00ff4180",
                          }}
                        >
                          {t('intel_recovered')}: {fmt(a.unlocked_at).toUpperCase()}
                          {timeStr && <span className="ml-2">· {t('breach_time')}: {timeStr}</span>}
                        </div>
                      )}
                    </div>
                  );
                }

                // UNLOCKED — RARE
                if (a.rarity === "rare") {
                  return (
                    <div
                      key={a.id}
                      className="card-enter card-rare relative overflow-hidden"
                      style={{
                        animationDelay: delay,
                        border: "1px solid #ff660050",
                        borderLeft: "3px solid #ff660080",
                        background: "#0c0800",
                        padding: "16px",
                        boxShadow: "0 0 0px transparent",
                      }}
                    >
                      {/* Top edge */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          right: 0,
                          height: "2px",
                          background: "#ff6600",
                        }}
                      />

                      {/* Animated left accent */}
                      <div
                        className="rare-accent"
                        style={{
                          position: "absolute",
                          top: 0,
                          left: 0,
                          width: "3px",
                          height: "100%",
                          background: "#ff660080",
                        }}
                      />

                      {/* Corner notch */}
                      <div
                        style={{
                          position: "absolute",
                          top: 0,
                          right: 0,
                          width: 0,
                          height: 0,
                          borderStyle: "solid",
                          borderWidth: "0 18px 18px 0",
                          borderColor: "transparent #ff660060 transparent transparent",
                        }}
                      />

                      {/* Icon + rarity */}
                      <div className="flex items-start justify-between mb-3">
                        <span style={{ fontSize: "36px" }}>{a.icon}</span>
                        <span
                          className="uppercase tracking-widest"
                          style={{
                            fontSize: "9px",
                            color: "#ff6600",
                            border: "1px solid #ff660060",
                            padding: "2px 6px",
                          }}
                        >
                          RARE ◈
                        </span>
                      </div>

                      {/* Label */}
                      <div
                        className="font-bold tracking-widest uppercase mb-1"
                        style={{ fontSize: "12px", color: "#ff6600" }}
                      >
                        {a.label}
                      </div>

                      {/* Desc */}
                      <div style={{ fontSize: "11px", color: "#7a4a20", lineHeight: "1.6" }}>
                        {a.desc}
                      </div>

                      {/* Unlock date */}
                      {a.unlocked_at && (
                        <div
                          style={{
                            marginTop: "12px",
                            paddingTop: "8px",
                            borderTop: "1px solid #ff660026",
                            fontSize: "10px",
                            letterSpacing: "0.2em",
                            color: "#ff660080",
                          }}
                        >
                          {t('intel_recovered')}: {fmt(a.unlocked_at).toUpperCase()}
                          {timeStr && <span className="ml-2">· {t('breach_time')}: {timeStr}</span>}
                        </div>
                      )}
                    </div>
                  );
                }

                // UNLOCKED — LEGENDARY
                return (
                  <div
                    key={a.id}
                    className="card-enter card-legendary relative overflow-hidden"
                    style={{
                      animationDelay: delay,
                      border: "1px solid #ffd70060",
                      borderTop: "2px solid #ffd700",
                      borderBottom: "2px solid #ffd700",
                      background: "linear-gradient(135deg, #0d0a00 0%, #0a0800 50%, #0d0a00 100%)",
                      padding: "16px",
                      boxShadow: "0 0 30px #ffd70015, 0 0 60px #ffd70008",
                    }}
                  >
                    {/* Corner brackets */}
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        top: "6px",
                        left: "6px",
                        fontSize: "10px",
                        color: "#ffd70040",
                        lineHeight: 1,
                        pointerEvents: "none",
                      }}
                    >
                      ┌
                    </span>
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        top: "6px",
                        right: "6px",
                        fontSize: "10px",
                        color: "#ffd70040",
                        lineHeight: 1,
                        pointerEvents: "none",
                      }}
                    >
                      ┐
                    </span>
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        bottom: "6px",
                        left: "6px",
                        fontSize: "10px",
                        color: "#ffd70040",
                        lineHeight: 1,
                        pointerEvents: "none",
                      }}
                    >
                      └
                    </span>
                    <span
                      aria-hidden
                      style={{
                        position: "absolute",
                        bottom: "6px",
                        right: "6px",
                        fontSize: "10px",
                        color: "#ffd70040",
                        lineHeight: 1,
                        pointerEvents: "none",
                      }}
                    >
                      ┘
                    </span>

                    {/* Icon + rarity */}
                    <div className="flex items-start justify-between mb-3">
                      <span
                        className="legendary-icon"
                        style={{
                          fontSize: "42px",
                          filter: "drop-shadow(0 0 8px #ffd70080)",
                          transition: "filter 0.2s ease",
                        }}
                      >
                        {a.icon}
                      </span>
                      <span
                        className="uppercase tracking-widest"
                        style={{
                          fontSize: "9px",
                          color: "#ffd700",
                          border: "1px solid #ffd70080",
                          background: "#ffd70010",
                          padding: "2px 6px",
                        }}
                      >
                        ◈ LEGENDARY ◈
                      </span>
                    </div>

                    {/* Label — shimmer */}
                    <div
                      className="label-shimmer font-bold tracking-widest uppercase mb-1"
                      style={{ fontSize: "12px" }}
                    >
                      {a.label}
                    </div>

                    {/* Desc */}
                    <div style={{ fontSize: "11px", color: "#7a6a20", lineHeight: "1.6" }}>
                      {a.desc}
                    </div>

                    {/* Unlock date */}
                    {a.unlocked_at && (
                      <div
                        style={{
                          marginTop: "12px",
                          paddingTop: "8px",
                          borderTop: "1px solid #ffd70026",
                          fontSize: "10px",
                          letterSpacing: "0.2em",
                          color: "#ffd70080",
                        }}
                      >
                        INTEL RECOVERED: {fmt(a.unlocked_at).toUpperCase()}
                        {timeStr && <span className="ml-2">· BREACH TIME: {timeStr}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!user && !loading && (
            <div
              className="mt-8 text-center tracking-widest"
              style={{ color: "#333", fontSize: "11px" }}
            >
              {t('auth_required_dossier')}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
