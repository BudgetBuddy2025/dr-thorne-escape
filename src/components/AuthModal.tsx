"use client";

import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";

interface AuthModalProps {
  onClose: () => void;
  onGuest: () => void;
}

const STORAGE_KEY = "phantom_email";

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

export default function AuthModal({ onClose, onGuest }: AuthModalProps) {
  const [screen, setScreen] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [isReturning, setIsReturning] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "google-loading" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setEmail(saved);
        setIsReturning(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (screen === "code") {
      setTimeout(() => codeInputRef.current?.focus(), 50);
    }
  }, [screen]);

  const signInWithGoogle = async () => {
    if (status !== "idle") return;
    setStatus("google-loading");
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: "https://dr-thorne-escape.vercel.app/auth/callback",
      },
    });
  };

  const sendCode = async () => {
    const trimmed = email.trim();
    if (!trimmed || status !== "idle") return;

    setStatus("loading");
    setErrorMsg("");

    const { error } = await supabase.auth.signInWithOtp({
      email: trimmed,
      options: { shouldCreateUser: true },
    });

    if (error) {
      setErrorMsg(error.message);
      setStatus("error");
    } else {
      try {
        localStorage.setItem(STORAGE_KEY, trimmed);
      } catch {}
      setStatus("idle");
      setScreen("code");
    }
  };

  const verifyCode = async () => {
    const trimmed = code.trim();
    if (trimmed.length < 8 || status !== "idle") return;

    setStatus("loading");
    setErrorMsg("");

    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: trimmed,
      type: "email",
    });

    if (error) {
      setErrorMsg("Invalid or expired code. Try again.");
      setStatus("error");
    } else {
      onClose();
    }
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
            PHANTOM SECTOR — CLASSIFIED
          </div>
          <div className="text-white font-bold text-lg tracking-widest uppercase mb-1">
            CLEARANCE PORTAL
          </div>
          <div className="text-gray-500 text-xs tracking-wider mb-5">
            Identity verification required.
          </div>

          {screen === "email" ? (
            <>
              {/* Google button */}
              <button
                onClick={signInWithGoogle}
                disabled={status !== "idle"}
                className="w-full flex items-center justify-center gap-3 py-3 mb-5 border font-mono text-xs tracking-widest uppercase text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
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
                {status === "google-loading" ? "REDIRECTING..." : "CONTINUE WITH GOOGLE"}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 mb-5">
                <div className="flex-1 h-px bg-gray-800" />
                <span className="text-gray-700 text-xs tracking-widest">
                  or continue with email
                </span>
                <div className="flex-1 h-px bg-gray-800" />
              </div>

              {/* Email OTP */}
              <div className="mb-4">
                <label className="text-gray-600 text-xs tracking-widest uppercase block mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setIsReturning(false);
                    setErrorMsg("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && sendCode()}
                  placeholder="operator@phantomsector.gov"
                  autoFocus
                  className="w-full bg-[#111] border border-gray-700 text-gray-100 text-sm px-3 py-2 font-mono focus:outline-none focus:border-red-700/60 transition-colors placeholder-gray-700"
                />
                {isReturning && (
                  <div className="text-gray-600 text-xs mt-1.5">
                    Welcome back. One click to re-enter.
                  </div>
                )}
              </div>

              {errorMsg && (
                <div className="text-red-500 text-xs mb-3 border border-red-900/50 px-3 py-2 bg-red-950/20">
                  TRANSMISSION FAILED: {errorMsg}
                </div>
              )}

              <button
                onClick={sendCode}
                disabled={status !== "idle" || !email.trim()}
                className="w-full py-2.5 border border-red-700/60 text-red-400 text-xs font-bold tracking-widest uppercase hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all mb-4"
              >
                {status === "loading" ? "TRANSMITTING..." : "SEND ACCESS CODE"}
              </button>
            </>
          ) : (
            <>
              <div className="text-gray-500 text-xs tracking-wider mb-5">
                Check your email. Code expires in 10 minutes.
              </div>

              <div className="mb-4">
                <label className="text-gray-600 text-xs tracking-widest uppercase block mb-1.5">
                  Enter 8-Digit Code
                </label>
                <input
                  ref={codeInputRef}
                  type="text"
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, "").slice(0, 8));
                    setErrorMsg("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && verifyCode()}
                  placeholder="00000000"
                  maxLength={8}
                  className="w-full bg-[#111] border border-gray-700 text-gray-100 text-2xl tracking-[0.5em] px-3 py-3 font-mono text-center focus:outline-none focus:border-red-700/60 transition-colors placeholder-gray-800"
                />
              </div>

              {errorMsg && (
                <div className="text-red-500 text-xs mb-3 border border-red-900/50 px-3 py-2 bg-red-950/20">
                  {errorMsg}
                </div>
              )}

              <button
                onClick={verifyCode}
                disabled={status !== "idle" || code.length < 8}
                className="w-full py-2.5 border border-red-700/60 text-red-400 text-xs font-bold tracking-widest uppercase hover:bg-red-900/20 disabled:opacity-30 disabled:cursor-not-allowed transition-all mb-3"
              >
                {status === "loading" ? "VERIFYING..." : "VERIFY CODE"}
              </button>

              <button
                onClick={() => {
                  setScreen("email");
                  setCode("");
                  setErrorMsg("");
                  setStatus("idle");
                }}
                className="w-full text-gray-600 hover:text-gray-400 text-xs tracking-wider transition-colors mb-4"
              >
                Wrong email? Go back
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
