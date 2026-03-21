/**
 * Server-side startup check — imported by layout or instrumentation.
 * Logs a warning if ANTHROPIC_API_KEY is missing or using the placeholder.
 */
if (typeof process !== "undefined") {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key || key === "your_key_here") {
    console.warn(
      "\n╔══════════════════════════════════════════════════════╗\n" +
      "║  ⚠️  ANTHROPIC_API_KEY NOT CONFIGURED                 ║\n" +
      "║  Edit .env.local and add your real API key.          ║\n" +
      "║  Get one at: https://console.anthropic.com/keys      ║\n" +
      "╚══════════════════════════════════════════════════════╝\n"
    );
  }
}

export {};
