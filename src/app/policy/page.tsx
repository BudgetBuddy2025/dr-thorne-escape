"use client";

import { useRouter } from "next/navigation";

export default function PrivacyPolicyPage() {
  const router = useRouter();

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[#0a0a0a] font-mono text-gray-300 px-4 py-12"
    >
      <div className="max-w-[680px] mx-auto">

        {/* Top bar */}
        <div className="flex items-center justify-between mb-8">
          <span
            style={{ color: "#333", fontSize: "10px", letterSpacing: "0.3em" }}
            className="uppercase"
          >
            DR. THORNE: PHANTOM SECTOR
          </span>
          <button
            onClick={() => router.push("/")}
            className="border border-gray-800 text-gray-600 hover:text-gray-400 text-xs tracking-widest px-3 py-1.5 transition-colors"
          >
            ← BACK
          </button>
        </div>

        {/* Header */}
        <div className="mb-8">
          <h1
            className="font-bold tracking-widest uppercase mb-2"
            style={{ color: "#ffd700", fontSize: "24px" }}
          >
            PRIVACY POLICY
          </h1>
          <p className="text-xs tracking-widest" style={{ color: "#444" }}>
            Effective 24 March 2026 · SenZon™ · sidmc1984@gmail.com
          </p>
        </div>

        <div className="border-b border-gray-800 mb-8" />

        {/* Sections */}
        <div className="flex flex-col gap-6">

          {/* 1 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              1. WHO WE ARE
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              Dr. Thorne: Phantom Sector is operated by SenZon™. We are subject to the General
              Data Protection Regulation (GDPR) as we operate within the European Union.
            </p>
          </section>

          {/* 2 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-3"
              style={{ color: "#00ff41" }}
            >
              2. WHAT DATA WE COLLECT AND WHY
            </div>
            <div className="flex flex-col gap-4">

              <div>
                <div className="text-xs uppercase tracking-widest mb-1" style={{ color: "#999" }}>
                  Account Data
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
                  When you sign in via Google or Discord OAuth we receive your email address
                  and public profile name. We store your chosen callsign. Legal basis:
                  contract performance.
                </p>
              </div>

              <div>
                <div className="text-xs uppercase tracking-widest mb-1" style={{ color: "#999" }}>
                  Game Data
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
                  We store your scores, move counts, session times, NPC progress, difficulty
                  levels completed, vault fragments, and achievements. Legal basis: contract
                  performance.
                </p>
              </div>

              <div>
                <div className="text-xs uppercase tracking-widest mb-1" style={{ color: "#999" }}>
                  Payment Data
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
                  Payments are processed by Stripe. We store only your Stripe Customer ID.
                  We never see or store card details. Legal basis: contract performance.
                </p>
              </div>

              <div>
                <div className="text-xs uppercase tracking-widest mb-1" style={{ color: "#999" }}>
                  Technical Data
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
                  We use Upstash Redis for leaderboard scores. Sessions are managed by
                  Supabase. We do not use analytics, advertising trackers, or third-party
                  cookies.
                </p>
              </div>

              <div>
                <div className="text-xs uppercase tracking-widest mb-1" style={{ color: "#999" }}>
                  Local Data
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
                  Game session state, mute preference, install prompt preference, and daily
                  attempt counts are stored in your browser localStorage only. We cannot
                  access this data.
                </p>
              </div>

            </div>
          </section>

          {/* 3 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              3. WHAT WE DO NOT DO
            </div>
            <div className="flex flex-col gap-1 text-sm leading-relaxed" style={{ color: "#555" }}>
              <span>· We do not sell your data</span>
              <span>· We do not serve advertisements</span>
              <span>· We do not use your data for profiling or automated decision-making</span>
              <span>· We do not send marketing emails</span>
              <span>· We do not share your data except as listed in section 4</span>
            </div>
          </section>

          {/* 4 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              4. THIRD PARTIES
            </div>
            <div className="flex flex-col gap-1 text-sm leading-relaxed" style={{ color: "#555" }}>
              <span>· Supabase — authentication and database — EU region</span>
              <span>· Stripe — payment processing — PCI DSS certified</span>
              <span>· Upstash — Redis leaderboard storage</span>
              <span>· Vercel — hosting — Dublin, Ireland (EU)</span>
              <span>
                · Anthropic — AI responses during gameplay. Chat messages are sent to
                their API per their privacy policy. We do not store chat messages
                server-side beyond the active session.
              </span>
              <span>· Google — OAuth login only</span>
              <span>· Discord — OAuth login only</span>
            </div>
          </section>

          {/* 5 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              5. DATA RETENTION
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              Account data: until deletion requested.<br />
              Game data: until deletion requested.<br />
              Payment records: 7 years as required by EU financial regulations.
            </p>
          </section>

          {/* 6 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              6. YOUR RIGHTS UNDER GDPR
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              You have the right to: access, correct, delete, restrict, port your data,
              and lodge a complaint with your national supervisory authority.<br />
              Contact: sidmc1984@gmail.com — we respond within 30 days.
            </p>
          </section>

          {/* 7 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              7. DATA DELETION
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              Email sidmc1984@gmail.com with subject &apos;DELETE MY DATA&apos;.<br />
              We confirm deletion within 30 days.
            </p>
          </section>

          {/* 8 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              8. CHILDREN
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              Dr. Thorne: Phantom Sector is not directed at children under 16. We do not knowingly
              collect data from children under 16.
            </p>
          </section>

          {/* 9 */}
          <section>
            <div
              className="font-bold text-xs tracking-widest uppercase mb-2"
              style={{ color: "#00ff41" }}
            >
              9. CHANGES
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "#666" }}>
              The effective date above reflects the latest version. Continued use after
              changes constitutes acceptance.
            </p>
          </section>

        </div>

        {/* Bottom */}
        <div className="mt-12 text-xs text-center" style={{ color: "#222" }}>
          SenZon™ · sidmc1984@gmail.com
        </div>

      </div>
    </div>
  );
}
