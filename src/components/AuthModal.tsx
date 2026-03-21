"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface AuthModalProps {
  onClose: () => void;
  onGuest: () => void;
}

export default function AuthModal({ onClose, onGuest }: AuthModalProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">(
    "idle"
  );
  const [errorMsg, setErrorMsg] = useState("");

  const sendMagicLink = async () => {
    const trimmed = email.trim();
    if (!trimmed || status === "loading") return;

    setStatus("loading");
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      setErrorMsg(error.message);
      setStatus("error");
    } else {
      setStatus("sent");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4">
      <div
        className="w-full max-w-sm border border-gray-700 bg-[#0a0a0a] relative"
        style={{ boxShadow: "0 0 40px rgba(255,68,68,0.1)" }}
      >
        {/* Top accent */}
        <div className="h-0.5 bg-red-700/60 w-full" />

        <div className="p-6">
          <div className="text-gray-600 text-xs tracking-[0.4em] uppercase mb-1">
            SECTOR 7 — CLASSIFIED
          </div>
          <div className="text-white font-bold text-lg tracking-widest uppercase mb-1">
            CLEARANCE PORTAL
          </div>
          <div className="text-gray-500 text-xs tracking-wider mb-6">
            Identity verification required. Access via secure link.
          </div>

          {status === "sent" ? (
            <div className="border border-green-900 bg-green-950/30 px-4 py-4 text-center">
              <div className="text-green-400 text-xs tracking-widest uppercase mb-1">
                TRANSMISSION SENT
              </div>
              <div className="text-gray-400 text-xs">
                Check your email for your access code.
              </div>
              <div className="text-gray-600 text-xs mt-2">
                Link expires in 60 minutes.
              </div>
            </div>
          ) : (
            <>
              <div className="mb-4">
                <label className="text-gray-600 text-xs tracking-widest uppercase block mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && sendMagicLink()}
                  placeholder="operator@sector7.gov"
                  autoFocus
                  className="w-full bg-[#111] border border-gray-700 text-gray-100 text-sm px-3 py-2 font-mono focus:outline-none focus:border-red-700/60 transition-colors placeholder-gray-700"
                />
              </div>

              {status === "error" && (
                <div className="text-red-500 text-xs mb-3 border border-red-900/50 px-3 py-2 bg-red-950/20">
                  TRANSMISSION FAILED: {errorMsg}
                </div>
              )}

              <button
                onClick={sendMagicLink}
                disabled={status === "loading" || !email.trim()}
                className="w-full py-2.5 border border-red-700/60 text-red-400 text-xs font-bold tracking-widest uppercase hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all mb-3"
              >
                {status === "loading" ? "TRANSMITTING..." : "SEND ACCESS CODE"}
              </button>
            </>
          )}

          <div className="border-t border-gray-800 pt-3 flex items-center justify-between">
            <button
              onClick={onGuest}
              className="text-gray-600 hover:text-gray-400 text-xs tracking-widest uppercase transition-colors"
            >
              Continue as Ghost
            </button>
            <button
              onClick={onClose}
              className="text-gray-700 hover:text-gray-500 text-xs tracking-widest uppercase transition-colors"
            >
              ✕ Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
