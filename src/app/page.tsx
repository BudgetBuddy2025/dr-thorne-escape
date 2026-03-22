"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { NPCS, type NPC } from "@/lib/npcs";
import { getDict, getLangName } from "@/lib/i18n";
import { getDailyNpc, getDailySeed, getTimeUntilMidnightUTC } from "@/lib/dailyChallenge";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import CRTIntro from "@/components/CRTIntro";
import BackstoryScreen from "@/components/BackstoryScreen";

function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> } | null>(null);
  const [showIOSHint, setShowIOSHint] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    if (isIOS && isSafari) {
      setShowIOSHint(true);
      return;
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as typeof deferredPrompt);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (dismissed || (!deferredPrompt && !showIOSHint)) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setDismissed(true);
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-20 border-t border-gray-800 bg-[#0d0d0d] px-4 py-3 flex items-center justify-between gap-3">
      <div>
        <div className="text-xs text-gray-300 tracking-widest font-bold uppercase">
          Download the App
        </div>
        {showIOSHint ? (
          <div className="text-gray-600 text-xs mt-0.5">
            Tap <span className="text-gray-400">Share</span> →{" "}
            <span className="text-gray-400">Add to Home Screen</span>
          </div>
        ) : (
          <div className="text-gray-600 text-xs mt-0.5">
            Install for offline play
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 flex-none">
        {!showIOSHint && (
          <button
            onClick={handleInstall}
            className="px-3 py-1.5 border border-red-800 text-red-400 text-xs font-bold tracking-widest uppercase hover:bg-red-900/20 transition-all"
          >
            INSTALL
          </button>
        )}
        <button
          onClick={() => setDismissed(true)}
          className="text-gray-600 hover:text-gray-400 text-xs px-2 py-1"
          aria-label="Dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

const DIFFICULTY_STYLE: Record<string, string> = {
  MEDIUM: "text-yellow-400 border-yellow-700",
  HARD: "text-orange-400 border-orange-700",
  EXPERT: "text-purple-400 border-purple-700",
};

function LockIcon() {
  return (
    <svg
      width="12"
      height="14"
      viewBox="0 0 12 14"
      fill="none"
      className="inline-block mr-1 mb-0.5"
      aria-hidden="true"
    >
      <rect x="1" y="6" width="10" height="8" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <path d="M3 6V4a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

interface TopScore {
  name: string;
  moves: number;
  escaped: boolean;
}

export default function LandingPage() {
  const router = useRouter();
  const [language, setLanguage] = useState("en");
  const [countdown, setCountdown] = useState("00:00:00");
  const [topScore, setTopScore] = useState<TopScore | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { user, profile, signOut, isLoading: authLoading, openAuthModal, isAdmin } = useAuth();
  const [sessionChecked, setSessionChecked] = useState(false);

  const [showCRT, setShowCRT] = useState(false);
  const [showBackstory, setShowBackstory] = useState(false);
  const [showLanding, setShowLanding] = useState(false);

  // Determine intro state from localStorage
  useEffect(() => {
    const seen = localStorage.getItem("phantom-intro-seen");
    if (seen) {
      setShowLanding(true);
    } else {
      setShowCRT(true);
    }
  }, []);

  // Soft session check: resolve immediately from Supabase client cache
  // so the auth bar never flashes LOGIN for a returning user
  useEffect(() => {
    supabase.auth.getSession().finally(() => setSessionChecked(true));
  }, []);

  const dailyNpcId = getDailyNpc();
  const dailyNpc = NPCS.find((n) => n.id === dailyNpcId)!;
  const seed = getDailySeed();

  useEffect(() => {
    const detected =
      (navigator.language || navigator.languages?.[0]) ?? "en";
    setLanguage(detected);

    setCountdown(getTimeUntilMidnightUTC());
    timerRef.current = setInterval(
      () => setCountdown(getTimeUntilMidnightUTC()),
      1000
    );

    fetch("/api/leaderboard")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setTopScore(data[0]);
      })
      .catch(() => {});

    NPCS.filter((n) => !n.locked).forEach((n) =>
      router.prefetch(`/game/${n.id}`)
    );
    router.prefetch("/daily");

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [router]);

  const t = getDict(language);
  const isRTL = language.startsWith("ar");
  void getLangName;

  const authLabel = profile?.username ?? user?.email?.split("@")[0] ?? "";

  if (showCRT) {
    return (
      <CRTIntro
        onComplete={() => {
          localStorage.setItem("phantom-intro-seen", "1");
          setShowCRT(false);
          setShowBackstory(true);
        }}
      />
    );
  }

  if (showBackstory) {
    return (
      <BackstoryScreen
        onComplete={() => {
          setShowBackstory(false);
          setShowLanding(true);
        }}
      />
    );
  }

  if (!showLanding) return null;

  return (
    <main
      dir={isRTL ? "rtl" : "ltr"}
      className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 flex flex-col items-center justify-center px-4 py-12"
    >
      {/* Auth bar — top right */}
      <div className="fixed top-3 right-4 flex items-center gap-3 z-10">
        {!sessionChecked || authLoading ? (
          <div className="w-16 h-3 bg-gray-800 pulse-bar rounded-sm" />
        ) : user ? (
          <>
            <span className="text-gray-500 text-xs tracking-wider hidden sm:block truncate max-w-[120px]">
              {authLabel}
            </span>
            <button
              onClick={() => signOut()}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
            >
              SIGN OUT
            </button>
          </>
        ) : (
          <button
            onClick={openAuthModal}
            className="text-gray-500 hover:text-gray-300 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
          >
            LOGIN
          </button>
        )}
      </div>

      {/* Title block */}
      <div className="text-center mb-2">
        <div className="text-gray-600 text-xs tracking-[0.4em] uppercase mb-6">
          CLASSIFIED — LEVEL 5 CLEARANCE REQUIRED
        </div>
        <img
          src="/logo.png"
          alt="Dr. Thorne: Phantom Sector"
          className="title-glitch mx-auto select-none w-[320px] sm:w-[480px] md:w-[600px] max-w-full"
          draggable={false}
        />
        <p className="mt-6 text-gray-500 text-sm md:text-base tracking-wider">
          {t.tagline}
        </p>
      </div>

      <div className="w-full max-w-2xl border-t border-gray-800 my-8" />

      {/* Daily Challenge card */}
      <div className="w-full max-w-2xl mb-6">
        <div
          className="border p-4 relative card-glow"
          style={
            {
              borderColor: "#ca8a04",
              background: "#0d0b00",
              "--card-glow": "#ca8a0430",
            } as React.CSSProperties
          }
        >
          {/* Top accent bar */}
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-yellow-600/60" />

          <div className="flex items-start justify-between mb-2">
            <div>
              <div className="text-yellow-400 font-bold text-sm tracking-widest uppercase flex items-center gap-2">
                {t.dailyChallenge}
                <span className="text-yellow-600 text-xs border border-yellow-800 px-1.5 py-0.5 font-normal">
                  {seed}
                </span>
              </div>
              <div className="text-gray-500 text-xs mt-0.5">
                {t.todaysInterrogator}:{" "}
                <span
                  className="font-bold"
                  style={{ color: dailyNpc.theme.primary }}
                >
                  {dailyNpc.name}
                </span>
                {" · "}
                <span className="text-gray-600">{dailyNpc.difficulty}</span>
              </div>
            </div>
            <div className="text-right flex-none">
              <div className="text-gray-600 text-xs">{t.resetsIn}</div>
              <div className="text-yellow-400 font-bold text-sm tracking-widest">
                {countdown}
              </div>
            </div>
          </div>

          {topScore && (
            <div className="text-gray-600 text-xs mb-3">
              #1:{" "}
              <span className="text-gray-400">{topScore.name}</span>
              {" · "}
              <span>{topScore.moves} moves</span>
              {" · "}
              <span style={{ color: topScore.escaped ? dailyNpc.theme.primary : "#dc2626" }}>
                {topScore.escaped ? t.escaped : t.lockedIn}
              </span>
            </div>
          )}

          <button
            onClick={() => router.push("/daily")}
            className="w-full py-2 border border-yellow-700/60 text-yellow-400 text-xs font-bold tracking-widest uppercase hover:bg-yellow-900/20 transition-all"
          >
            {t.playDailyChallenge} →
          </button>
        </div>
      </div>

      {/* Divider */}
      <div className="w-full max-w-2xl border-t border-gray-800 mb-6" />

      {/* NPC grid */}
      <div className="w-full max-w-2xl grid grid-cols-1 md:grid-cols-2 gap-4">
        {NPCS.map((npc) => (
          <NPCCard
            key={npc.id}
            npc={{ ...npc, locked: npc.locked && !isAdmin }}
            t={t}
            onPlay={() => router.push(`/game/${npc.id}`)}
          />
        ))}
      </div>

      {/* Footer */}
      <div className="mt-12 text-gray-700 text-xs tracking-widest text-center">
        PHANTOM SECTOR RESEARCH DIVISION &nbsp;·&nbsp; CLEARANCE REQUIRED
      </div>

      <InstallBanner />
    </main>
  );
}

function NPCCard({
  npc,
  t,
  onPlay,
}: {
  npc: NPC;
  t: ReturnType<typeof getDict>;
  onPlay: () => void;
}) {
  const diffStyle = DIFFICULTY_STYLE[npc.difficulty] ?? DIFFICULTY_STYLE.MEDIUM;

  return (
    <div
      className="relative flex flex-col border border-gray-800 bg-[#0d0d0d] p-4 transition-all duration-300 hover:border-gray-600"
      style={
        !npc.locked
          ? ({ "--card-glow": npc.theme.primary + "30" } as React.CSSProperties)
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-2 mb-1">
        <div>
          <div
            className="font-bold text-sm tracking-widest uppercase"
            style={{ color: npc.locked ? "#555" : npc.theme.primary }}
          >
            {npc.name}
          </div>
          <div className="text-gray-600 text-xs tracking-wider">{npc.title}</div>
        </div>
        <div className="flex flex-col items-end gap-1 flex-none">
          <span className={`text-xs border px-1.5 py-0.5 tracking-widest ${diffStyle}`}>
            {npc.difficulty}
          </span>
          {!npc.locked && (
            <span className="text-xs border px-1.5 py-0.5 tracking-widest text-green-400 border-green-800">
              {t.free}
            </span>
          )}
        </div>
      </div>

      <p className="text-gray-500 text-xs leading-relaxed mt-2 mb-4 flex-1">
        {npc.description}
      </p>

      <div
        className="absolute bottom-0 left-0 right-0 h-0.5"
        style={{ background: npc.locked ? "#222" : npc.theme.primary + "60" }}
      />

      {npc.locked ? (
        <button
          disabled
          className="w-full py-2 border border-gray-800 text-gray-600 text-xs font-bold tracking-widest uppercase cursor-not-allowed"
        >
          <LockIcon />
          {t.locked}
        </button>
      ) : (
        <button
          onClick={onPlay}
          className="w-full py-2 border text-xs font-bold tracking-widest uppercase transition-all hover:brightness-125 active:scale-95"
          style={{
            borderColor: npc.theme.primary + "80",
            color: npc.theme.primary,
            background: npc.theme.accent,
          }}
        >
          {t.play} →
        </button>
      )}
    </div>
  );
}
