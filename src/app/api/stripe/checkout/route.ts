export const runtime = "nodejs";

import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { supabaseAdmin } from "@/lib/supabaseServer";

const PRICE_MAP: Record<string, string> = {
  one_npc: process.env.STRIPE_PRICE_ONE_NPC!,
  five_npcs: process.env.STRIPE_PRICE_5_NPCS!,
  all_npcs: process.env.STRIPE_PRICE_ALL_NPCS!,
  pro_monthly: process.env.STRIPE_PRICE_PRO_MONTHLY!,
};

export async function POST(req: NextRequest) {
  if (!process.env.STRIPE_SECRET_KEY) {
    console.error("[stripe/checkout] STRIPE_SECRET_KEY env var is not set");
    return NextResponse.json({ error: "Stripe is not configured" }, { status: 500 });
  }

  // Instantiate Stripe fresh inside the handler (nodejs runtime, no edge restrictions)
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2026-02-25.clover",
  });

  try {
    const body = await req.json();
    const { productType, npcId, userId } = body;

    console.log("[stripe/checkout] incoming:", { productType, npcId, userId });

    if (!productType || !userId) {
      console.error("[stripe/checkout] missing fields:", { productType, userId });
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const priceId = PRICE_MAP[productType];
    console.log("[stripe/checkout] priceId resolved:", priceId, "for productType:", productType);

    if (!priceId) {
      console.error("[stripe/checkout] invalid productType or missing price env var:", productType);
      return NextResponse.json({ error: "Invalid product type" }, { status: 400 });
    }

    const isSubscription = productType === "pro_monthly";

    // Get or create Stripe customer
    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("stripe_customer_id")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[stripe/checkout] profile fetch error:", profileError);
    }

    let customerId = profileData?.stripe_customer_id as string | undefined;
    console.log("[stripe/checkout] existing customerId:", customerId ?? "none");

    if (!customerId) {
      const { data: authData } = await supabaseAdmin.auth.admin.getUserById(userId);
      console.log("[stripe/checkout] creating customer for email:", authData.user?.email);
      const customer = await stripe.customers.create({
        email: authData.user?.email,
        metadata: { supabase_user_id: userId },
      });
      customerId = customer.id;
      console.log("[stripe/checkout] created customer:", customerId);
      await supabaseAdmin
        .from("profiles")
        .update({ stripe_customer_id: customerId })
        .eq("id", userId);
    }

    // Build metadata
    const metadata: Record<string, string> = { user_id: userId };
    if (productType === "one_npc" && npcId) metadata.npcId = npcId;
    if (productType === "all_npcs") metadata.allNpcs = "true";
    if (productType === "five_npcs") metadata.fiveNpcs = "true";

    const successUrl = "https://dr-thorne-escape.vercel.app?payment=success";
    const cancelUrl = "https://dr-thorne-escape.vercel.app?payment=cancelled";
    console.log("[stripe/checkout] creating session:", { priceId, mode: isSubscription ? "subscription" : "payment", successUrl, cancelUrl });

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      mode: isSubscription ? "subscription" : "payment",
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata,
      allow_promotion_codes: true,
    });

    console.log("[stripe/checkout] session created:", session.id, "url:", session.url);
    return NextResponse.json({ url: session.url });
  } catch (err: unknown) {
    const errObj = err instanceof Error ? err : new Error(String(err));
    console.error("[stripe/checkout] caught error:", JSON.stringify(errObj, Object.getOwnPropertyNames(errObj)));
    if (err instanceof Stripe.errors.StripeError) {
      console.error("[stripe/checkout] Stripe error type:", err.type, "code:", err.code, "message:", err.message);
    }
    const e = err as { message?: string; type?: string; code?: string };
    return NextResponse.json({
      error: e?.message || "Unknown error",
      type: e?.type || "unknown",
      code: e?.code || "unknown",
    }, { status: 500 });
  }
}
