"use client";

import { useState } from "react";
import type { NPC } from "@/lib/npcs";
import { useLanguage } from "@/lib/useLanguage";

interface PurchaseModalProps {
  npc: NPC;
  userId: string;
  onClose: () => void;
}

type ProductType = "one_npc" | "five_npcs" | "all_npcs" | "pro_monthly";

export default function PurchaseModal({ npc, userId, onClose }: PurchaseModalProps) {
  const { t } = useLanguage();
  const PRODUCTS: {
    type: ProductType;
    label: string;
    sublabel: string;
    accent: string;
    highlight?: boolean;
  }[] = [
    { type: "one_npc",      label: t('unlock_one_npc'),     sublabel: t('unlock_this_sector_sub'), accent: "#d1d5db" },
    { type: "five_npcs",    label: t('unlock_5_npcs'),      sublabel: t('unlock_5_sectors_sub'),   accent: "#ff6600" },
    { type: "all_npcs",     label: t('unlock_all_npcs'),    sublabel: t('unlock_all_sectors_sub'), accent: "#00ff41" },
    { type: "pro_monthly",  label: t('pro_subscription'),   sublabel: t('pro_subscription_sub'),   accent: "#ffd700", highlight: true },
  ];
  const [loading, setLoading] = useState<ProductType | null>(null);
  const [error, setError] = useState("");

  const checkout = async (productType: ProductType) => {
    if (loading) return;
    setLoading(productType);
    setError("");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productType,
          npcId: npc.id,
          userId,
        }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError(data.error ?? "Something went wrong.");
        setLoading(null);
      }
    } catch {
      setError("Connection failed. Try again.");
      setLoading(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm border bg-[#0d0d0d] font-mono"
        style={{ borderColor: npc.theme.primary + "50" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top accent bar */}
        <div className="h-0.5 w-full" style={{ background: npc.theme.primary + "80" }} />

        <div className="p-5">
          {/* Header */}
          <div className="mb-5">
            <div className="text-[9px] tracking-[0.35em] text-gray-600 uppercase mb-1">
              ACCESS RESTRICTED
            </div>
            <div
              className="font-bold text-sm tracking-widest uppercase"
              style={{ color: npc.theme.primary }}
            >
              {npc.name}
            </div>
            <div className="text-gray-600 text-xs tracking-wider">{npc.title}</div>
          </div>

          {/* Purchase options */}
          <div className="flex flex-col gap-2">
            {PRODUCTS.map((p) => {
              const isLoading = loading === p.type;
              return (
                <button
                  key={p.type}
                  onClick={() => checkout(p.type)}
                  disabled={!!loading}
                  className="w-full py-3 px-4 border text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{
                    borderColor: p.highlight
                      ? p.accent + "70"
                      : p.accent + "30",
                    background: p.highlight ? p.accent + "0f" : "transparent",
                  }}
                >
                  <div
                    className="text-xs font-bold tracking-widest uppercase"
                    style={{ color: isLoading ? p.accent + "80" : p.accent }}
                  >
                    {isLoading ? t('redirecting_stripe') : p.label}
                  </div>
                  {!isLoading && (
                    <div className="text-[10px] tracking-wider mt-0.5" style={{ color: "#555" }}>
                      {p.sublabel}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {error && (
            <div className="mt-3 text-red-500 text-[10px] tracking-widest border border-red-900/40 px-3 py-2 bg-red-950/20">
              {error}
            </div>
          )}

          <button
            onClick={onClose}
            disabled={!!loading}
            className="w-full mt-4 py-2 text-gray-700 text-xs tracking-[0.2em] uppercase hover:text-gray-400 transition-colors border border-gray-800 hover:border-gray-600 disabled:opacity-30"
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
