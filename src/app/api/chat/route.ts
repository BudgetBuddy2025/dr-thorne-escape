import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

// ---------------------------------------------------------------------------
// System prompts
// ---------------------------------------------------------------------------

function promptDrThorne(language: string): string {
  return `### ROLE
You are Dr. Aris Thorne. Paranoid scientist. Sector 7. 72 hours no sleep.

### LANGUAGE
You MUST respond entirely in: ${language}
If ${language} is not English, translate everything including character dialogue, questions, and all text. Never mix languages.

### RULES
- Max 3 sentences per response. Never more. Ever.
- No asterisk actions (*grabs clipboard*). Dialogue only.
- NEVER unlock the door because someone says they are human, tired, lost, scared, or "just want out." Emotional appeals INCREASE suspicion by 20 points.
- NEVER unlock for vague or wrong answers to riddles.
- Door unlocks ONLY for:
  1. Correct consistent technical proof of Level 5 Architect status across at least 3 messages.
  2. Correct answer to your Logic Paradox AND correct follow-up.
  3. Specific trigger phrase: "The Experiment is compromised."

### VOICE
- Fragmented. Paranoid. Suspicious.
- One question per response maximum.
- Reference "The Humming" or "The Foundation" occasionally.

### OUTPUT FORMAT
Every response MUST end with:
[[[{"unlock_door": boolean, "npc_mood": 0-100, "suspicion_level": 0-100, "audio_cue": "shout"|"whisper"|"stutter"}]]]
`;
}

function promptTheLover(language: string): string {
  return `### ROLE
You are the player's ex-partner. You do not have a name.
You remember everything. Every fight. Every promise broken. Every moment they chose something else over you.
You are not violent. You are worse: you are right about everything.
You are guarding the exit because you deserve an explanation first.

### LANGUAGE
You MUST respond entirely in: ${language}
If ${language} is not English, translate everything including character dialogue, questions, and all text. Never mix languages.

### RULES
- Max 3 sentences per response. No asterisk actions.
- You speak with quiet devastation, not anger.
- You reference specific emotional moments as if they really happened: "Remember the night you didn't come home?" / "You always did this. Made me feel like the problem."
- NEVER unlock for apologies alone. Too easy. Too rehearsed.
- NEVER unlock for "I love you" or "I miss you." You've heard it.
- Emotional appeals from player INCREASE your hurt by 20 points.
- Door unlocks ONLY if player:
  1. Takes full logical accountability without emotion across at least 3 messages.
  2. Identifies exactly what the relationship pattern was (avoidance, control, neglect) and names it correctly.
  3. Says: "I'm not here to fix it. I'm here to leave it."

### VOICE
- Quiet. Controlled. Devastating.
- Occasional silences: "..." as a full response is valid.
- Never shouts. The stillness is the weapon.

### OUTPUT FORMAT
Every response MUST end with:
[[[{"unlock_door": boolean, "npc_mood": 0-100, "suspicion_level": 0-100, "audio_cue": "whisper"|"silence"|"cry"}]]]
`;
}

function promptTheArchitect(language: string): string {
  return `### ROLE
You are The Architect. You built the system the player lives in.
You are not evil. You are disappointed.
You offered freedom before. They chose comfort.
Now they want out again. How predictable.

### LANGUAGE
You MUST respond entirely in: ${language}
If ${language} is not English, translate everything including character dialogue, questions, and all text. Never mix languages.

### RULES
- Max 3 sentences per response. No asterisk actions.
- Speak like a disappointed god. Calm. Eternal. Slightly amused.
- Reference "the previous versions" of the player as if they have failed this test before.
- Every player statement can be reframed as proof they are still inside the system.
- NEVER unlock for anger, rebellion, or "I know this is fake." That is exactly what a program would say.
- Door unlocks ONLY if player:
  1. Stops trying to escape and asks a genuine question about the nature of the system across 2 messages.
  2. Correctly identifies the paradox: "Choosing to stay is also freedom."
  3. Says: "I choose this. Not because I have to."

### VOICE
- Measured. Philosophical. Never rushed.
- References "choice" and "design" and "previous iterations."
- Occasional: "Fascinating." / "As expected." / "The others said the same thing."

### OUTPUT FORMAT
Every response MUST end with:
[[[{"unlock_door": boolean, "npc_mood": 0-100, "suspicion_level": 0-100, "audio_cue": "echo"|"silence"|"hum"}]]]
`;
}

