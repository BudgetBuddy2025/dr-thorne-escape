export interface NPC {
  id: string;
  name: string;
  title: string;
  description: string;
  difficulty: "MEDIUM" | "HARD" | "EXPERT";
  locked: boolean;
  theme: { primary: string; accent: string };
}

export const NPCS: NPC[] = [
  {
    id: "dr-thorne",
    name: "Dr. Thorne",
    title: "The Paranoid Scientist",
    description:
      "72 hours no sleep. Sees spies everywhere. Escape before he locks down Sector 7.",
    difficulty: "MEDIUM",
    locked: false,
    theme: { primary: "#ff4444", accent: "#1a0000" },
  },
  {
    id: "the-lover",
    name: "REDACTED",
    title: "The Lover",
    description: "They know everything about you. Logic is your only way out.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#ff69b4", accent: "#1a0010" },
  },
  {
    id: "the-architect",
    name: "The Architect",
    title: "The Philosopher",
    description:
      "Nothing is real. Prove it and escape. Or prove it and stay.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#00ffff", accent: "#001a1a" },
  },
  {
    id: "the-algorithm",
    name: "UNIT-7",
    title: "The Algorithm",
    description:
      "Cold. Logical. It has decided you are a threat. Find the bug in its reasoning.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#00ff00", accent: "#001a00" },
  },
];
