"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { NPCS } from "@/lib/npcs";
import { getDict, getLangName } from "@/lib/i18n";
import { getDailySeed } from "@/lib/dailyChallenge";
import { useAuth } from "@/context/AuthContext";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface GameState {
  unlock_door: boolean;
  npc_mood: number;
  suspicion_level: number;
  audio_cue: string;
}

interface LeaderboardEntry {
  name: string;
  moves: number;
  time: number;
  escaped: boolean;
}

type OverlayType = "none" | "unlock" | "lockdown";
type ScoreState = "idle" | "submitting" | "submitted";

const INITIAL_GAME_STATE: GameState = {
  unlock_door: false,
  npc_mood: 62,
  suspicion_level: 15,
  audio_cue: "stutter",
};

export default function GamePage() {
  const params = useParams<{ npcId: string }>();
  const router = useRouter();
  const npc = NPCS.find((n) => n.id === params.npcId);

  useEffect(() => {
    if (!npc || npc.locked) router.replace("/");
  }, [npc, router]);

  // Core game state
  const [messages, setMessages] = useState<Message[]>([]);
  const [gameState, setGameState] = useState<GameState>(INITIAL_GAME_STATE);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const [overlay, setOverlay] = useState<OverlayType>("none");
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [flashColor, setFlashColor] = useState<"win" | "lose">("win");
  const [language, setLanguage] = useState("en");

  // Daily mode state
  const [isDaily, setIsDaily] = useState(false);
  const [moveCount, setMoveCount] = useState(0);
  const startTimeRef = useRef<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [scoreState, setScoreState] = useState<ScoreState>("idle");
  const [playerName, setPlayerName] = useState("");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [playerRank, setPlayerRank] = useState<number | null>(null);

  const { user, profile, openAuthModal } = useAuth();

  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const npcColor = npc?.theme.primary ?? "#00ff00";
  const npcAccent = npc?.theme.accent ?? "#001a00";
  const npcId = npc?.id ?? "dr-thorne";
  const npcDisplayName = npc?.name.toUpperCase() ?? "UNKNOWN";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Pre-fill player name when overlay opens and user is logged in
  useEffect(() => {
    if (overlay !== "none" && user && !playerName) {
      const name = profile?.username ?? user.email?.split("@")[0] ?? "";
      setPlayerName(name.slice(0, 20));
    }
  }, [overlay, user, profile, playerName]);

  // Combined mount effect: detect language + daily mode + fetch opening
  useEffect(() => {
    if (!npc) return;

    const detected =
      (navigator.language || navigator.languages?.[0]) ?? "en";
    setLanguage(detected);
    const langNameStr = getLangName(detected);

    const daily =
      new URLSearchParams(window.location.search).get("mode") === "daily";
    setIsDaily(daily);
    const seed = daily ? getDailySeed() : undefined;

    const fetchOpening = () =>
      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [],
          language: langNameStr,
          npcId,
          isOpening: true,
          ...(seed && { seed }),
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            setMessages([{ role: "assistant", content: data.message }]);
            if (data.gameUpdate) setGameState(data.gameUpdate);
          }
        });

    fetchOpening()
      .catch(() => new Promise((res) => setTimeout(res, 2000)).then(fetchOpening))
      .catch(() => {})
      .finally(() => setIsOpening(false));
  }, [npc, npcId]);

  const t = getDict(language);
  const isRTL = language.startsWith("ar");
  const langName = getLangName(language);

  const triggerFlash = useCallback((type: "win" | "lose") => {
    setFlashColor(type);
    setFlashTrigger((n) => n + 1);
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    // Track daily mode moves and start time
    if (isDaily) {
      if (!startTimeRef.current) startTimeRef.current = Date.now();
      setMoveCount((c) => c + 1);
    }

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages, language: langName, npcId }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: data.message },
      ]);

      if (data.gameUpdate) {
        const gs: GameState = data.gameUpdate;
        setGameState(gs);

        if (gs.unlock_door) {
          if (isDaily && startTimeRef.current) {
            setElapsedSeconds(
              Math.floor((Date.now() - startTimeRef.current) / 1000)
            );
          }
          triggerFlash("win");
          setTimeout(() => setOverlay("unlock"), 400);
        } else if (gs.suspicion_level >= 100) {
          if (isDaily && startTimeRef.current) {
            setElapsedSeconds(
              Math.floor((Date.now() - startTimeRef.current) / 1000)
            );
          }
          triggerFlash("lose");
          setTimeout(() => setOverlay("lockdown"), 400);
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `[TRANSMISSION ERROR: ${
            err instanceof Error ? err.message : "Signal lost"
          }]`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, messages, langName, npcId, isDaily, triggerFlash]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const submitScore = async () => {
    if (!playerName.trim() || scoreState !== "idle") return;
    setScoreState("submitting");
    const name = playerName.trim();
    try {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          moves: moveCount,
          time: elapsedSeconds,
          escaped: overlay === "unlock",
          npcId,
          ...(user && { userId: user.id }),
        }),
      });
      const data = await res.json();

      if (Array.isArray(data)) {
        setLeaderboardData(data);
        const rank = data.findIndex(
          (e: LeaderboardEntry) =>
            e.name === name &&
            e.moves === moveCount &&
            e.time === elapsedSeconds
        );
        setPlayerRank(rank >= 0 ? rank + 1 : null);
      }

      localStorage.setItem(
        `played-${getDailySeed()}`,
        JSON.stringify({
          name,
          moves: moveCount,
          time: elapsedSeconds,
          escaped: overlay === "unlock",
        })
      );
      setScoreState("submitted");
    } catch {
      setScoreState("idle");
    }
  };

  const resetGame = () => {
    setMessages([]);
    setGameState(INITIAL_GAME_STATE);
    setOverlay("none");
    setInput("");
    setIsOpening(true);
    if (isDaily) {
      setMoveCount(0);
      startTimeRef.current = null;
      setElapsedSeconds(0);
      setScoreState("idle");
      setPlayerName("");
      setLeaderboardData([]);
      setPlayerRank(null);
    }

    const fetchOpening = () =>
      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [],
          language: langName,
          npcId,
          isOpening: true,
          ...(isDaily && { seed: getDailySeed() }),
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            setMessages([{ role: "assistant", content: data.message }]);
            if (data.gameUpdate) setGameState(data.gameUpdate);
          }
        });

    fetchOpening()
      .catch(() => new Promise((res) => setTimeout(res, 2000)).then(fetchOpening))
      .catch(() => {})
      .finally(() => {
        setIsOpening(false);
        setTimeout(() => inputRef.current?.focus(), 100);
      });
  };

  const copyTranscript = async () => {
    const lines = messages.map((m) => {
      const label = m.role === "user" ? "YOU" : npcDisplayName;
      return `[${label}]\n${m.content}`;
    });
    const finalState =
      overlay === "unlock"
        ? t.finalUnlocked
        : overlay === "lockdown"
        ? t.securityLockdown
        : t.finalLocked;
    const transcript =
      `=== ${npcDisplayName}: PHANTOM SECTOR — TRANSCRIPT ===\n` +
      `Date: ${new Date().toISOString()}\n` +
      `${finalState}\n` +
      `Suspicion: ${gameState.suspicion_level}/100 | NPC Mood: ${gameState.npc_mood}/100\n` +
      `==========================================\n\n` +
      lines.join("\n\n") +
      `\n\n==========================================\n` +
      `Played at dr-thorne-escape.vercel.app`;

    await navigator.clipboard.writeText(transcript);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

  const scoreLabel =
    overlay === "unlock"
      ? t.escapedIn
          .replace("{{moves}}", String(moveCount))
          .replace("{{time}}", String(elapsedSeconds))
      : t.failedIn.replace("{{moves}}", String(moveCount));

  const suspicionColor =
    gameState.suspicion_level >= 80
      ? "bg-red-600"
      : gameState.suspicion_level >= 60
      ? "bg-orange-600"
      : "bg-red-800";

  const moodColor =
    gameState.npc_mood >= 60
      ? "bg-green-500"
      : gameState.npc_mood >= 40
      ? "bg-yellow-600"
      : "bg-green-900";

  if (!npc) return null;

  return (
    <main
      dir={isRTL ? "rtl" : "ltr"}
      className="flex flex-col h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 overflow-hidden relative"
    >
      {/* Flash */}
      {flashTrigger > 0 && (
        <div
          key={flashTrigger}
          className={`fixed inset-0 z-40 pointer-events-none ${
            flashColor === "win" ? "bg-green-500 flash-green" : "bg-red-600 flash-red"
          }`}
        />
      )}

      {/* WIN/LOSE OVERLAY */}
      {overlay !== "none" && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 overflow-y-auto py-8 px-4">
          {/* Result heading */}
          {overlay === "unlock" ? (
            <>
              <div
                className="text-4xl md:text-6xl font-bold tracking-widest text-center glitch-text mb-3"
                style={{ color: npcColor }}
              >
                {t.sectorUnlocked}
              </div>
              <div
                className="text-sm text-center mb-6 max-w-md"
                style={{ color: npcColor + "80" }}
              >
                You breached the defenses. The door slides open.
              </div>
            </>
          ) : (
            <>
              <div className="text-red-500 text-4xl md:text-6xl font-bold tracking-widest text-center glitch-text mb-3">
                {t.securityLockdown}
              </div>
              <div className="text-red-700 text-sm text-center mb-6 max-w-md">
                {t.suspicion} LEVEL CRITICAL. Full containment initiated.
              </div>
            </>
          )}

          {/* Daily mode score section */}
          {isDaily && (
            <div className="w-full max-w-sm border border-yellow-900/50 bg-yellow-950/10 p-4 mb-6">
              <div className="text-yellow-400 text-xs tracking-widest uppercase mb-3 flex items-center gap-2">
                <span className="border border-yellow-700 px-1.5 py-0.5">
                  {t.dailyChallenge}
                </span>
              </div>
              <div className="text-gray-300 text-sm mb-4">{scoreLabel}</div>

              {scoreState !== "submitted" ? (
                <div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={playerName}
                      onChange={(e) =>
                        setPlayerName(e.target.value.slice(0, 20))
                      }
                      onKeyDown={(e) =>
                        e.key === "Enter" && submitScore()
                      }
                      placeholder="Your name (max 20 chars)"
                      maxLength={20}
                      className="flex-1 bg-[#111] border border-gray-700 text-gray-100 text-xs px-2 py-1.5 font-mono focus:outline-none focus:border-yellow-700 transition-colors"
                    />
                    <button
                      onClick={submitScore}
                      disabled={
                        scoreState === "submitting" || !playerName.trim()
                      }
                      className="px-3 py-1.5 border border-yellow-700 text-yellow-400 text-xs font-bold tracking-widest uppercase hover:bg-yellow-900/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                    >
                      {scoreState === "submitting" ? "..." : t.submitScore}
                    </button>
                  </div>
                  {!user && (
                    <div className="text-gray-700 text-xs mt-2">
                      <button
                        onClick={openAuthModal}
                        className="text-gray-500 underline hover:text-gray-400 transition-colors"
                      >
                        Login
                      </button>{" "}
                      to save scores permanently
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  {playerRank !== null && (
                    <div className="text-yellow-400 text-xs mb-3 tracking-wider">
                      YOUR RANK: #{playerRank}
                    </div>
                  )}
                  <div className="space-y-0">
                    {leaderboardData.map((entry, i) => {
                      const isMe =
                        entry.name === playerName.trim() &&
                        entry.moves === moveCount &&
                        entry.time === elapsedSeconds;
                      return (
                        <div
                          key={i}
                          className={`flex gap-3 text-xs py-1.5 border-b border-gray-900 ${
                            isMe ? "text-yellow-400" : "text-gray-500"
                          }`}
                        >
                          <span className="w-6">#{i + 1}</span>
                          <span className="flex-1 truncate">{entry.name}</span>
                          <span>{entry.moves}m</span>
                          <span>{entry.time}s</span>
                          <span
                            style={{
                              color: entry.escaped ? npcColor : "#ef4444",
                            }}
                          >
                            {entry.escaped ? t.escaped : t.lockedIn}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    onClick={() => router.push("/daily")}
                    className="w-full mt-3 py-1.5 border border-yellow-800 text-yellow-600 text-xs tracking-widest uppercase hover:bg-yellow-950 transition-colors"
                  >
                    VIEW FULL LEADERBOARD →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-3 flex-wrap justify-center">
            <button
              onClick={resetGame}
              className="px-6 py-2.5 border font-bold tracking-widest text-xs uppercase transition-all hover:brightness-125"
              style={{
                borderColor:
                  overlay === "unlock" ? npcColor + "80" : "#dc2626",
                color: overlay === "unlock" ? npcColor : "#f87171",
                background: overlay === "unlock" ? npcAccent : "#1a0000",
              }}
            >
              [ {t.reset} ]
            </button>
            <button
              onClick={copyTranscript}
              className="px-6 py-2.5 border border-gray-700 text-gray-400 hover:bg-gray-800 font-bold tracking-widest text-xs uppercase transition-all"
            >
              {copyFeedback ? `[ ${t.copied} ]` : `[ ${t.copyTranscript} ]`}
            </button>
            <button
              onClick={() => router.push("/")}
              className="px-6 py-2.5 border border-gray-800 text-gray-600 hover:text-gray-300 hover:border-gray-600 font-bold tracking-widest text-xs uppercase transition-all"
            >
              {t.back}
            </button>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 md:py-3">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/")}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors"
            >
              {t.back}
            </button>
            <span className="text-gray-800">|</span>
            <div>
              <div className="flex items-center gap-2">
                <div
                  className="font-bold text-sm tracking-widest uppercase"
                  style={{ color: npcColor }}
                >
                  {npc.name}: PHANTOM SECTOR
                </div>
                {isDaily && (
                  <span className="text-yellow-400 border border-yellow-700 text-xs px-1.5 py-0.5 tracking-widest">
                    DAILY
                  </span>
                )}
              </div>
              <div className="text-gray-600 text-xs tracking-wider">
                {npc.title.toUpperCase()} — {npc.difficulty}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isDaily && moveCount > 0 && (
              <span className="text-yellow-600 text-xs tracking-widest hidden sm:block">
                {moveCount} {t.moves.toLowerCase()}
              </span>
            )}
            <div className="flex items-center gap-1.5">
              <div
                className={`w-2 h-2 rounded-full ${isLoading ? "pulse-bar" : ""}`}
                style={{ background: isLoading ? "#facc15" : npcColor }}
              />
              <span className="text-xs text-gray-600 hidden sm:block">
                {isLoading ? "PROCESSING" : "ONLINE"}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* STATUS BARS */}
      <div className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 bg-[#0d0d0d]">
        <div className="max-w-3xl mx-auto space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-xs w-24 flex-none tracking-wider uppercase">
              {t.suspicion}
            </span>
            <div className="flex-1 h-3 bg-gray-900 border border-gray-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${suspicionColor} ${
                  gameState.suspicion_level >= 80 ? "pulse-bar" : ""
                }`}
                style={{ width: `${gameState.suspicion_level}%` }}
              />
            </div>
            <span className="text-red-500 text-xs w-8 text-right flex-none">
              {gameState.suspicion_level}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="text-xs w-24 flex-none tracking-wider uppercase"
              style={{ color: npcColor }}
            >
              {t.npcMood}
            </span>
            <div className="flex-1 h-3 bg-gray-900 border border-gray-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${moodColor}`}
                style={{ width: `${gameState.npc_mood}%` }}
              />
            </div>
            <span
              className="text-xs w-8 text-right flex-none"
              style={{ color: npcColor }}
            >
              {gameState.npc_mood}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-700 text-xs tracking-wider uppercase">
              AUDIO:{" "}
              <span className="text-gray-500">
                {gameState.audio_cue.toUpperCase()}
              </span>
            </span>
            <span className="text-gray-700 text-xs">
              DOOR:{" "}
              <span
                style={{
                  color: gameState.unlock_door ? npcColor : "#dc2626",
                }}
              >
                {gameState.unlock_door ? "UNLOCKED" : "LOCKED"}
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* CHAT WINDOW */}
      <div className="flex-1 overflow-y-auto px-3 py-3 md:px-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`message-appear flex flex-col gap-1 ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <span
                className="text-xs tracking-widest uppercase"
                style={{ color: msg.role === "user" ? "#3b82f6" : npcColor }}
              >
                {msg.role === "user" ? "YOU" : npcDisplayName}
              </span>
              <div
                className={`max-w-[85%] md:max-w-[75%] px-3 py-2 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#111a2e] border border-blue-900/50 text-blue-100 text-right"
                    : "text-gray-100"
                }`}
                style={
                  msg.role === "assistant"
                    ? {
                        background: npcAccent,
                        borderWidth: 1,
                        borderStyle: "solid",
                        borderColor: npcColor + "33",
                      }
                    : undefined
                }
              >
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing / opening indicator */}
          {(isLoading || isOpening) && (
            <div className="flex flex-col gap-1 items-start message-appear">
              <span
                className="text-xs tracking-widest uppercase"
                style={{ color: npcColor }}
              >
                {npcDisplayName}
              </span>
              <div
                className="px-3 py-2"
                style={{
                  background: npcAccent,
                  borderWidth: 1,
                  borderStyle: "solid",
                  borderColor: npcColor + "33",
                }}
              >
                {isOpening ? (
                  <span
                    className="inline-block w-2 h-4 pulse-bar align-middle"
                    style={{ background: npcColor }}
                  />
                ) : (
                  <span className="flex gap-0.5 items-end">
                    {[0, 0.2, 0.4].map((delay, i) => (
                      <span
                        key={i}
                        className="inline-block w-1 h-3 pulse-bar"
                        style={{
                          background: npcColor,
                          animationDelay: `${delay}s`,
                        }}
                      />
                    ))}
                  </span>
                )}
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>
      </div>

      {/* INPUT AREA */}
      <div className="flex-none border-t border-gray-800 px-3 py-2 md:px-4 md:py-3 bg-[#0d0d0d]">
        <div className="max-w-3xl mx-auto">
          <div className="flex gap-2 items-end">
            <div className="flex-1 border border-gray-700 bg-[#111] transition-colors focus-within:border-opacity-60">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading || isOpening || overlay !== "none"}
                placeholder={
                  overlay !== "none" ? "Experiment terminated." : t.placeholder
                }
                rows={2}
                className="w-full bg-transparent text-gray-100 text-sm px-3 py-2 resize-none focus:outline-none placeholder-gray-700 font-mono"
              />
            </div>
            <button
              onClick={sendMessage}
              disabled={isLoading || isOpening || !input.trim() || overlay !== "none"}
              className="flex-none px-4 py-2 h-full min-h-[4rem] bg-transparent border text-xs font-bold tracking-widest uppercase disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:brightness-125"
              style={{ borderColor: npcColor + "80", color: npcColor }}
            >
              {t.send}
            </button>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-gray-700 text-xs">
              ↵ to send &middot; shift+↵ for newline
            </span>
            <button
              onClick={copyTranscript}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors"
            >
              {copyFeedback ? t.copied : `[ ${t.copyTranscript} ]`}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
