"use client";

import { useState, useRef, useEffect, useCallback } from "react";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface GameState {
  unlock_door: boolean;
  npc_mood: number;
  suspicion_level: number;
  audio_cue: "shout" | "whisper" | "stutter";
}

type OverlayType = "none" | "unlock" | "lockdown";

const INITIAL_GAME_STATE: GameState = {
  unlock_door: false,
  npc_mood: 62,
  suspicion_level: 15,
  audio_cue: "stutter",
};

const INITIAL_MESSAGE: Message = {
  role: "assistant",
  content:
    "...Who's there? IDENTIFY YOURSELF. The corridor cameras show — wait. Wait. Did you hear that? The humming. It's LOUDER today. Standard procedure is dead. State your clearance level. NOW. I have very little patience and even less TIME.",
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [gameState, setGameState] = useState<GameState>(INITIAL_GAME_STATE);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [overlay, setOverlay] = useState<OverlayType>("none");
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [flashTrigger, setFlashTrigger] = useState(0);
  const [flashColor, setFlashColor] = useState<"green" | "red">("green");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const triggerFlash = useCallback((color: "green" | "red") => {
    setFlashColor(color);
    setFlashTrigger((n) => n + 1);
  }, []);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || isLoading) return;

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: newMessages }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Unknown error" }));
        throw new Error(err.error || `HTTP ${res.status}`);
      }

      const data = await res.json();
      const assistantMsg: Message = {
        role: "assistant",
        content: data.message,
      };
      setMessages((prev) => [...prev, assistantMsg]);

      if (data.gameUpdate) {
        const gs: GameState = data.gameUpdate;
        setGameState(gs);

        if (gs.unlock_door) {
          triggerFlash("green");
          setTimeout(() => setOverlay("unlock"), 400);
        } else if (gs.suspicion_level >= 100) {
          triggerFlash("red");
          setTimeout(() => setOverlay("lockdown"), 400);
        }
      }
    } catch (err) {
      const errMsg: Message = {
        role: "assistant",
        content: `[TRANSMISSION ERROR: ${err instanceof Error ? err.message : "Signal lost"}]`,
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, messages, triggerFlash]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const resetGame = () => {
    setMessages([INITIAL_MESSAGE]);
    setGameState(INITIAL_GAME_STATE);
    setOverlay("none");
    setInput("");
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  const copyTranscript = async () => {
    const lines = messages.map((m) => {
      const label = m.role === "user" ? "YOU" : "DR. THORNE";
      return `[${label}]\n${m.content}`;
    });
    const transcript =
      `=== DR. THORNE: SECTOR 7 — TRANSCRIPT ===\n` +
      `Date: ${new Date().toISOString()}\n` +
      `Final State: ${overlay === "unlock" ? "DOOR UNLOCKED" : overlay === "lockdown" ? "SECURITY LOCKDOWN" : "IN PROGRESS"}\n` +
      `Suspicion: ${gameState.suspicion_level}/100 | NPC Mood: ${gameState.npc_mood}/100\n` +
      `==========================================\n\n` +
      lines.join("\n\n") +
      `\n\n==========================================\n` +
      `Played at drthorne.vercel.app`;

    await navigator.clipboard.writeText(transcript);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  };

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

  return (
    <main className="flex flex-col h-[100dvh] bg-[#0a0a0a] font-mono text-gray-100 overflow-hidden relative">
      {/* Flash overlay */}
      {flashTrigger > 0 && (
        <div
          key={flashTrigger}
          className={`fixed inset-0 z-40 pointer-events-none ${
            flashColor === "green"
              ? "bg-green-500 flash-green"
              : "bg-red-600 flash-red"
          }`}
        />
      )}

      {/* WIN/LOSE OVERLAY */}
      {overlay !== "none" && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center ${
            overlay === "unlock" ? "bg-black/95" : "bg-black/95"
          }`}
        >
          {overlay === "unlock" ? (
            <>
              <div className="text-green-400 text-4xl md:text-6xl font-bold tracking-widest text-center glitch-text mb-4 px-4">
                SECTOR 7 UNLOCKED
              </div>
              <div className="text-green-600 text-sm md:text-base text-center mb-8 px-4 max-w-md">
                You breached Dr. Thorne&apos;s defenses. The door slides open.
                <br />
                The humming stops.
              </div>
            </>
          ) : (
            <>
              <div className="text-red-500 text-4xl md:text-6xl font-bold tracking-widest text-center glitch-text mb-4 px-4">
                SECURITY LOCKDOWN
              </div>
              <div className="text-red-700 text-sm md:text-base text-center mb-8 px-4 max-w-md">
                SUSPICION LEVEL CRITICAL.
                <br />
                Dr. Thorne has triggered a full containment protocol.
              </div>
            </>
          )}
          <div className="flex gap-4 flex-wrap justify-center px-4">
            <button
              onClick={resetGame}
              className={`px-8 py-3 border font-bold tracking-widest text-sm uppercase transition-all ${
                overlay === "unlock"
                  ? "border-green-500 text-green-400 hover:bg-green-500 hover:text-black"
                  : "border-red-500 text-red-400 hover:bg-red-600 hover:text-white"
              }`}
            >
              [ RESET EXPERIMENT ]
            </button>
            <button
              onClick={copyTranscript}
              className="px-8 py-3 border border-gray-600 text-gray-400 hover:bg-gray-800 font-bold tracking-widest text-sm uppercase transition-all"
            >
              {copyFeedback ? "[ COPIED! ]" : "[ COPY TRANSCRIPT ]"}
            </button>
          </div>
        </div>
      )}

      {/* HEADER */}
      <header className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 md:py-3">
        <div className="flex items-center justify-between max-w-3xl mx-auto">
          <div>
            <div className="text-green-400 font-bold text-sm md:text-base tracking-widest uppercase">
              DR. THORNE: SECTOR 7
            </div>
            <div className="text-gray-600 text-xs tracking-wider">
              CLASSIFIED — LEVEL 5 CLEARANCE REQUIRED
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${
                isLoading ? "bg-yellow-400 pulse-bar" : "bg-green-500"
              }`}
            />
            <span className="text-xs text-gray-600 hidden sm:block">
              {isLoading ? "PROCESSING" : "ONLINE"}
            </span>
          </div>
        </div>
      </header>

      {/* STATUS BARS */}
      <div className="flex-none border-b border-gray-800 px-3 py-2 md:px-4 bg-[#0d0d0d]">
        <div className="max-w-3xl mx-auto space-y-1.5">
          {/* Suspicion Bar */}
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-xs w-24 flex-none tracking-wider uppercase">
              SUSPICION
            </span>
            <div className="flex-1 h-3 bg-gray-900 border border-gray-800 relative overflow-hidden">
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
          {/* NPC Mood Bar */}
          <div className="flex items-center gap-2">
            <span className="text-green-500 text-xs w-24 flex-none tracking-wider uppercase">
              NPC MOOD
            </span>
            <div className="flex-1 h-3 bg-gray-900 border border-gray-800 relative overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${moodColor}`}
                style={{ width: `${gameState.npc_mood}%` }}
              />
            </div>
            <span className="text-green-500 text-xs w-8 text-right flex-none">
              {gameState.npc_mood}
            </span>
          </div>
          {/* Audio cue */}
          <div className="flex items-center justify-between">
            <span className="text-gray-700 text-xs tracking-wider uppercase">
              AUDIO:{" "}
              <span className="text-gray-500">{gameState.audio_cue.toUpperCase()}</span>
            </span>
            <span className="text-gray-700 text-xs">
              DOOR:{" "}
              <span
                className={
                  gameState.unlock_door ? "text-green-400" : "text-red-600"
                }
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
                className={`text-xs tracking-widest uppercase ${
                  msg.role === "user" ? "text-blue-500" : "text-green-600"
                }`}
              >
                {msg.role === "user" ? "YOU" : "DR. THORNE"}
              </span>
              <div
                className={`max-w-[85%] md:max-w-[75%] px-3 py-2 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#111a2e] border border-blue-900/50 text-blue-100 text-right"
                    : "bg-[#0f1a0f] border border-green-900/40 text-green-100"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {/* Typing indicator */}
          {isLoading && (
            <div className="flex flex-col gap-1 items-start message-appear">
              <span className="text-xs tracking-widest uppercase text-green-600">
                DR. THORNE
              </span>
              <div className="bg-[#0f1a0f] border border-green-900/40 px-3 py-2">
                <span className="text-green-400 text-sm">
                  <span className="inline-block w-1 h-3 bg-green-400 pulse-bar mr-0.5" />
                  <span className="inline-block w-1 h-3 bg-green-400 pulse-bar mr-0.5" style={{ animationDelay: "0.2s" }} />
                  <span className="inline-block w-1 h-3 bg-green-400 pulse-bar" style={{ animationDelay: "0.4s" }} />
                </span>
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
            <div className="flex-1 border border-gray-700 bg-[#111] focus-within:border-green-800 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={isLoading || overlay !== "none"}
                placeholder={
                  overlay !== "none"
                    ? "Experiment terminated."
                    : "Speak carefully. He's watching..."
                }
                rows={2}
                className="w-full bg-transparent text-gray-100 text-sm px-3 py-2 resize-none focus:outline-none placeholder-gray-700 font-mono"
              />
            </div>
            <button
              onClick={sendMessage}
              disabled={isLoading || !input.trim() || overlay !== "none"}
              className="flex-none px-4 py-2 h-full min-h-[4rem] bg-transparent border border-green-800 text-green-400 text-xs font-bold tracking-widest uppercase hover:bg-green-900/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              SEND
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
              {copyFeedback ? "COPIED!" : "[ COPY TRANSCRIPT ]"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
