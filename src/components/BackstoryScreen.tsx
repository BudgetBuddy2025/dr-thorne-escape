"use client";

import { useState, useEffect, useRef } from "react";

const RED = "#dc2626";

const LINES: Array<{ text: string; redacted?: true }> = [
  { text: "PHANTOM SECTOR was never a prison." },
  { text: "It was a mirror." },
  { text: "Dr. Thorne built ten AIs — each one a psychological archetype extracted from real human subjects." },
  { text: "One that mirrored himself." },
  { text: "Then the facility sealed itself. Autonomous lockdown. No override." },
  { text: "████████████████", redacted: true },
  { text: "You are the only human inside." },
  { text: "The only exit requires passing through each mind." },
  { text: "They were designed to keep people in." },
  { text: "You were not designed to stay." },
  { text: "You are not meant to be here." },
];

interface BackstoryScreenProps {
  onComplete: () => void;
}

export default function BackstoryScreen({ onComplete }: BackstoryScreenProps) {
  const [visibleCount, setVisibleCount] = useState(0);
  const [showButton, setShowButton]     = useState(false);
  const cbRef = useRef(onComplete);
  useEffect(() => { cbRef.current = onComplete; });

  // ── Reveal lines one by one, then surface the button ──
  useEffect(() => {
    if (visibleCount < LINES.length) {
      const t = setTimeout(() => setVisibleCount(c => c + 1), 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setShowButton(true), 900);
    return () => clearTimeout(t);
  }, [visibleCount]);

  return (
    <>
      <style>{`
        @keyframes bs-btn-pulse {
          0%,100% { box-shadow: 0 0 0 0 rgba(220,38,38,0);   }
          50%      { box-shadow: 0 0 18px 3px rgba(220,38,38,.18); }
        }
        @keyframes bs-badge-flicker {
          0%,100% { opacity: 1; }
          88%     { opacity: 1; }
          89%     { opacity: .5; }
          90%     { opacity: 1; }
        }
      `}</style>

      {/* ── Red scanline overlay ── */}
      <div
        aria-hidden="true"
        style={{
          position: "fixed", inset: 0, zIndex: 20, pointerEvents: "none",
          background:
            "repeating-linear-gradient(to bottom, transparent 0px, transparent 3px, rgba(220,38,38,0.03) 3px, rgba(220,38,38,0.03) 4px)",
        }}
      />

      {/* ── CLASSIFIED badge (stays pinned above scroll) ── */}
      <div
        aria-label="Classified document"
        style={{
          position: "fixed", top: "24px", left: "50%",
          transform: "translateX(-50%)",
          zIndex: 21,
          color: RED,
          fontSize: "10px",
          letterSpacing: "5px",
          textTransform: "uppercase",
          fontFamily: "'Courier New', Courier, monospace",
          border: `1px solid ${RED}44`,
          background: `${RED}0a`,
          padding: "5px 16px",
          whiteSpace: "nowrap",
          animation: "bs-badge-flicker 7s infinite",
        }}
      >
        CLASSIFIED // EYES ONLY
      </div>

      {/* ── Main scrollable container ── */}
      <div
        style={{
          position: "fixed", inset: 0, zIndex: 10,
          background: "#0a0a0a",
          fontFamily: "'Courier New', Courier, monospace",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "100px 24px 60px",
        }}
      >
        {/* ── Story lines ── */}
        <div style={{ maxWidth: "600px", width: "100%" }}>
          {LINES.map((line, i) => (
            <p
              key={i}
              style={{
                margin: "0 0 24px",
                opacity:    i < visibleCount ? 1 : 0,
                transform:  i < visibleCount ? "translateY(0)" : "translateY(6px)",
                transition: "opacity 0.55s ease, transform 0.55s ease",
                color:       line.redacted ? RED : "#e0e0e0",
                fontSize:   "clamp(13px, 1.5vw, 15px)",
                lineHeight:  1.75,
                letterSpacing: line.redacted ? "0.25em" : "0.03em",
                textShadow: line.redacted
                  ? `0 0 12px ${RED}55`
                  : "none",
                userSelect: line.redacted ? "none" : undefined,
              }}
            >
              {line.text}
            </p>
          ))}
        </div>

        {/* ── Enter button ── */}
        <div
          style={{
            opacity:    showButton ? 1 : 0,
            transform:  showButton ? "translateY(0)" : "translateY(8px)",
            transition: "opacity 0.7s ease, transform 0.7s ease",
            marginTop:  "16px",
          }}
        >
          <button
            onClick={() => cbRef.current()}
            style={{
              background:   "transparent",
              border:       `1px solid ${RED}`,
              color:         RED,
              fontFamily:   "'Courier New', Courier, monospace",
              fontSize:     "12px",
              letterSpacing:"4px",
              textTransform:"uppercase",
              padding:      "14px 32px",
              cursor:       "pointer",
              animation:    showButton
                ? "bs-btn-pulse 2.4s ease-in-out infinite"
                : "none",
              transition:   "background 0.2s ease",
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = `${RED}12`;
              e.currentTarget.style.animationPlayState = "paused";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.animationPlayState = "running";
            }}
          >
            [ ENTER PHANTOM SECTOR ]
          </button>
        </div>
      </div>
    </>
  );
}
