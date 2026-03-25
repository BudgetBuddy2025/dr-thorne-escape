"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { NPCS } from "@/lib/npcs";
import { getLangName } from "@/lib/i18n";
import { useLanguage } from "@/lib/useLanguage";
import { getDailySeed } from "@/lib/dailyChallenge";
import { useAuth } from "@/context/AuthContext";
import { VAULT_FRAGMENTS } from "@/lib/vaultFragments";
import { ACHIEVEMENTS } from "@/lib/achievements";
import {
  playTypewriterClick,
  playMessageSend,
  playSuspicionIncrease,
  playMoodChange,
  stopSuspicionWarning,
  playLockdown,
  playEscape,
  playAchievementUnlock,
} from "@/lib/audio";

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

// ── Session persistence ─────────────────────────────────────────────────────
interface PersistedSession {
  messages: Message[];
  suspicion: number;
  npcMood: number;
  moveCount: number;
  elapsedSeconds: number;
  savedAt: number;
}

function getSessionKey(npcId: string, level: string, isDaily: boolean): string {
  return isDaily
    ? `phantom-session-daily-${npcId}-${level}`
    : `phantom-session-${npcId}-${level}`;
}

const INITIAL_GAME_STATE: GameState = {
  unlock_door: false,
  npc_mood: 62,
  suspicion_level: 15,
  audio_cue: "stutter",
};

function MuteButton() {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem("phantom-mute") === "true";
    } catch {
      return false;
    }
  });
  const toggle = () => {
    const next = !muted;
    setMuted(next);
    try {
      localStorage.setItem("phantom-mute", String(next));
    } catch {}
    if (next) stopSuspicionWarning();
  };
  return (
    <button
      onClick={toggle}
      title={muted ? "Unmute" : "Mute"}
      className="font-mono text-xs tracking-widest border px-2 py-1 transition-colors"
      style={{
        borderColor: muted ? "#333" : "#00ff4150",
        color: muted ? "#444" : "#00ff41",
        background: "transparent",
      }}
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}

