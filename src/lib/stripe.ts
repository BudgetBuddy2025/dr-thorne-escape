import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2026-02-25.clover",
});

export const ALL_NPC_IDS = [
  "the-hacker",
  "the-architect",
  "the-algorithm",
  "the-soldier",
  "the-therapist",
  "the-politician",
  "the-oracle",
  "the-mirror",
  "the-journalist",
  "the-vault",
];

export const FIVE_NPC_IDS = [
  "the-therapist",
  "the-politician",
  "the-oracle",
  "the-mirror",
  "the-journalist",
];
