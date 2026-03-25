import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { stripe, ALL_NPC_IDS, FIVE_NPC_IDS } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabaseServer";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig) {
    return NextResponse.json({ error: "No signature" }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("[webhook] signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = session.metadata?.user_id;
      if (!userId) return NextResponse.json({ received: true });

      if (session.mode === "subscription") {
        await supabaseAdmin
          .from("profiles")
          .update({
            subscription_status: "active",
            stripe_customer_id: session.customer as string,
          })
          .eq("id", userId);
      } else if (session.mode === "payment") {
        if (session.metadata?.allNpcs === "true") {
          // Never add the-vault via purchase — it is fragment-gated only
          const npcsToUnlock = ALL_NPC_IDS.filter((id) => id !== "the-vault");
          await supabaseAdmin
            .from("profiles")
            .update({ purchased_npcs: npcsToUnlock })
            .eq("id", userId);
        } else if (session.metadata?.fiveNpcs === "true") {
          const { data } = await supabaseAdmin
            .from("profiles")
            .select("purchased_npcs")
            .eq("id", userId)
            .maybeSingle();
          const existing: string[] = data?.purchased_npcs ?? [];
          const merged = [...new Set([...existing, ...FIVE_NPC_IDS])];
          await supabaseAdmin
            .from("profiles")
            .update({ purchased_npcs: merged })
            .eq("id", userId);
        } else if (session.metadata?.npcId) {
          // Never unlock the-vault via purchase
          if (session.metadata.npcId !== "the-vault") {
            const { data } = await supabaseAdmin
              .from("profiles")
              .select("purchased_npcs")
              .eq("id", userId)
              .maybeSingle();
            const existing: string[] = data?.purchased_npcs ?? [];
            const merged = [...new Set([...existing, session.metadata.npcId])];
            await supabaseAdmin
              .from("profiles")
              .update({ purchased_npcs: merged })
              .eq("id", userId);
          }
        }
      }
    }

    if (event.type === "customer.subscription.deleted") {
      const sub = event.data.object as Stripe.Subscription;
      await supabaseAdmin
        .from("profiles")
        .update({ subscription_status: "free" })
        .eq("stripe_customer_id", sub.customer as string);
    }

    if (event.type === "customer.subscription.updated") {
      const sub = event.data.object as Stripe.Subscription;
      const status = sub.status === "active" ? "active" : "free";
      await supabaseAdmin
        .from("profiles")
        .update({ subscription_status: status })
        .eq("stripe_customer_id", sub.customer as string);
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[webhook] processing error:", err);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
