"use client";

import { useState, useEffect, useRef } from "react";
import { playCRTBoot, startPhosphorHum, playTypewriterClick } from "@/lib/audio";
import { useLanguage } from "@/lib/useLanguage";

const G = "#00ff41";

interface CRTIntroProps {
  onComplete: () => void;
}

export default function CRTIntro({ onComplete }: CRTIntroProps) {
  const { t } = useLanguage();
  const LINES = [
    t('crt_line1'),
    t('crt_line2'),
    t('crt_line3'),
    t('crt_line4'),
    t('crt_line5'),
    t('crt_line6'),
  ];
  const [awake, setAwake]               = useState(false);
  const [typing, setTyping]             = useState(false);
  const [done, setDone]                 = useState(false);
  const [completedLines, setCompleted]  = useState<string[]>([]);
  const [lineIdx, setLineIdx]           = useState(0);
  const [chars, setChars]               = useState(0);
  const cbRef = useRef(onComplete);
  useEffect(() => { cbRef.current = onComplete; });

  const stopHumRef = useRef<(() => void) | null>(null);

  // ── Wake-up: blur 20px/dark → sharp, then start typewriter ──
  useEffect(() => {
    const raf = requestAnimationFrame(() => setAwake(true));
    const t   = setTimeout(() => setTyping(true), 1600);

    // Audio: boot beep + phosphor hum
    const bootTimer = setTimeout(() => playCRTBoot(), 200);
    stopHumRef.current = startPhosphorHum();

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      clearTimeout(bootTimer);
      stopHumRef.current?.();
    };
  }, []);

  // ── Typewriter ──
  useEffect(() => {
    if (!typing || done) return;

    if (lineIdx >= LINES.length) {
      setDone(true);
      const t = setTimeout(() => {
        stopHumRef.current?.();
        cbRef.current();
      }, 1500);
      return () => clearTimeout(t);
    }

    const line = LINES[lineIdx];

    if (chars < line.length) {
      // Reveal next character
      const t = setTimeout(() => { playTypewriterClick(); setChars(c => c + 1); }, 40);
      return () => clearTimeout(t);
    } else {
      // Line done → commit and move to next
      const t = setTimeout(() => {
        setCompleted(p => [...p, line]);
        setLineIdx(i => i + 1);
        setChars(0);
      }, 80);
      return () => clearTimeout(t);
    }
  }, [typing, done, lineIdx, chars]);

  return (
    <>
      <style>{`
        @keyframes crt-flicker-screen {
          0%,100%    { opacity: 1; }
          88%        { opacity: 1; }
          89%        { opacity: .80; }
          90%        { opacity: 1; }
          94%        { opacity: .93; }
          95%        { opacity: 1; }
        }
        @keyframes crt-cur-blink {
          0%,49%  { opacity: 1; }
          50%,100%{ opacity: 0; }
        }
        @keyframes crt-led {
          0%,100% { box-shadow: 0 0 3px ${G}; }
          50%     { box-shadow: 0 0 10px ${G}, 0 0 22px ${G}55; }
        }
      `}</style>

      {/* ── Full-screen backdrop ── */}
      <div style={{
        position: "fixed", inset: 0,
        background: "#000",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        zIndex: 9999,
        fontFamily: "'Courier New', Courier, monospace",
      }}>

        {/* ══ Monitor shell ══ */}
        <div style={{ position: "relative", width: "min(680px, 90vw)" }}>

          {/* Outer plastic casing */}
          <div style={{
            background: "linear-gradient(155deg, #2d2d2d 0%, #1c1c1c 45%, #131313 100%)",
            borderRadius: "12px",
            padding: "20px 24px 54px",
            boxShadow: [
              "0 0 0 2px #0a0a0a",
              "0 0 0 3px #333",
              "0 16px 56px rgba(0,0,0,0.98)",
              "inset 0 1px 0 #3e3e3e",
              "inset 0 -1px 0 #090909",
              "inset 2px 0 0 #262626",
              "inset -2px 0 0 #1a1a1a",
            ].join(", "),
          }}>

            {/* Inner bezel (recessed dark ring around screen) */}
            <div style={{
              background: "#050505",
              borderRadius: "8px",
              padding: "10px",
              boxShadow: [
                "inset 0 4px 14px rgba(0,0,0,0.95)",
                "inset 0 0 4px #000",
                "inset 2px 2px 6px rgba(0,0,0,0.8)",
                "inset -2px -2px 6px rgba(0,0,0,0.6)",
              ].join(", "),
            }}>

              {/* ── Screen wrapper: carries blur/brightness wake-up + flicker ── */}
              <div style={{
                filter: awake
                  ? "blur(0px) brightness(1)"
                  : "blur(20px) brightness(0)",
                transition: "filter 1.5s ease-out",
                animation: "crt-flicker-screen 8s 2.5s infinite",
                borderRadius: "6px",
              }}>

                {/* Screen glass surface */}
                <div style={{
                  position: "relative",
                  background: "#000608",
                  borderRadius: "6px",
                  overflow: "hidden",
                  aspectRatio: "4 / 3",
                  boxShadow: [
                    `0 0 40px ${G}33`,
                    `0 0 80px ${G}0d`,
                    `inset 0 0 60px rgba(0,255,65,0.06)`,
                  ].join(", "),
                }}>

                  {/* Phosphor ambient glow */}
                  <div style={{
                    position: "absolute", inset: 0, zIndex: 2,
                    background: `radial-gradient(ellipse at 50% 42%, ${G}07 0%, transparent 65%)`,
                    pointerEvents: "none",
                  }} />

                  {/* Scanlines */}
                  <div style={{
                    position: "absolute", inset: 0, zIndex: 3,
                    background: "repeating-linear-gradient(to bottom, transparent 0px, transparent 2px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0.22) 4px)",
                    pointerEvents: "none",
                  }} />

                  {/* Glass sheen / reflection */}
                  <div style={{
                    position: "absolute", inset: 0, zIndex: 4,
                    background: "linear-gradient(128deg, rgba(255,255,255,0.016) 0%, transparent 52%)",
                    borderRadius: "6px",
                    pointerEvents: "none",
                  }} />

                  {/* ── Text content ── */}
                  <div style={{
                    position: "relative", zIndex: 1,
                    padding: "clamp(14px, 3.5%, 28px)",
                    color: G,
                    fontSize: "clamp(10px, 1.7vw, 14px)",
                    lineHeight: 1.95,
                    textShadow: `0 0 7px ${G}99`,
                    letterSpacing: "0.04em",
                  }}>

                    {/* Completed lines */}
                    {completedLines.map((line, i) => (
                      <div key={i} style={{ opacity: 0.82 }}>
                        <span style={{ opacity: 0.32 }}>{">"}&nbsp;</span>{line}
                      </div>
                    ))}

                    {/* Current typing line */}
                    {typing && lineIdx < LINES.length && (
                      <div>
                        <span style={{ opacity: 0.32 }}>{">"}&nbsp;</span>
                        {LINES[lineIdx].slice(0, chars)}
                        {/* Blinking block cursor */}
                        <span style={{
                          display: "inline-block",
                          width: "0.52em",
                          height: "0.88em",
                          background: G,
                          marginLeft: "1px",
                          verticalAlign: "text-bottom",
                          boxShadow: `0 0 6px ${G}cc`,
                          animation: "crt-cur-blink 0.65s step-end infinite",
                        }} />
                      </div>
                    )}

                  </div>
                </div>
              </div>
            </div>

            {/* ── Chin strip (brand + LED) ── */}
            <div style={{
              position: "absolute",
              bottom: 0, left: 0, right: 0,
              height: "48px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "16px",
            }}>
              <span style={{
                color: "#252525",
                fontSize: "9px",
                letterSpacing: "7px",
                textTransform: "uppercase",
              }}>
                PHANTOM-7
              </span>

              {/* Power LED */}
              <div style={{
                width: "5px",
                height: "5px",
                borderRadius: "50%",
                background: awake ? G : "#001a00",
                boxShadow: awake ? `0 0 5px ${G}` : "none",
                transition: "background 1s ease, box-shadow 1s ease",
                animation: awake ? "crt-led 2.8s ease-in-out 2s infinite" : "none",
              }} />
            </div>
          </div>

          {/* ── Monitor neck ── */}
          <div style={{
            width: "72px",
            height: "18px",
            background: "linear-gradient(to bottom, #171717, #101010)",
            margin: "0 auto",
            clipPath: "polygon(18% 0%, 82% 0%, 100% 100%, 0% 100%)",
          }} />

          {/* ── Monitor base ── */}
          <div style={{
            width: "190px",
            height: "8px",
            background: "linear-gradient(to bottom, #161616, #0d0d0d)",
            margin: "0 auto",
            borderRadius: "0 0 6px 6px",
          }} />
        </div>

        {/* ── SKIP button ── */}
        <button
          onClick={() => cbRef.current()}
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            background: "transparent",
            border: "1px solid #1e1e1e",
            color: "#383838",
            fontFamily: "'Courier New', Courier, monospace",
            fontSize: "10px",
            letterSpacing: "3px",
            textTransform: "uppercase",
            padding: "7px 14px",
            cursor: "pointer",
            transition: "color 0.2s, border-color 0.2s, text-shadow 0.2s",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.color         = G;
            e.currentTarget.style.borderColor   = `${G}55`;
            e.currentTarget.style.textShadow    = `0 0 8px ${G}77`;
          }}
          onMouseLeave={e => {
            e.currentTarget.style.color         = "#383838";
            e.currentTarget.style.borderColor   = "#1e1e1e";
            e.currentTarget.style.textShadow    = "none";
          }}
        >
          {t('skip')} &gt;
        </button>
      </div>
    </>
  );
}
