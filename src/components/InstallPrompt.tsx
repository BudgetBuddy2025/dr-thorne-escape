"use client";

import { useState, useEffect, useRef } from "react";
import { useLanguage } from "@/lib/useLanguage";

const G = "#00ff41";

export default function InstallPrompt() {
  const { t } = useLanguage();
  const [show, setShow] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [canInstall, setCanInstall] = useState(false);
  const deferredPrompt = useRef<(Event & {
    prompt: () => void;
    userChoice: Promise<{ outcome: string }>;
  }) | null>(null);

  useEffect(() => {
    // Don't show if already installed (standalone mode)
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    // Check permanent dismiss
    if (localStorage.getItem("phantom-install-dismissed") === "permanent") return;
    // Check session dismiss
    if (sessionStorage.getItem("phantom-install-dismissed") === "session") return;

    const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    const androidOrMobile = /Android/i.test(navigator.userAgent);
    const desktop = !ios && !androidOrMobile;

    setIsIOS(ios);
    setIsDesktop(desktop);

    if (ios) {
      setShow(true);
      return;
    }

    // Android / Desktop: wait for beforeinstallprompt
    const handler = (e: Event) => {
      e.preventDefault();
      deferredPrompt.current = e as typeof deferredPrompt.current;
      setCanInstall(true);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt.current) return;
    deferredPrompt.current.prompt();
    const { outcome } = await deferredPrompt.current.userChoice;
    deferredPrompt.current = null;
    setShow(false);
    if (outcome === "accepted") {
      localStorage.setItem("phantom-install-dismissed", "permanent");
    } else {
      sessionStorage.setItem("phantom-install-dismissed", "session");
    }
  };

  const dismissSession = () => {
    sessionStorage.setItem("phantom-install-dismissed", "session");
    setShow(false);
  };

  const dismissPermanent = () => {
    localStorage.setItem("phantom-install-dismissed", "permanent");
    setShow(false);
  };

  if (!show) return null;

  const maxWidth = isDesktop ? "420px" : "360px";

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "rgba(10,10,10,0.95)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div
        style={{
          border: `1px solid ${G}40`,
          background: "#0d0d0d",
          maxWidth,
          width: "100%",
          padding: "32px",
          fontFamily: "'Courier New', Courier, monospace",
        }}
      >
        {/* Icon */}
        <div style={{ fontSize: "36px", textAlign: "center", marginBottom: "16px" }}>
          🕹️
        </div>

        {/* Title */}
        <div
          style={{
            color: G,
            fontWeight: "bold",
            letterSpacing: "0.15em",
            textTransform: "uppercase",
            fontSize: "14px",
            textAlign: "center",
            marginBottom: "8px",
          }}
        >
          {t('install_title')}
        </div>

        {/* Subtitle */}
        <div
          style={{
            color: "#666",
            fontSize: "11px",
            textAlign: "center",
            letterSpacing: "0.05em",
            marginBottom: isDesktop ? "16px" : "28px",
          }}
        >
          {t('install_subtitle')}
        </div>

        {isIOS ? (
          <>
            {/* iOS step-by-step */}
            <div style={{ marginBottom: "24px" }}>
              {[
                t('ios_step1'),
                t('ios_step2'),
                t('ios_step3'),
              ].map((step, i) => (
                <div
                  key={i}
                  style={{
                    color: G,
                    fontSize: "12px",
                    letterSpacing: "0.04em",
                    marginBottom: "10px",
                    fontFamily: "'Courier New', Courier, monospace",
                  }}
                >
                  {step}
                </div>
              ))}
              {/* Share icon */}
              <div style={{ textAlign: "center", marginTop: "16px", opacity: 0.5 }}>
                <svg width="22" height="28" viewBox="0 0 22 28" fill="white" xmlns="http://www.w3.org/2000/svg">
                  <path d="M11 0L5.5 6h4v13h3V6h4L11 0z" />
                  <rect x="1.5" y="10" width="19" height="17" rx="2" fill="none" stroke="white" strokeWidth="1.5" />
                </svg>
              </div>
            </div>

            <button
              onClick={dismissPermanent}
              style={{
                width: "100%",
                padding: "12px",
                border: `1px solid ${G}`,
                background: `${G}15`,
                color: G,
                fontSize: "11px",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                cursor: "pointer",
                fontFamily: "'Courier New', Courier, monospace",
              }}
            >
              {t('ios_got_it')}
            </button>
          </>
        ) : (
          <>
            {/* Desktop body copy */}
            {isDesktop && (
              <div
                style={{
                  color: "#555",
                  fontSize: "11px",
                  textAlign: "center",
                  letterSpacing: "0.04em",
                  marginBottom: "24px",
                  lineHeight: "1.6",
                }}
              >
                {t('install_body_desktop')}
              </div>
            )}

            {/* Android / Desktop install */}
            <button
              onClick={handleInstall}
              style={{
                width: "100%",
                padding: "14px",
                border: `1px solid ${G}`,
                background: `${G}15`,
                color: G,
                fontSize: "11px",
                letterSpacing: "0.15em",
                textTransform: "uppercase",
                cursor: "pointer",
                fontFamily: "'Courier New', Courier, monospace",
                marginBottom: "12px",
                display: "block",
              }}
            >
              {t('install_btn')}
            </button>

            <button
              onClick={dismissSession}
              style={{
                width: "100%",
                padding: "8px",
                background: "transparent",
                border: "none",
                color: "#444",
                fontSize: "11px",
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                cursor: "pointer",
                fontFamily: "'Courier New', Courier, monospace",
                marginBottom: "8px",
                display: "block",
              }}
            >
              {t('not_now')}
            </button>

            <div style={{ textAlign: "center" }}>
              <button
                onClick={dismissPermanent}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#333",
                  fontSize: "10px",
                  letterSpacing: "0.05em",
                  cursor: "pointer",
                  fontFamily: "'Courier New', Courier, monospace",
                  textDecoration: "underline",
                }}
              >
                {t('never_show')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
