"use client";

import { useState, useEffect } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/useLanguage";

interface UsernameModalProps {
  user: User;
  onComplete: (username: string) => void;
}

export default function UsernameModal({ user, onComplete }: UsernameModalProps) {
  const { t } = useLanguage();
  const [username, setUsername] = useState("");
  const [status, setStatus] = useState<"idle" | "checking" | "saving" | "error">("idle");

  // Pre-fill from Google display name if available
  useEffect(() => {
    const googleName: string =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      "";
    if (googleName) {
      const suggested = googleName
        .toLowerCase()
        .replace(/\s+/g, "_")
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 20);
      if (suggested) setUsername(suggested);
    }
  }, [user]);
  const [errorMsg, setErrorMsg] = useState("");

  const isValid = /^[a-zA-Z0-9_]{1,20}$/.test(username);

  const save = async () => {
    if (!isValid || status === "saving" || status === "checking") return;

    setStatus("checking");
    setErrorMsg("");

    // Check uniqueness
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("username", username)
      .maybeSingle();

    if (existing) {
      setErrorMsg("CALLSIGN TAKEN. Choose another.");
      setStatus("error");
      return;
    }

    setStatus("saving");
    const { error } = await supabase
      .from("profiles")
      .upsert({ id: user.id, username });

    if (error) {
      setErrorMsg(error.message);
      setStatus("error");
      return;
    }

    onComplete(username);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4">
      <div
        className="w-full max-w-sm border border-gray-700 bg-[#0a0a0a]"
        style={{ boxShadow: "0 0 40px rgba(0,255,0,0.05)" }}
      >
        <div className="h-0.5 bg-green-700/60 w-full" />

        <div className="p-6">
          <div className="text-gray-600 text-xs tracking-[0.4em] uppercase mb-1">
            DR. THORNE: PHANTOM SECTOR — IDENTITY
          </div>
          <div className="text-white font-bold text-lg tracking-widest uppercase mb-1">
            {t('choose_callsign')}
          </div>
          <div className="text-gray-500 text-xs tracking-wider mb-1">
            {t('callsign_subtitle')}
          </div>
          <div className="text-gray-700 text-xs mb-6">
            {user.email}
          </div>

          <div className="mb-4">
            <label className="text-gray-600 text-xs tracking-widest uppercase block mb-1.5">
              Callsign
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) =>
                setUsername(
                  e.target.value.replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20)
                )
              }
              onKeyDown={(e) => e.key === "Enter" && save()}
              placeholder="e.g. ghost_operator"
              autoFocus
              maxLength={20}
              className="w-full bg-[#111] border border-gray-700 text-gray-100 text-sm px-3 py-2 font-mono focus:outline-none focus:border-green-700/60 transition-colors placeholder-gray-700"
            />
            <div className="text-gray-700 text-xs mt-1">
              {t('callsign_hint')}
            </div>
          </div>

          {errorMsg && (
            <div className="text-red-500 text-xs mb-3 border border-red-900/50 px-3 py-2 bg-red-950/20">
              {errorMsg}
            </div>
          )}

          <button
            onClick={save}
            disabled={!isValid || status === "saving" || status === "checking"}
            className="w-full py-2.5 border border-green-700/60 text-green-400 text-xs font-bold tracking-widest uppercase hover:bg-green-900/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            {status === "checking"
              ? t('checking')
              : status === "saving"
              ? t('saving')
              : t('confirm_callsign')}
          </button>
        </div>
      </div>
    </div>
  );
}
