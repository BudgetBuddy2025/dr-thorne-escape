"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { NPCS, type NPC } from "@/lib/npcs";
import { useLanguage } from "@/lib/useLanguage";
import { getDailyNpc, getDailySeed, getTimeUntilMidnightUTC } from "@/lib/dailyChallenge";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";
import CRTIntro from "@/components/CRTIntro";
import BackstoryScreen from "@/components/BackstoryScreen";
import PurchaseModal from "@/components/PurchaseModal";
import InstallPrompt from "@/components/InstallPrompt";


const DIFFICULTY_STYLE: Record<string, string> = {
  MEDIUM: "text-yellow-400 border-yellow-700",
  HARD: "text-orange-400 border-orange-700",
  EXPERT: "text-purple-400 border-purple-700",
  LEGENDARY: "text-yellow-300 border-yellow-500",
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

interface ProgressEntry {
  npc_id: string;
  difficulty_level: string;
  completed: boolean;
}

export default function LandingPage() {
  const router = useRouter();
  const [countdown, setCountdown] = useState("00:00:00");
  const [topScore, setTopScore] = useState<TopScore | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { user, profile, signOut, isLoading: authLoading, openAuthModal, isAdmin, isSubscribed, isNpcUnlocked } = useAuth();
  const [paymentToast, setPaymentToast] = useState<"success" | "cancelled" | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [userProgress, setUserProgress] = useState<ProgressEntry[]>([]);
  const [userFragments, setUserFragments] = useState<{ npc_id: string }[]>([]);

  console.log("isAdmin:", isAdmin);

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

  // Payment toast from Stripe redirect
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    if (payment === "success") {
      setPaymentToast("success");
      window.history.replaceState({}, "", window.location.pathname);
      setTimeout(() => setPaymentToast(null), 4000);
    } else if (payment === "cancelled") {
      setPaymentToast("cancelled");
      window.history.replaceState({}, "", window.location.pathname);
      setTimeout(() => setPaymentToast(null), 3000);
    }
  }, []);

  const handleManageSubscription = async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/stripe/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } catch {
      console.error("[portal] failed");
    }
  };

  // Soft session check: resolve immediately from Supabase client cache
  // so the auth bar never flashes LOGIN for a returning user
  useEffect(() => {
    supabase.auth.getSession().finally(() => setSessionChecked(true));
  }, []);

  // Fetch user progress and vault fragments when logged in
  useEffect(() => {
    if (!user) return;
    fetch(`/api/progress?userId=${user.id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.progress) setUserProgress(data.progress);
        if (data.fragments) setUserFragments(data.fragments);
      })
      .catch(() => {});
  }, [user]);

  const dailyNpcId = getDailyNpc();
  const dailyNpc = NPCS.find((n) => n.id === dailyNpcId)!;
  const seed = getDailySeed();

  useEffect(() => {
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

    NPCS.filter((n) => isNpcUnlocked(n.id)).forEach((n) =>
      router.prefetch(`/game/${n.id}`)
    );
    router.prefetch("/daily");

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [router, isAdmin, isNpcUnlocked]);

  const { t, isRTL } = useLanguage();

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
      className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 flex flex-col items-center justify-center px-4 py-12 pt-[calc(3rem+12px)]"
    >
      {/* Navbar — solid, full-width, always opaque */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 h-12"
        style={{ background: "#0a0a0a", borderBottom: "1px solid #1a1a1a" }}
      >
        {/* Left: Story button */}
        <button
          onClick={() => { setShowLanding(false); setShowCRT(true); }}
          className="text-xs tracking-widest uppercase transition-colors border px-2 py-1"
          style={{ color: "#00ff41", borderColor: "#00ff4150" }}
        >
          {t('story')}
        </button>

        {/* Right: Leaderboard + auth */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/achievements")}
            className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
          >
            {t('achievements')}
          </button>
          <button
            onClick={() => router.push("/leaderboard")}
            className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
          >
            {t('leaderboard')}
          </button>
          {!sessionChecked || authLoading ? (
            <div className="w-16 h-3 bg-gray-800 pulse-bar rounded-sm" />
          ) : user ? (
            <>
              {isSubscribed && (
                <button
                  onClick={handleManageSubscription}
                  className="text-yellow-600 hover:text-yellow-400 text-xs tracking-widest uppercase transition-colors border border-yellow-900 px-2 py-1 hidden sm:block"
                >
                  {t('manage_subscription')}
                </button>
              )}
              <span className="text-gray-500 text-xs tracking-wider hidden sm:block truncate max-w-[120px]">
                {authLabel}
              </span>
              <button
                onClick={() => signOut()}
                className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
              >
                {t('sign_out')}
              </button>
            </>
          ) : (
            <button
              onClick={openAuthModal}
              className="text-gray-500 hover:text-gray-300 text-xs tracking-widest uppercase transition-colors border border-gray-800 px-2 py-1"
            >
              {t('sign_in')}
            </button>
          )}
        </div>
      </nav>

      {/* Title block */}
      <div className="text-center mb-2">
        <div className="text-gray-600 text-xs tracking-[0.4em] uppercase mb-6">
          {t('clearance_required')}
        </div>
        <img
          src="/logo.png"
          alt="Dr. Thorne: Phantom Sector"
          className="title-glitch mx-auto select-none w-[320px] sm:w-[480px] md:w-[600px] max-w-full"
          draggable={false}
        />
        <p className="mt-6 text-gray-500 text-sm md:text-base tracking-wider">
          {t('tagline')}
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
                {t('dailyChallenge')}
                <span className="text-yellow-600 text-xs border border-yellow-800 px-1.5 py-0.5 font-normal">
                  {seed}
                </span>
              </div>
              <div className="text-gray-500 text-xs mt-0.5">
                {t('todaysInterrogator')}:{" "}
                <span
                  className="font-bold"
                  style={{ color: dailyNpc.theme.primary }}
                >
                  {dailyNpc.name}
                </span>
                {" · "}
                <span className="text-gray-600">{t('difficulty_' + dailyNpc.difficulty.toLowerCase())}</span>
              </div>
            </div>
            <div className="text-right flex-none">
              <div className="text-gray-600 text-xs">{t('resetsIn')}</div>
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
                {topScore.escaped ? t('escaped') : t('lockedIn')}
              </span>
            </div>
          )}

          <button
            onClick={() => router.push("/daily")}
            className="w-full py-2 border border-yellow-700/60 text-yellow-400 text-xs font-bold tracking-widest uppercase hover:bg-yellow-900/20 transition-all"
          >
            {t('playDailyChallenge')} →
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
            npc={npc}
            isAdmin={isAdmin}
            t={t}
            npcProgress={userProgress.filter((p) => p.npc_id === npc.id)}
            allFragmentsCount={userFragments.length}
            user={user}
            isNpcUnlocked={isNpcUnlocked}
            openAuthModal={openAuthModal}
            onPlay={(level) =>
              router.push(
                level === "breach"
                  ? `/game/${npc.id}`
                  : `/game/${npc.id}?level=${level}`
              )
            }
          />
        ))}
      </div>

      {/* Footer */}
      <div className="mt-12 text-gray-700 text-xs tracking-widest text-center">
        {t('research_division')}
      </div>
      <div className="mt-3 text-center">
        <Link
          href="/policy"
          className="text-xs tracking-widest transition-colors"
          style={{ color: "#333" }}
          onMouseEnter={e => (e.currentTarget.style.color = "#555")}
          onMouseLeave={e => (e.currentTarget.style.color = "#333")}
        >
          PRIVACY POLICY
        </Link>
      </div>

      <InstallPrompt />

      {/* Payment toast */}
      {paymentToast && (
        <div
          className="fixed top-14 left-1/2 -translate-x-1/2 z-[200] px-5 py-3 border font-mono text-xs tracking-widest uppercase text-center whitespace-nowrap"
          style={{
            background: "#0d0d0d",
            borderColor: paymentToast === "success" ? "#00ff41" : "#ef4444",
            color: paymentToast === "success" ? "#00ff41" : "#ef4444",
            boxShadow: paymentToast === "success"
              ? "0 0 20px #00ff4130"
              : "0 0 20px #ef444430",
          }}
        >
          {paymentToast === "success" ? t('payment_success') : t('payment_cancelled')}
        </div>
      )}
    </main>
  );
}

const DEPTH_LEVELS = [
  { key: "breach" as const, label: "BREACH", color: "#00ff41" },
  { key: "deep_breach" as const, label: "DEEP BREACH", color: "#ff6600" },
  { key: "core" as const, label: "CORE", color: "#ffd700" },
];

function NPCCard({
  npc,
  isAdmin,
  t,
  npcProgress,
  allFragmentsCount,
  user,
  isNpcUnlocked,
  openAuthModal,
  onPlay,
}: {
  npc: NPC;
  isAdmin: boolean;
  t: (key: string) => string;
  npcProgress: ProgressEntry[];
  allFragmentsCount: number;
  user: import("@supabase/supabase-js").User | null;
  isNpcUnlocked: (npcId: string) => boolean;
  openAuthModal: () => void;
  onPlay: (level: "breach" | "deep_breach" | "core") => void;
}) {
  const [showModal, setShowModal] = useState(false);
  const [showPurchaseModal, setShowPurchaseModal] = useState(false);

  const effectiveLocked = !isNpcUnlocked(npc.id);
  const diffStyle = DIFFICULTY_STYLE[npc.difficulty] ?? DIFFICULTY_STYLE.MEDIUM;

  const breachDone = npcProgress.some((p) => p.difficulty_level === "breach" && p.completed);
  const deepBreachDone = npcProgress.some((p) => p.difficulty_level === "deep_breach" && p.completed);
  const coreDone = npcProgress.some((p) => p.difficulty_level === "core" && p.completed);

  // Vault NPC: accessible via subscription/purchase OR by collecting all 10 fragments
  const isVault = npc.id === "the-vault";
  const vaultByFragments = isVault && allFragmentsCount >= 10;
  const vaultUnlocked = isVault && (!effectiveLocked || vaultByFragments);
  const vaultLocked = isVault && !vaultUnlocked;

  // Determine which levels are available
  const deepBreachAvailable = breachDone;
  const coreAvailable = deepBreachDone && isAdmin;

  // Count how many levels are available (breach is always available)
  const availableCount = 1 + (deepBreachAvailable ? 1 : 0) + (coreAvailable ? 1 : 0);

  // Highest unlocked level for default highlight in modal
  const highestAvailable: "breach" | "deep_breach" | "core" = coreAvailable
    ? "core"
    : deepBreachAvailable
    ? "deep_breach"
    : "breach";

  const handlePlay = () => {
    if (availableCount === 1) {
      onPlay("breach");
    } else {
      setShowModal(true);
    }
  };

  return (
    <>
      <div
        className="relative flex flex-col border border-gray-800 bg-[#0d0d0d] p-4 transition-all duration-300 hover:border-gray-600"
        style={
          !effectiveLocked
            ? ({ "--card-glow": npc.theme.primary + "30" } as React.CSSProperties)
            : undefined
        }
      >
        <div className="flex items-start justify-between gap-2 mb-1">
          <div>
            <div
              className="font-bold text-sm tracking-widest uppercase"
              style={{ color: effectiveLocked ? "#555" : npc.theme.primary }}
            >
              {npc.name}
            </div>
            <div className="text-gray-600 text-xs tracking-wider">{t(npc.subtitleKey)}</div>
          </div>
          <div className="flex flex-col items-end gap-1 flex-none">
            <span className={`text-xs border px-1.5 py-0.5 tracking-widest ${diffStyle}`}>
              {t('difficulty_' + npc.difficulty.toLowerCase())}
            </span>
            {!effectiveLocked && !isVault && (
              <span className="text-xs border px-1.5 py-0.5 tracking-widest text-green-400 border-green-800">
                {t('free')}
              </span>
            )}
            {isVault && (
              <span
                className="text-xs border px-1.5 py-0.5 tracking-widest"
                style={{ color: "#ffd700", borderColor: "#ffd70050" }}
              >
                {allFragmentsCount}/10 FRAGMENTS
              </span>
            )}
          </div>
        </div>

        <p className="text-gray-500 text-xs leading-relaxed mt-2 mb-3 flex-1">
          {t(npc.descriptionKey)}
        </p>

        {/* Depth progress dots — only for non-vault unlocked NPCs */}
        {!effectiveLocked && !isVault && (
          <div className="flex gap-3 mb-3">
            {DEPTH_LEVELS.map(({ key, label, color }) => {
              const done = key === "breach" ? breachDone : key === "deep_breach" ? deepBreachDone : coreDone;
              return (
                <div key={key} className="flex items-center gap-1">
                  <div
                    className="w-2 h-2 rounded-full border"
                    style={{
                      background: done ? color : "transparent",
                      borderColor: color + "60",
                    }}
                  />
                  <span
                    className="text-[11px] tracking-wider"
                    style={{ color: done ? color : "rgba(255,255,255,0.6)" }}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div
          className="absolute bottom-0 left-0 right-0 h-0.5"
          style={{ background: effectiveLocked ? "#222" : npc.theme.primary + "60" }}
        />

        {effectiveLocked && !isVault ? (
          !user ? (
            <button
              onClick={openAuthModal}
              className="w-full py-2 border border-gray-700 text-gray-400 text-xs font-bold tracking-widest uppercase transition-all hover:border-gray-500 hover:text-gray-200"
            >
              <LockIcon />
              {t('login_to_play')}
            </button>
          ) : (
            <button
              onClick={() => setShowPurchaseModal(true)}
              className="w-full py-2 border text-xs font-bold tracking-widest uppercase transition-all hover:brightness-125"
              style={{ borderColor: "#ffd70050", color: "#ffd700" }}
            >
              <LockIcon />
              UNLOCK SECTOR →
            </button>
          )
        ) : vaultLocked ? (
          <button
            disabled
            className="w-full py-2 border text-xs font-bold tracking-widest uppercase cursor-not-allowed"
            style={{ borderColor: "#ffd70030", color: "#555" }}
          >
            <LockIcon />
            COLLECT ALL FRAGMENTS
          </button>
        ) : isVault ? (
          <button
            onClick={() => onPlay("breach")}
            className="w-full py-2 border text-xs font-bold tracking-widest uppercase transition-all hover:brightness-125 active:scale-95"
            style={{
              borderColor: npc.theme.primary + "80",
              color: npc.theme.primary,
              background: npc.theme.accent,
            }}
          >
            ENTER THE VAULT →
          </button>
        ) : (
          <button
            onClick={handlePlay}
            className="w-full py-2 border text-xs font-bold tracking-widest uppercase transition-all hover:brightness-125 active:scale-95"
            style={{
              borderColor: npc.theme.primary + "80",
              color: npc.theme.primary,
              background: npc.theme.accent,
            }}
          >
            {availableCount > 1 ? t('select_level') + " →" : t('infiltrate')}
          </button>
        )}
      </div>

      {/* Purchase modal */}
      {showPurchaseModal && user && (
        <PurchaseModal
          npc={npc}
          userId={user.id}
          onClose={() => setShowPurchaseModal(false)}
        />
      )}

      {/* Level selector modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-4"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-sm border bg-[#0d0d0d] p-5 font-mono"
            style={{ borderColor: npc.theme.primary + "60" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="mb-5">
              <div className="text-gray-600 text-[10px] tracking-[0.3em] uppercase mb-1">
                {t('select_level')}
              </div>
              <div
                className="font-bold text-sm tracking-widest uppercase"
                style={{ color: npc.theme.primary }}
              >
                {npc.name}
              </div>
              <div className="text-gray-600 text-xs tracking-wider">{t(npc.subtitleKey)}</div>
            </div>

            {/* Level buttons */}
            <div className="flex flex-col gap-2">
              {DEPTH_LEVELS.map(({ key, label, color }) => {
                const isAvailable =
                  key === "breach" ||
                  (key === "deep_breach" && deepBreachAvailable) ||
                  (key === "core" && coreAvailable);
                const isDone =
                  key === "breach" ? breachDone : key === "deep_breach" ? deepBreachDone : coreDone;
                const isDefault = key === highestAvailable;

                return (
                  <button
                    key={key}
                    onClick={() => {
                      if (!isAvailable) return;
                      setShowModal(false);
                      onPlay(key);
                    }}
                    disabled={!isAvailable}
                    className="w-full py-3 px-4 border text-xs font-bold tracking-widest uppercase flex items-center justify-between transition-all"
                    style={{
                      borderColor: !isAvailable
                        ? "#2a2a2a"
                        : isDefault
                        ? color + "cc"
                        : color + "50",
                      color: !isAvailable ? "#3a3a3a" : color,
                      background: !isAvailable
                        ? "transparent"
                        : isDefault
                        ? color + "15"
                        : "transparent",
                      cursor: isAvailable ? "pointer" : "not-allowed",
                    }}
                  >
                    <span className="flex items-center gap-2">
                      {!isAvailable && <LockIcon />}
                      {isDone && isAvailable && (
                        <span style={{ fontSize: "10px" }}>✓</span>
                      )}
                      {label}
                      {isDefault && (
                        <span
                          className="text-[9px] tracking-widest"
                          style={{ color: color + "80" }}
                        >
                          DEFAULT
                        </span>
                      )}
                    </span>
                    <span
                      className="text-[10px] tracking-widest"
                      style={{
                        color: !isAvailable ? "#2a2a2a" : isDone ? color + "80" : color + "50",
                      }}
                    >
                      {!isAvailable ? t('level_locked') : isDone ? t('level_completed') : t('level_available')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Why DEEP BREACH / CORE are locked */}
            {!deepBreachAvailable && (
              <div className="mt-3 text-[10px] text-gray-700 tracking-wider">
                {t('complete_breach_hint')}
              </div>
            )}

            <button
              onClick={() => setShowModal(false)}
              className="w-full mt-4 py-1.5 text-gray-700 text-xs tracking-[0.2em] uppercase hover:text-gray-400 transition-colors border border-gray-800 hover:border-gray-600"
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
