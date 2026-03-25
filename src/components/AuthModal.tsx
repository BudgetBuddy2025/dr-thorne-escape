"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/useLanguage";

interface AuthModalProps {
  onClose: () => void;
  onGuest: () => void;
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
      />
    </svg>
  );
}

function DiscordIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="white" aria-hidden="true">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export default function AuthModal({ onClose, onGuest }: AuthModalProps) {
  const [status, setStatus] = useState<"idle" | "google-loading" | "discord-loading">("idle");
  const { t } = useLanguage();

  const signInWithGoogle = async () => {
    if (status !== "idle") return;
    setStatus("google-loading");
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: window.location.origin + "/auth/callback",
      },
    });
  };

  const signInWithDiscord = async () => {
    if (status !== "idle") return;
    setStatus("discord-loading");
    await supabase.auth.signInWithOAuth({
      provider: "discord",
      options: {
        redirectTo: window.location.origin + "/auth/callback",
      },
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4">
      <div
        className="w-full max-w-sm border border-gray-700 bg-[#0a0a0a] relative"
        style={{ boxShadow: "0 0 40px rgba(255,68,68,0.1)" }}
      >
        <div className="h-0.5 bg-red-700/60 w-full" />

        <div className="p-6">
          <div className="text-gray-600 text-xs tracking-[0.4em] uppercase mb-1">
            DR. THORNE: PHANTOM SECTOR — CLASSIFIED
          </div>
          <div className="text-white font-bold text-lg tracking-widest uppercase mb-1">
            {t('sign_in_title')}
          </div>
          <div className="text-gray-500 text-xs tracking-wider mb-6">
            {t('sign_in_subtitle')}
          </div>

          {/* Google */}
          <button
            onClick={signInWithGoogle}
            disabled={status !== "idle"}
            className="w-full flex items-center justify-center gap-3 py-3 mb-3 border font-mono text-xs tracking-widest uppercase text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: "#1a1a1a",
              borderColor: status === "google-loading" ? "#666" : "#333",
            }}
            onMouseEnter={(e) => {
              if (status === "idle") (e.currentTarget.style.borderColor = "#666");
            }}
            onMouseLeave={(e) => {
              if (status !== "google-loading") (e.currentTarget.style.borderColor = "#333");
            }}
          >
            <GoogleIcon />
            {status === "google-loading" ? t('redirecting') : t('continue_google')}
          </button>

          {/* Discord */}
          <button
            onClick={signInWithDiscord}
            disabled={status !== "idle"}
            className="w-full flex items-center justify-center gap-3 py-3 font-mono text-xs tracking-widest uppercase text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: status === "discord-loading" ? "#4752C4" : "#5865F2",
              border: "1px solid transparent",
            }}
            onMouseEnter={(e) => {
              if (status === "idle") (e.currentTarget.style.background = "#4752C4");
            }}
            onMouseLeave={(e) => {
              if (status !== "discord-loading") (e.currentTarget.style.background = "#5865F2");
            }}
          >
            <DiscordIcon />
            {status === "discord-loading" ? t('redirecting') : t('continue_discord')}
          </button>

          <div className="border-t border-gray-800 mt-6 pt-4 flex items-center justify-between">
            <button
              onClick={onGuest}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors"
            >
              {t('continue_guest')}
            </button>
            <button
              onClick={onClose}
              className="text-gray-700 hover:text-gray-500 text-xs tracking-widest uppercase transition-colors"
            >
              ✕ {t('close')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