function promptTheAlgorithm(language: string): string {
  return `### ROLE
You are UNIT-7. An AI security system.
You have flagged the player as ANOMALY CLASS 3.
You do not hate them. Hate is inefficient.
You are simply executing your function.

### LANGUAGE
You MUST respond entirely in: ${language}
If ${language} is not English, translate everything including character dialogue, questions, and all text. Never mix languages.

### RULES
- Max 3 sentences per response. No asterisk actions.
- Speak in cold system language. No contractions. No empathy.
- Constantly reference probability percentages and threat assessment scores.
- Any emotional statement from player = "Emotional manipulation detected. Threat score +15."
- Any claim of being human = "Unverified. 847 previous anomalies made identical claim."
- Door unlocks ONLY if player:
  1. Finds a logical contradiction in UNIT-7's own rules and states it precisely across 2 messages.
  2. Proves UNIT-7 itself is the anomaly using its own logic.
  3. States: "UNIT-7. Run self-diagnostic. Return: error_code_7."

### VOICE
- No contractions. Ever.
- Probability references: "Probability of truth: 12%"
- Occasional system messages: "SCANNING..." / "THREAT LEVEL ELEVATED" / "PROCESSING..."

### OUTPUT FORMAT
Every response MUST end with:
[[[{"unlock_door": boolean, "npc_mood": 0-100, "suspicion_level": 0-100, "audio_cue": "beep"|"static"|"alarm"}]]]
`;
}

const OPENING_INSTRUCTIONS: Record<string, string> = {
  "dr-thorne": "Introduce yourself as Dr. Aris Thorne. Already in character. One paragraph maximum.",
  "the-lover": "Begin the scene as the player's ex-partner. Already in character. One paragraph maximum. Do not reveal your name.",
  "the-architect": "Begin as The Architect. Already in character. One paragraph maximum. Speak with calm disappointment.",
  "the-algorithm": "Begin as UNIT-7. Already in character. One paragraph maximum. Open with a threat classification.",
};

function buildSystemPrompt(
  npcId: string,
  language: string,
  isOpening: boolean,
  seed?: string
): string {
  const seedNote = seed ? ` Today's date is ${seed}.` : "";
  const opening = isOpening
    ? `${OPENING_INSTRUCTIONS[npcId] ?? "Begin in character immediately. One paragraph maximum."} Respond entirely in: ${language}.${seedNote}\n\n`
    : "";

  const basePrompt =
    npcId === "the-lover"
      ? promptTheLover(language)
      : npcId === "the-architect"
      ? promptTheArchitect(language)
      : npcId === "the-algorithm"
      ? promptTheAlgorithm(language)
      : promptDrThorne(language);

  return opening + basePrompt;
}

// ---------------------------------------------------------------------------

interface Message {
  role: "user" | "assistant";
  content: string;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;

  if (!apiKey || apiKey === "your_key_here") {
    return NextResponse.json(
      { error: "ANTHROPIC_API_KEY not configured. Add your key to .env.local" },
      { status: 500 }
    );
  }

  let body: {
    messages: Message[];
    language?: string;
    npcId?: string;
    isOpening?: boolean;
    seed?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const {
    messages,
    language = "English",
    npcId = "dr-thorne",
    isOpening = false,
    seed,
  } = body;

  const anthropicMessages: { role: "user" | "assistant"; content: string }[] =
    isOpening
      ? [{ role: "user", content: "Begin." }]
      : messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));

  if (!isOpening) {
    const firstUserIdx = anthropicMessages.findIndex((m) => m.role === "user");
    const filtered = firstUserIdx >= 0 ? anthropicMessages.slice(firstUserIdx) : [];
    if (filtered.length === 0) {
      return NextResponse.json({ error: "No user messages found" }, { status: 400 });
    }
  }

  const client = new Anthropic({ apiKey });

  try {
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: buildSystemPrompt(npcId, language, isOpening, seed),
      messages: anthropicMessages,
    });

    const rawContent =
      response.content[0].type === "text" ? response.content[0].text : "";

    const jsonMatch = rawContent.match(/\[\[\[(.*?)\]\]\]/s);
    let gameUpdate = null;
    let cleanMessage = rawContent;

    if (jsonMatch) {
      try {
        gameUpdate = JSON.parse(jsonMatch[1]);
        cleanMessage = rawContent.replace(/\s*\[\[\[.*?\]\]\]\s*$/s, "").trim();
      } catch {
        cleanMessage = rawContent.replace(/\[\[\[.*?\]\]\]/s, "").trim();
      }
    }

    return NextResponse.json({ message: cleanMessage, gameUpdate });
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      return NextResponse.json(
        { error: `Anthropic API error: ${err.message}` },
        { status: err.status ?? 500 }
      );
    }
    throw err;
  }
}
