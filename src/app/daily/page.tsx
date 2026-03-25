"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  getDailyNpc,
  getDailySeed,
  getTimeUntilMidnightUTC,
} from "@/lib/dailyChallenge";
import { NPCS } from "@/lib/npcs";
import { useLanguage } from "@/lib/useLanguage";
import { useAuth } from "@/context/AuthContext";

interface LeaderboardEntry {
  name: string;
  moves: number;
  time: number;
  escaped: boolean;
}

interface PlayedEntry {
  name: string;
  moves: number;
  time: number;
  escaped: boolean;
}

export default function DailyPage() {
  const router = useRouter();
  const { isAdmin } = useAuth();
  const { t, isRTL } = useLanguage();
  const [countdown, setCountdown] = useState("00:00:00");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [alreadyPlayed, setAlreadyPlayed] = useState<PlayedEntry | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const npcId = getDailyNpc();
  const npc = NPCS.find((n) => n.id === npcId)!;
  const seed = getDailySeed();

  useEffect(() => {
    // Check localStorage for already-played state (admins always get the play button)
    if (!isAdmin) {
      try {
        const stored = localStorage.getItem(`played-${seed}`);
        if (stored) setAlreadyPlayed(JSON.parse(stored));
      } catch {}
    }

    // Countdown timer
    setCountdown(getTimeUntilMidnightUTC());
    timerRef.current = setInterval(
      () => setCountdown(getTimeUntilMidnightUTC()),
      1000
    );

    // Fetch leaderboard
    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data)) setLeaderboard(data);
      })
      .catch(() => {})
      .finally(() => setLoadingBoard(false));

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [seed]);

  const formatScore = (entry: PlayedEntry | LeaderboardEntry) => {
    const tmpl = entry.escaped ? t('escapedIn') : t('failedIn');
    return tmpl
      .replace("{{moves}}", String(entry.moves))
      .replace("{{time}}", String(entry.time));
  };

  return (
    <main
      dir={isRTL ? "rtl" : "ltr"}
      className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 flex flex-col items-center px-4 py-8"
    >
      {/* Back + header */}
      <div className="w-full max-w-2xl mb-6">
        <button
          onClick={() => router.push("/")}
          className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors mb-4 block"
        >
          {t('back')}
        </button>
        <div className="border-b border-yellow-900/40 pb-4">
          <div className="text-yellow-400 font-bold text-2xl tracking-widest uppercase">
            {t('daily_challenge')}
          </div>
          <div className="text-gray-600 text-xs tracking-widest mt-1">
            {seed}
          </div>
        </div>
      </div>

      {/* Today's NPC card */}
      <div className="w-full max-w-2xl mb-8">
        <div
          className="border p-5 relative"
          style={{
            borderColor: npc.theme.primary + "50",
            background: npc.theme.accent,
          }}
        >
          {/* Accent bar top */}
          <div
            className="absolute top-0 left-0 right-0 h-0.5"
            style={{ background: npc.theme.primary + "80" }}
          />

          <div className="flex items-start justify-between mb-3">
            <div>
              <div className="text-gray-500 text-xs tracking-widest uppercase mb-1">
                {t('todaysInterrogator')}
              </div>
              <div
                className="font-bold text-2xl tracking-widest uppercase"
                style={{ color: npc.theme.primary }}
              >
                {npc.name}
              </div>
              <div className="text-gray-500 text-xs mt-0.5">{t(npc.subtitleKey)}</div>
            </div>
            <div className="flex flex-col items-end gap-1.5 flex-none">
              <span className="text-yellow-400 border border-yellow-700 text-xs px-2 py-0.5 tracking-widest">
                {t('daily_challenge')}
              </span>
              <span className="text-gray-600 text-xs border border-gray-800 px-2 py-0.5">
                {t('difficulty_' + npc.difficulty.toLowerCase())}
              </span>
            </div>
          </div>

          <p className="text-gray-400 text-xs leading-relaxed mb-4">
            {t(npc.descriptionKey)}
          </p>

          {/* Countdown */}
          <div className="flex items-center gap-2 mb-4">
            <span className="text-gray-600 text-xs tracking-wider uppercase">
              {t('resetsIn')}
            </span>
            <span className="text-yellow-400 font-bold text-sm tracking-widest">
              {countdown}
            </span>
          </div>

          {/* Already played */}
          {alreadyPlayed ? (
            <div>
              <div className="text-gray-500 text-xs mb-3 border border-gray-800 px-3 py-2 bg-[#0a0a0a]">
                {formatScore(alreadyPlayed)}
              </div>
              <button
                disabled
                className="w-full py-2.5 border border-gray-800 text-gray-600 text-xs font-bold tracking-widest uppercase cursor-not-allowed"
              >
                {t('comeBackTomorrow')}
              </button>
            </div>
          ) : (
            <button
              onClick={() => router.push(`/game/${npcId}?mode=daily`)}
              className="w-full py-2.5 border text-xs font-bold tracking-widest uppercase transition-all hover:brightness-125 active:scale-[0.99]"
              style={{
                borderColor: npc.theme.primary + "80",
                color: npc.theme.primary,
              }}
            >
              {t('playDailyChallenge')} →
            </button>
          )}
        </div>
      </div>

      {/* Leaderboard */}
      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-800">
          <div className="text-gray-600 text-xs tracking-widest uppercase">
            {t('leaderboard')} — {seed}
          </div>
          <button
            onClick={() => router.push("/leaderboard")}
            className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors"
          >
            {t('view_full_leaderboard')} →
          </button>
        </div>

        {loadingBoard ? (
          <div className="text-gray-700 text-xs text-center py-10">
            {t('loading')}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="text-gray-700 text-xs text-center py-10 border border-gray-800">
            {t('no_entries_yet')}
          </div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="text-gray-600 border-b border-gray-800">
                <th className="text-left py-2 pr-4 font-normal tracking-widest">
                  {t('rank')}
                </th>
                <th className="text-left py-2 pr-4 font-normal tracking-widest">
                  {t('col_name')}
                </th>
                <th className="text-left py-2 pr-4 font-normal tracking-widest">
                  {t('moves')}
                </th>
                <th className="text-left py-2 pr-4 font-normal tracking-widest">
                  {t('time')}
                </th>
                <th className="text-left py-2 font-normal tracking-widest">
                  {t('col_status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.map((entry, i) => {
                const isMe =
                  alreadyPlayed &&
                  alreadyPlayed.name === entry.name &&
                  alreadyPlayed.moves === entry.moves &&
                  alreadyPlayed.time === entry.time;
                return (
                  <tr
                    key={i}
                    className={`border-b border-gray-900 ${
                      isMe ? "bg-yellow-950/20" : ""
                    }`}
                  >
                    <td className="py-2 pr-4 text-gray-600">
                      {isMe ? (
                        <span className="text-yellow-500">#{i + 1}</span>
                      ) : (
                        `#${i + 1}`
                      )}
                    </td>
                    <td
                      className="py-2 pr-4"
                      style={{ color: isMe ? "#facc15" : "#d1d5db" }}
                    >
                      {entry.name}
                    </td>
                    <td className="py-2 pr-4 text-gray-400">{entry.moves}</td>
                    <td className="py-2 pr-4 text-gray-400">{entry.time}s</td>
                    <td
                      className="py-2 font-bold tracking-wider"
                      style={{
                        color: entry.escaped ? npc.theme.primary : "#dc2626",
                      }}
                    >
                      {entry.escaped ? t('escaped') : t('lockedIn')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