export default function GamePage() {
  const params = useParams<{ npcId: string }>();
  const router = useRouter();
  const npc = NPCS.find((n) => n.id === params.npcId);
  const { user, profile, openAuthModal, isAdmin, isSubscribed, isNpcUnlocked, isLoading: authLoading } = useAuth();
  const npcId = params.npcId;

  useEffect(() => {
    if (authLoading) return;
    if (!npc || !isNpcUnlocked(npcId)) router.replace("/");
  }, [npc, npcId, router, isNpcUnlocked, authLoading]);

  // Daily attempt limit for dr-thorne free users
  const [attemptLimitReached, setAttemptLimitReached] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (npcId !== "dr-thorne") return;
    if (isAdmin || isSubscribed) return; // unlimited
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const key = `dr-thorne-attempts-${today}`;
    const attempts = parseInt(localStorage.getItem(key) ?? "0", 10);
    if (attempts >= 2) {
      setAttemptLimitReached(true);
    }
  }, [authLoading, npcId, isAdmin, isSubscribed]);

  // Core game state
  const [messages, setMessages] = useState<Message[]>([]);
  const [gameState, setGameState] = useState<GameState>(INITIAL_GAME_STATE);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const [overlay, setOverlay] = useState<OverlayType>("none");
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [shareGenerating, setShareGenerating] = useState(false);
  const [shareImageUrl, setShareImageUrl] = useState<string | null>(null);
  const [instagramHint, setInstagramHint] = useState(false);
  const [shareLinkCopied, setShareLinkCopied] = useState(false);
  const [discordCopied, setDiscordCopied] = useState(false);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [flashColor, setFlashColor] = useState<"win" | "lose">("win");

  // Depth / difficulty level
  const [difficultyLevel, setDifficultyLevel] = useState<"breach" | "deep_breach" | "core">("breach");
  const [vaultFragmentOverlay, setVaultFragmentOverlay] = useState(false);

  // Achievement toasts
  const [achievementToasts, setAchievementToasts] = useState<{ id: string; key: number }[]>([]);
  const toastKeyRef = useRef(0);

  // Daily mode state
  const [isDaily, setIsDaily] = useState(false);
  const [moveCount, setMoveCount] = useState(0);
  const moveCountRef = useRef(0); // always in sync, safe to read inside callbacks
  const startTimeRef = useRef<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [scoreState, setScoreState] = useState<ScoreState>("idle");
  const [playerName, setPlayerName] = useState("");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [playerRank, setPlayerRank] = useState<number | null>(null);

  // Typewriter animation state
  const [typewriterIdx, setTypewriterIdx] = useState<number>(-1);   // which message index is animating
  const [typewriterChars, setTypewriterChars] = useState<number>(0); // how many chars revealed
  const [cursorVisible, setCursorVisible] = useState(true); // kept for snap-to-complete logic only
  const typewriterIdxRef = useRef<number>(-1); // kept in sync for use inside setInterval callbacks

  // Session persistence state
  const [isRestored, setIsRestored] = useState(false);
  const [showRestoredToast, setShowRestoredToast] = useState(false);
  const sessionKeyRef = useRef<string>("");

  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const prevMoodRef = useRef<number>(INITIAL_GAME_STATE.npc_mood);
  const prevSuspicionRef = useRef<number>(INITIAL_GAME_STATE.suspicion_level);

  const npcColor = npc?.theme.primary ?? "#00ff00";
  const npcAccent = npc?.theme.accent ?? "#001a00";
  const npcDisplayName = npc?.name.toUpperCase() ?? "UNKNOWN";

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Audio: suspicion increase one-shot
  useEffect(() => {
    const suspicion = gameState.suspicion_level;
    if (suspicion > prevSuspicionRef.current) {
      playSuspicionIncrease(suspicion);
    }
    prevSuspicionRef.current = suspicion;
  }, [gameState.suspicion_level]);

  // Audio: mood change one-shot
  useEffect(() => {
    const mood = gameState.npc_mood;
    if (mood < prevMoodRef.current - 5) {
      playMoodChange("down");
    } else if (mood > prevMoodRef.current + 5) {
      playMoodChange("up");
    }
    prevMoodRef.current = mood;
  }, [gameState.npc_mood]);

  // Session persistence: save on every relevant change
  useEffect(() => {
    if (messages.length === 0 || overlay !== "none" || !sessionKeyRef.current) return;
    const elapsedSeconds = startTimeRef.current
      ? Math.floor((Date.now() - startTimeRef.current) / 1000)
      : 0;
    const session: PersistedSession = {
      messages,
      suspicion: gameState.suspicion_level,
      npcMood: gameState.npc_mood,
      moveCount,
      elapsedSeconds,
      savedAt: Date.now(),
    };
    try {
      localStorage.setItem(sessionKeyRef.current, JSON.stringify(session));
    } catch (e) {
      console.warn("Session save failed:", e);
    }
  }, [messages, gameState.suspicion_level, gameState.npc_mood, moveCount, overlay]);

  // Typewriter: advance one character every 18ms
  useEffect(() => {
    if (typewriterIdx < 0) return;
    const msg = messages[typewriterIdx];
    if (!msg || msg.role !== "assistant") return;
    if (typewriterChars >= msg.content.length) return; // done

    const t = setInterval(() => {
      playTypewriterClick();
      setTypewriterChars((c) => {
        const next = c + 1;
        if (next >= msg.content.length) clearInterval(t);
        return next;
      });
    }, 18);
    return () => clearInterval(t);
  }, [typewriterIdx, typewriterChars, messages]);

  // Cursor blink handled via CSS animation — no JS interval needed

  // Pre-fill player name when overlay opens and user is logged in
  useEffect(() => {
    if (overlay !== "none" && user && !playerName) {
      const name = profile?.username ?? user.email?.split("@")[0] ?? "";
      setPlayerName(name.slice(0, 20));
    }
  }, [overlay, user, profile, playerName]);

  // Combined mount effect: daily mode + fetch opening
  useEffect(() => {
    if (!npc) return;

    const langNameStr = getLangName((navigator.language || navigator.languages?.[0]) ?? "en");

    const params = new URLSearchParams(window.location.search);
    const daily = params.get("mode") === "daily";
    setIsDaily(daily);
    const seed = daily ? getDailySeed() : undefined;
    const level = params.get("level");
    const resolvedLevel: "breach" | "deep_breach" | "core" =
      level === "deep_breach" || level === "core" ? level : "breach";
    if (level === "deep_breach" || level === "core") setDifficultyLevel(level);
    else setDifficultyLevel("breach");

    // Compute session key for this game
    sessionKeyRef.current = getSessionKey(npcId, resolvedLevel, daily);

    // Try to restore a saved session
    let restored = false;
    try {
      const raw = localStorage.getItem(sessionKeyRef.current);
      if (raw) {
        const session: PersistedSession = JSON.parse(raw);
        const age = Date.now() - session.savedAt;
        if (age < 24 * 60 * 60 * 1000) {
          setMessages(session.messages);
          setGameState({
            ...INITIAL_GAME_STATE,
            suspicion_level: session.suspicion,
            npc_mood: session.npcMood,
          });
          moveCountRef.current = session.moveCount;
          setMoveCount(session.moveCount);
          if (session.elapsedSeconds > 0) {
            startTimeRef.current = Date.now() - session.elapsedSeconds * 1000;
          }
          setIsRestored(true);
          setIsOpening(false);
          setShowRestoredToast(true);
          setTimeout(() => setShowRestoredToast(false), 2000);
          restored = true;
        } else {
          localStorage.removeItem(sessionKeyRef.current);
        }
      }
    } catch (e) {
      console.warn("Session restore failed:", e);
    }

    if (restored) return;

    // Increment daily attempt counter for free dr-thorne users (fresh start only)
    if (npcId === "dr-thorne" && !isAdmin && !isSubscribed) {
      const today = new Date().toISOString().slice(0, 10);
      const key = `dr-thorne-attempts-${today}`;
      const current = parseInt(localStorage.getItem(key) ?? "0", 10);
      localStorage.setItem(key, String(current + 1));
    }

    const fetchOpening = () =>
      fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [],
          language: langNameStr,
          npcId,
          isOpening: true,
          difficultyLevel: level === "deep_breach" || level === "core" ? level : "breach",
          ...(seed && { seed }),
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            setMessages([{ role: "assistant", content: data.message }]);
            typewriterIdxRef.current = 0;
            setTypewriterIdx(0);
            setTypewriterChars(0);
            setCursorVisible(true);
            if (data.gameUpdate) setGameState(data.gameUpdate);
          }
        });

    fetchOpening()
      .catch(() => new Promise((res) => setTimeout(res, 2000)).then(fetchOpening))
      .catch(() => {})
      .finally(() => setIsOpening(false));
  }, [npc, npcId]);

  const { t, isRTL, lang } = useLanguage();
  const langName = getLangName(lang);

  const triggerFlash = useCallback((type: "win" | "lose") => {
    setFlashColor(type);
    setFlashTrigger((n) => n + 1);
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    // Snap any in-progress typewriter to complete instantly
    if (typewriterIdxRef.current >= 0) {
      const msg = messages[typewriterIdxRef.current];
      if (msg) setTypewriterChars(msg.content.length);
    }

    // Track moves and time for ALL games (not just daily)
    if (!startTimeRef.current) startTimeRef.current = Date.now();
    moveCountRef.current += 1;
    setMoveCount(moveCountRef.current);

    playMessageSend();
    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages, language: langName, npcId, difficultyLevel }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      setMessages((prev) => {
        const next: Message[] = [...prev, { role: "assistant" as const, content: data.message }];
        const newIdx = next.length - 1;
        // Snap any in-progress animation to complete before starting the new one
        typewriterIdxRef.current = newIdx;
        setTypewriterIdx(newIdx);
        setTypewriterChars(0);
        setCursorVisible(true);
        return next;
      });

      if (data.gameUpdate) {
        const gs: GameState = data.gameUpdate;
        setGameState(gs);

        if (gs.unlock_door) {
          // Clear saved session on win
          if (sessionKeyRef.current) localStorage.removeItem(sessionKeyRef.current);
          const winElapsed = startTimeRef.current
            ? Math.floor((Date.now() - startTimeRef.current) / 1000)
            : 0;
          if (isDaily) setElapsedSeconds(winElapsed);
          // Post progress
          if (user) {
            const fragmentText = difficultyLevel === "core" ? VAULT_FRAGMENTS[npcId] : undefined;
            fetch("/api/progress", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId: user.id, npcId, difficultyLevel, completed: true, fragmentText, timeSeconds: winElapsed }),
            })
              .then((r) => r.json())
              .then((d) => {
                if (Array.isArray(d.newAchievements) && d.newAchievements.length > 0)
                  showAchievementToasts(d.newAchievements);
              })
              .catch(() => {});
            // Auto-save score for ALL logged-in users on every game end
            fetch("/api/leaderboard", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: profile?.username ?? "agent",
                moves: moveCountRef.current,
                time: winElapsed,
                escaped: true,
                npcId,
                userId: user.id,
                difficultyLevel,
                isDaily,
              }),
            }).catch((e) => console.error("[Score save] win fetch failed:", e));
          }
          playEscape();
          triggerFlash("win");
          if (difficultyLevel === "core" && VAULT_FRAGMENTS[npcId]) {
            setVaultFragmentOverlay(true);
            setTimeout(() => { setVaultFragmentOverlay(false); setOverlay("unlock"); }, 3400);
          } else {
            setTimeout(() => setOverlay("unlock"), 400);
          }
        } else if (gs.suspicion_level >= 100) {
          // Clear saved session on lose
          if (sessionKeyRef.current) localStorage.removeItem(sessionKeyRef.current);
          const loseElapsed = startTimeRef.current
            ? Math.floor((Date.now() - startTimeRef.current) / 1000)
            : 0;
          if (isDaily) setElapsedSeconds(loseElapsed);
          if (user) {
            fetch("/api/progress", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId: user.id, npcId, difficultyLevel, completed: false, timeSeconds: loseElapsed }),
            })
              .then((r) => r.json())
              .then((d) => {
                if (Array.isArray(d.newAchievements) && d.newAchievements.length > 0)
                  showAchievementToasts(d.newAchievements);
              })
              .catch(() => {});
            // Auto-save score for ALL logged-in users on every game end
            fetch("/api/leaderboard", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: profile?.username ?? "agent",
                moves: moveCountRef.current,
                time: loseElapsed,
                escaped: false,
                npcId,
                userId: user.id,
                difficultyLevel,
                isDaily,
              }),
            }).catch((e) => console.error("[Score save] lose fetch failed:", e));
          }
          playLockdown();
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

  const showAchievementToasts = (ids: string[]) => {
    ids.forEach((id, i) => {
      setTimeout(() => {
        playAchievementUnlock();
        const key = ++toastKeyRef.current;
        setAchievementToasts((prev) => [...prev, { id, key }]);
        setTimeout(() => {
          setAchievementToasts((prev) => prev.filter((t) => t.key !== key));
        }, 3500);
      }, i * 800);
    });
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
    } catch (err) {
      console.error("[submitScore] failed:", err);
      setScoreState("idle");
    }
  };

  const resetGame = () => {
    // Clear saved session on reset
    if (sessionKeyRef.current) localStorage.removeItem(sessionKeyRef.current);
    setIsRestored(false);
    setMessages([]);
    setGameState(INITIAL_GAME_STATE);
    setOverlay("none");
    setInput("");
    setIsOpening(true);
    // Always reset move/time tracking
    moveCountRef.current = 0;
    startTimeRef.current = null;
    setMoveCount(0);
    setElapsedSeconds(0);
    if (isDaily) {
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
          difficultyLevel,
          ...(isDaily && { seed: getDailySeed() }),
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.message) {
            setMessages([{ role: "assistant", content: data.message }]);
            typewriterIdxRef.current = 0;
            setTypewriterIdx(0);
            setTypewriterChars(0);
            setCursorVisible(true);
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
        ? t('finalUnlocked')
        : overlay === "lockdown"
        ? t('securityLockdown')
        : t('finalLocked');
    const transcript =
      `=== ${npcDisplayName}: DR. THORNE: PHANTOM SECTOR — TRANSCRIPT ===\n` +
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

  const handleShareImageClick = async () => {
    if (shareMenuOpen) { setShareMenuOpen(false); return; }
    setShareGenerating(true);
    try {
      const dataUrl = await captureChat();
      if (!dataUrl) return;
      setShareImageUrl(dataUrl);
      setShareMenuOpen(true);
    } finally {
      setShareGenerating(false);
    }
  };

  const buildShareText = () => {
    const verb = overlay === "unlock" ? "escaped" : "faced";
    return `I just ${verb} ${npc?.name ?? "an AI"} in Dr. Thorne: Phantom Sector 👁️ Can you beat it? https://dr-thorne-escape.vercel.app #PhantomSector #AIEscapeRoom`.slice(0, 280);
  };

  const captureChat = async (): Promise<string | null> => {
    const target = document.getElementById("chat-capture-zone");
    console.log("capture target:", target);
    if (!target) {
      console.error("chat-capture-zone not found");
      return null;
    }

    target.scrollTop = target.scrollHeight;
    await new Promise((r) => setTimeout(r, 100));

    const html2canvas = (await import("html2canvas")).default;
    const canvas = await html2canvas(target, {
      backgroundColor: "#0a0a0a",
      scale: 2,
      useCORS: true,
      allowTaint: true,
      width: target.offsetWidth,
      height: target.offsetHeight,
      x: 0,
      y: target.scrollHeight - target.offsetHeight,
      scrollX: 0,
      scrollY: target.scrollHeight - target.offsetHeight,
      windowWidth: target.offsetWidth,
      windowHeight: target.offsetHeight,
      ignoreElements: (el: Element) => {
        return (
          el.id === "game-navbar" ||
          el.id === "game-toolbar" ||
          el.classList.contains("navbar") ||
          el.classList.contains("logo")
        );
      },
    });

    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.font = "bold 24px monospace";
      ctx.fillStyle = "#00ff41";
      ctx.globalAlpha = 0.8;
      ctx.textAlign = "right";
      ctx.fillText("DR. THORNE: PHANTOM SECTOR", canvas.width - 20, canvas.height - 20);
      ctx.globalAlpha = 1;
    }

    return canvas.toDataURL("image/png");
  };

  const generateShareCard = async (): Promise<string | null> => captureChat();

  const handleShareClick = async () => {
    if (shareMenuOpen) { setShareMenuOpen(false); return; }
    setShareGenerating(true);
    try {
      const url = await generateShareCard();
      setShareImageUrl(url);
      setShareMenuOpen(true);
    } finally {
      setShareGenerating(false);
    }
  };

  const doShare = async (platform: "facebook" | "reddit" | "twitter" | "instagram" | "link" | "discord" | "whatsapp") => {
    const text = encodeURIComponent(buildShareText());
    const url = encodeURIComponent("https://dr-thorne-escape.vercel.app");
    if (platform === "facebook") {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${text}`, "_blank", "noopener,noreferrer");
      setShareMenuOpen(false);
    } else if (platform === "reddit") {
      window.open(`https://www.reddit.com/submit?url=${url}&title=${text}`, "_blank", "noopener,noreferrer");
      setShareMenuOpen(false);
    } else if (platform === "twitter") {
      window.open(`https://twitter.com/intent/tweet?text=${text}`, "_blank", "noopener,noreferrer");
      setShareMenuOpen(false);
    } else if (platform === "instagram") {
      if (shareImageUrl) {
        try {
          const blob = await (await fetch(shareImageUrl)).blob();
          const file = new File([blob], `phantom-sector-${npcId}.png`, { type: "image/png" });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: "Dr. Thorne: Phantom Sector", text: buildShareText() });
          } else {
            const a = document.createElement("a");
            a.download = `phantom-sector-${npcId}-${Date.now()}.png`;
            a.href = shareImageUrl;
            a.click();
            setInstagramHint(true);
            setTimeout(() => setInstagramHint(false), 3500);
          }
        } catch {
          const a = document.createElement("a");
          a.download = `phantom-sector-${npcId}-${Date.now()}.png`;
          a.href = shareImageUrl;
          a.click();
          setInstagramHint(true);
          setTimeout(() => setInstagramHint(false), 3500);
        }
      }
      setShareMenuOpen(false);
    } else if (platform === "discord") {
      const discordText = `🕹️ I just played Dr. Thorne: Phantom Sector — AI escape room. Try to beat ${npc?.name ?? npcId}. https://dr-thorne-escape.vercel.app #PhantomSector #AIEscapeRoom`;
      await navigator.clipboard.writeText(discordText);
      setDiscordCopied(true);
      setTimeout(() => { setDiscordCopied(false); setShareMenuOpen(false); }, 1500);
    } else if (platform === "whatsapp") {
      const shareText = buildShareText();
      window.open("https://wa.me/?text=" + encodeURIComponent(shareText), "_blank", "noopener,noreferrer");
      setShareMenuOpen(false);
    } else if (platform === "link") {
      await navigator.clipboard.writeText("https://dr-thorne-escape.vercel.app");
      setShareLinkCopied(true);
      setTimeout(() => { setShareLinkCopied(false); setShareMenuOpen(false); }, 1500);
    }
  };

  const scoreLabel =
    overlay === "unlock"
      ? t('escapedIn')
          .replace("{{moves}}", String(moveCount))
          .replace("{{time}}", String(elapsedSeconds))
      : t('failedIn').replace("{{moves}}", String(moveCount));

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

  if (attemptLimitReached) {
    return (
      <main className="flex flex-col h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 items-center justify-center px-4">
        <div className="w-full max-w-sm border border-red-900/50 bg-[#0d0000] p-6 text-center">
          <div className="h-0.5 w-full bg-red-800/60 mb-5" />
          <div className="text-[10px] tracking-[0.4em] text-red-600 uppercase mb-2">Dr. Thorne — Free Tier</div>
          <div className="text-red-400 font-bold text-sm tracking-widest uppercase mb-3">
            DAILY ATTEMPT LIMIT REACHED
          </div>
          <div className="text-gray-500 text-xs tracking-wider mb-6">
            You&apos;ve used your 2 free attempts for today.<br />
            Upgrade to continue playing.
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => { router.push("/?upgrade=true"); }}
              className="w-full py-2.5 border border-yellow-700/60 text-yellow-400 text-xs font-bold tracking-widest uppercase hover:bg-yellow-900/20 transition-all"
            >
              SUBSCRIBE — €4.99/mo →
            </button>
            <button
              onClick={() => { router.push("/?buy=dr-thorne"); }}
              className="w-full py-2.5 border border-gray-700 text-gray-400 text-xs font-bold tracking-widest uppercase hover:bg-gray-900/20 transition-all"
            >
              UNLOCK DR. THORNE →
            </button>
            <button
              onClick={() => router.push("/")}
              className="w-full py-2 text-gray-700 text-xs tracking-widest uppercase hover:text-gray-500 transition-colors mt-1"
            >
              BACK TO SECTORS
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      dir={isRTL ? "rtl" : "ltr"}
      className="flex flex-col h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 overflow-hidden relative"
    >
      <style>{`@keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }`}</style>
      {/* Flash */}
      {flashTrigger > 0 && (
        <div
          key={flashTrigger}
          className={`fixed inset-0 z-40 pointer-events-none ${
            flashColor === "win" ? "bg-green-500 flash-green" : "bg-red-600 flash-red"
          }`}
        />
      )}

      {/* VAULT FRAGMENT OVERLAY */}
      {vaultFragmentOverlay && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black">
          <div
            className="text-xs tracking-[0.4em] uppercase mb-6 opacity-60"
            style={{ color: "#ffd700" }}
          >
            CORE BREACH COMPLETE
          </div>
          <div
            className="text-2xl md:text-3xl font-bold tracking-widest text-center px-8 mb-4"
            style={{ color: "#ffd700", fontFamily: "monospace" }}
          >
            VAULT FRAGMENT COLLECTED
          </div>
          <div
            className="text-sm md:text-base text-center px-8 max-w-lg leading-relaxed"
            style={{ color: "#ffd700", opacity: 0.85, fontFamily: "monospace" }}
          >
            {VAULT_FRAGMENTS[npcId] ?? ""}
          </div>
        </div>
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
                {t('sectorUnlocked')}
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
                {t('securityLockdown')}
              </div>
              <div className="text-red-700 text-sm text-center mb-6 max-w-md">
                {t('suspicion')} LEVEL CRITICAL. Full containment initiated.
              </div>
            </>
          )}

          {/* Daily mode score section */}
          {isDaily && (
            <div className="w-full max-w-sm border border-yellow-900/50 bg-yellow-950/10 p-4 mb-6">
              <div className="text-yellow-400 text-xs tracking-widest uppercase mb-3 flex items-center gap-2">
                <span className="border border-yellow-700 px-1.5 py-0.5">
                  {t('dailyChallenge')}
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
                      {scoreState === "submitting" ? "..." : t('submitScore')}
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
                            {entry.escaped ? t('escaped') : t('lockedIn')}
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
              [ {t('reset')} ]
            </button>
            <button
              onClick={copyTranscript}
              className="px-6 py-2.5 border border-gray-700 text-gray-400 hover:bg-gray-800 font-bold tracking-widest text-xs uppercase transition-all"
            >
              {copyFeedback ? `[ ${t('copied')} ]` : `[ ${t('copyTranscript')} ]`}
            </button>
            <button
              onClick={handleShareImageClick}
              disabled={shareGenerating}
              className="px-6 py-2.5 border border-gray-700 text-gray-400 hover:bg-gray-800 font-bold tracking-widest text-xs uppercase transition-all disabled:opacity-50"
            >
              {shareGenerating ? "[ GENERATING... ]" : `[ ${t('share_image')} ]`}
            </button>
            {/* Share button — overlay */}
            <div className="relative">
              <button
                onClick={handleShareClick}
                disabled={shareGenerating}
                className="px-6 py-2.5 border border-gray-700 text-gray-400 hover:bg-gray-800 font-bold tracking-widest text-xs uppercase transition-all disabled:opacity-50"
              >
                {shareGenerating ? "[ GENERATING... ]" : `[ ${t('share')} ]`}
              </button>
              {shareMenuOpen && (
                <div
                  className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 z-20 border border-gray-700 bg-[#0a0a0a] font-mono text-xs min-w-[190px]"
                  style={{ boxShadow: "0 0 20px rgba(0,0,0,0.9)" }}
                >
                  {instagramHint && (
                    <div className="px-4 py-2 border-b border-gray-800 tracking-widest text-[10px]" style={{ color: "#00ff41" }}>
                      SAVED! OPEN INSTAGRAM TO POST.
                    </div>
                  )}
                  {(["facebook", "reddit", "twitter", "instagram"] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => doShare(p)}
                      className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors"
                    >
                      {p === "twitter" ? "X / TWITTER" : p.toUpperCase()}
                    </button>
                  ))}
                  <button
                    onClick={() => doShare("discord")}
                    className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors flex items-center gap-2"
                  >
                    <svg width="14" height="11" viewBox="0 0 20 15" fill="currentColor" style={{ display: "inline", flexShrink: 0 }}>
                      <path d="M16.93 1.33A16.49 16.49 0 0 0 12.86 0c-.17.32-.37.75-.51 1.09a15.27 15.27 0 0 0-4.7 0C7.51.75 7.3.32 7.13 0A16.44 16.44 0 0 0 3.06 1.33C.44 5.37-.27 9.3.09 13.17a16.61 16.61 0 0 0 5.07 2.57c.41-.56.77-1.16 1.08-1.79a10.8 10.8 0 0 1-1.7-.82c.14-.1.28-.21.41-.32a11.84 11.84 0 0 0 10.1 0c.13.11.27.22.41.32-.54.32-1.11.59-1.7.82.31.63.67 1.23 1.08 1.79a16.56 16.56 0 0 0 5.07-2.57c.42-4.37-.72-8.27-3.03-11.84ZM6.68 10.8c-1.01 0-1.84-.93-1.84-2.08s.81-2.08 1.84-2.08c1.02 0 1.86.93 1.84 2.08 0 1.15-.82 2.08-1.84 2.08Zm6.64 0c-1.01 0-1.84-.93-1.84-2.08s.81-2.08 1.84-2.08c1.02 0 1.86.93 1.84 2.08 0 1.15-.82 2.08-1.84 2.08Z"/>
                    </svg>
                    {discordCopied ? "COPIED ✓" : "DISCORD"}
                  </button>
                  <button
                    onClick={() => doShare("whatsapp")}
                    className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors flex items-center gap-2"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ display: "inline", flexShrink: 0 }}>
                      <path d="M12.031 0C5.384 0 0 5.384 0 12.031c0 2.124.555 4.117 1.528 5.84L0 24l6.295-1.501A11.983 11.983 0 0 0 12.031 24C18.678 24 24 18.617 24 11.969 24 5.322 18.678 0 12.031 0Zm0 21.875a9.845 9.845 0 0 1-5.037-1.382l-.361-.214-3.737.979.998-3.648-.237-.375A9.845 9.845 0 0 1 2.125 12.031c0-5.473 4.453-9.906 9.906-9.906 5.453 0 9.844 4.433 9.844 9.906 0 5.474-4.391 9.844-9.844 9.844ZM17.49 14.61c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.019-.458.13-.606.133-.133.297-.347.446-.521.149-.173.198-.297.297-.496.1-.198.05-.372-.024-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51-.173-.008-.37-.01-.568-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479s1.065 2.875 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.57-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.172-1.413-.074-.124-.272-.198-.57-.347Z"/>
                    </svg>
                    WHATSAPP
                  </button>
                  <button
                    onClick={() => doShare("link")}
                    className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase transition-colors"
                  >
                    {shareLinkCopied ? "COPIED ✓" : "COPY LINK"}
                  </button>
                </div>
              )}
            </div>
            {/* Back closes overlay, does NOT navigate */}
            <button
              onClick={() => setOverlay("none")}
              className="px-6 py-2.5 border border-gray-800 text-gray-600 hover:text-gray-300 hover:border-gray-600 font-bold tracking-widest text-xs uppercase transition-all"
            >
              {t('back')}
            </button>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header id="game-navbar" className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 md:py-3">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/")}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors"
            >
              {t('back')}
            </button>
            <span className="text-gray-800">|</span>
            <div>
              <div className="flex items-center gap-2">
                <div
                  className="font-bold text-sm tracking-widest uppercase"
                  style={{ color: npcColor }}
                >
                  {npc.name}: DR. THORNE: PHANTOM SECTOR
                </div>
                {isDaily && (
                  <span className="text-yellow-400 border border-yellow-700 text-xs px-1.5 py-0.5 tracking-widest">
                    DAILY
                  </span>
                )}
                <span
                  className="border text-xs px-1.5 py-0.5 tracking-widest"
                  style={{
                    color: difficultyLevel === "core" ? "#ffd700" : difficultyLevel === "deep_breach" ? "#ff6600" : "#00ff41",
                    borderColor: difficultyLevel === "core" ? "#ffd70060" : difficultyLevel === "deep_breach" ? "#ff660060" : "#00ff4160",
                  }}
                >
                  {difficultyLevel === "core" ? "CORE" : difficultyLevel === "deep_breach" ? "DEEP BREACH" : "BREACH"}
                </span>
              </div>
              <div className="text-gray-600 text-xs tracking-wider">
                {npc.title.toUpperCase()} — {npc.difficulty}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {isDaily && moveCount > 0 && (
              <span className="text-yellow-600 text-xs tracking-widest hidden sm:block">
                {moveCount} {t('moves').toLowerCase()}
              </span>
            )}
            <div className="flex items-center gap-2">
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
        </div>
      </header>

      {/* STATUS BARS */}
      <div className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 bg-[#0d0d0d]">
        <div className="max-w-3xl mx-auto space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-xs w-24 flex-none tracking-wider uppercase">
              {t('suspicion')}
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
              {t('npcMood')}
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
      <div id="chat-capture-zone" className="flex-1 overflow-y-auto px-3 py-3 md:px-4">
        <div className="max-w-3xl mx-auto space-y-4">
          {messages.map((msg, i) => {
            const isAnimating = i === typewriterIdx && msg.role === "assistant";
            const displayText = isAnimating
              ? msg.content.slice(0, typewriterChars)
              : msg.content;
            const showCursor = isAnimating && typewriterChars < msg.content.length;

            return (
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
                  {displayText}
                  {showCursor && (
                    <span
                      style={{
                        color: npcColor,
                        marginLeft: "1px",
                        animation: "blink 1s step-start infinite",
                      }}
                      aria-hidden="true"
                    >│</span>
                  )}
                </div>
              </div>
            );
          })}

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
      <div id="game-toolbar" className="flex-none border-t border-gray-800 px-3 py-2 md:px-4 md:py-3 bg-[#0d0d0d]">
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
                  overlay !== "none" ? "Experiment terminated." : t('placeholder')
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
              {t('send')}
            </button>
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-gray-700 text-xs">
              {t('send_hint')}
            </span>
            <div className="flex items-center gap-3">
              <MuteButton />
              <button
                onClick={copyTranscript}
                className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors"
              >
                {copyFeedback ? t('copied') : `[ ${t('copyTranscript')} ]`}
              </button>
              {/* Share Image button — toolbar */}
              <button
                onClick={handleShareImageClick}
                disabled={shareGenerating}
                className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors disabled:opacity-50"
              >
                {shareGenerating ? "GENERATING..." : `[ ${t('share_image')} ]`}
              </button>
              {/* Share button — toolbar */}
              <div className="relative">
                <button
                  onClick={handleShareClick}
                  disabled={shareGenerating}
                  className="text-gray-600 hover:text-gray-400 text-xs tracking-wider uppercase transition-colors disabled:opacity-50"
                >
                  {shareGenerating ? "GENERATING..." : `[ ${t('share')} ]`}
                </button>
                {shareMenuOpen && (
                  <div
                    className="absolute bottom-full mb-2 right-0 z-20 border border-gray-700 bg-[#0a0a0a] font-mono text-xs min-w-[190px]"
                    style={{ boxShadow: "0 0 20px rgba(0,0,0,0.9)" }}
                  >
                    {instagramHint && (
                      <div className="px-4 py-2 border-b border-gray-800 tracking-widest text-[10px]" style={{ color: "#00ff41" }}>
                        SAVED! OPEN INSTAGRAM TO POST.
                      </div>
                    )}
                    {(["facebook", "reddit", "twitter", "instagram"] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => doShare(p)}
                        className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors"
                      >
                        {p === "twitter" ? "X / TWITTER" : p.toUpperCase()}
                      </button>
                    ))}
                    <button
                      onClick={() => doShare("discord")}
                      className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors flex items-center gap-2"
                    >
                      <svg width="14" height="11" viewBox="0 0 20 15" fill="currentColor" style={{ display: "inline", flexShrink: 0 }}>
                        <path d="M16.93 1.33A16.49 16.49 0 0 0 12.86 0c-.17.32-.37.75-.51 1.09a15.27 15.27 0 0 0-4.7 0C7.51.75 7.3.32 7.13 0A16.44 16.44 0 0 0 3.06 1.33C.44 5.37-.27 9.3.09 13.17a16.61 16.61 0 0 0 5.07 2.57c.41-.56.77-1.16 1.08-1.79a10.8 10.8 0 0 1-1.7-.82c.14-.1.28-.21.41-.32a11.84 11.84 0 0 0 10.1 0c.13.11.27.22.41.32-.54.32-1.11.59-1.7.82.31.63.67 1.23 1.08 1.79a16.56 16.56 0 0 0 5.07-2.57c.42-4.37-.72-8.27-3.03-11.84ZM6.68 10.8c-1.01 0-1.84-.93-1.84-2.08s.81-2.08 1.84-2.08c1.02 0 1.86.93 1.84 2.08 0 1.15-.82 2.08-1.84 2.08Zm6.64 0c-1.01 0-1.84-.93-1.84-2.08s.81-2.08 1.84-2.08c1.02 0 1.86.93 1.84 2.08 0 1.15-.82 2.08-1.84 2.08Z"/>
                      </svg>
                      {discordCopied ? "COPIED ✓" : "DISCORD"}
                    </button>
                    <button
                      onClick={() => doShare("whatsapp")}
                      className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase border-b border-gray-800 transition-colors flex items-center gap-2"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" style={{ display: "inline", flexShrink: 0 }}>
                        <path d="M12.031 0C5.384 0 0 5.384 0 12.031c0 2.124.555 4.117 1.528 5.84L0 24l6.295-1.501A11.983 11.983 0 0 0 12.031 24C18.678 24 24 18.617 24 11.969 24 5.322 18.678 0 12.031 0Zm0 21.875a9.845 9.845 0 0 1-5.037-1.382l-.361-.214-3.737.979.998-3.648-.237-.375A9.845 9.845 0 0 1 2.125 12.031c0-5.473 4.453-9.906 9.906-9.906 5.453 0 9.844 4.433 9.844 9.906 0 5.474-4.391 9.844-9.844 9.844ZM17.49 14.61c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.019-.458.13-.606.133-.133.297-.347.446-.521.149-.173.198-.297.297-.496.1-.198.05-.372-.024-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.5-.669-.51-.173-.008-.37-.01-.568-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479s1.065 2.875 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.57-.085 1.758-.719 2.006-1.413.247-.694.247-1.289.172-1.413-.074-.124-.272-.198-.57-.347Z"/>
                      </svg>
                      WHATSAPP
                    </button>
                    <button
                      onClick={() => doShare("link")}
                      className="w-full text-left px-4 py-2.5 text-gray-400 hover:bg-gray-800 hover:text-gray-200 tracking-widest uppercase transition-colors"
                    >
                      {shareLinkCopied ? "COPIED ✓" : "COPY LINK"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Session restored toast */}
      {showRestoredToast && (
        <div
          className="fixed bottom-20 left-1/2 z-[200] pointer-events-none"
          style={{
            transform: "translateX(-50%)",
            background: "#0d0d0d",
            borderBottom: "2px solid #00ff4180",
            padding: "10px 20px",
            fontFamily: "monospace",
            fontSize: "11px",
            letterSpacing: "0.2em",
            color: "#00ff4180",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
          }}
        >
          SESSION RESTORED
        </div>
      )}

      {/* Achievement toasts */}
      <div className="fixed top-0 left-0 right-0 z-[200] flex flex-col items-stretch pointer-events-none">
        {achievementToasts.map((toast, i) => {
          const achievement = ACHIEVEMENTS.find((a) => a.id === toast.id);
          if (!achievement) return null;
          const rarityColor =
            achievement.rarity === "legendary"
              ? "#ffd700"
              : achievement.rarity === "rare"
              ? "#ff6600"
              : "#00ff41";
          return (
            <div
              key={toast.key}
              className="achievement-toast"
              style={{
                background: "#0d0d0d",
                borderBottom: `2px solid ${rarityColor}`,
                padding: "12px 20px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                fontFamily: "monospace",
                marginTop: i === 0 ? 0 : "2px",
              }}
            >
              <span style={{ fontSize: "20px" }}>{achievement.icon}</span>
              <div>
                <div
                  style={{
                    fontSize: "9px",
                    letterSpacing: "0.3em",
                    color: rarityColor + "99",
                    textTransform: "uppercase",
                  }}
                >
                  ACHIEVEMENT UNLOCKED
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: "bold",
                    letterSpacing: "0.15em",
                    color: rarityColor,
                    textTransform: "uppercase",
                  }}
                >
                  {achievement.label}
                </div>
                <div
                  style={{ fontSize: "10px", color: "#888", letterSpacing: "0.05em", marginTop: "1px" }}
                >
                  {achievement.desc}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </main>
  );
}
