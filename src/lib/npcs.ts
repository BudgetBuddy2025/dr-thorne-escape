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
      "72 hours no sleep. Sees spies everywhere. Escape before he locks down the Phantom Sector.",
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
  {
    id: "the-soldier",
    name: "The Soldier",
    title: "Sergeant Callum Voss",
    description:
      "He follows orders. He always has. The question is: whose?",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#4a5568", accent: "#0a0c0a" },
  },
  {
    id: "the-therapist",
    name: "The Therapist",
    title: "Dr. Lena Vale",
    description: "She's here to help. That's what makes her dangerous.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#e0e0e0", accent: "#0a0a0f" },
  },
  {
    id: "the-politician",
    name: "The Politician",
    title: "Senator Aldric Crane",
    description:
      "Every answer is an escape route. None of them are yours.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#003399", accent: "#00001a" },
  },
  {
    id: "the-oracle",
    name: "The Oracle",
    title: "Sable",
    description: "She already knows you're here. She's known for years.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#9b59b6", accent: "#0d0010" },
  },
  {
    id: "the-mirror",
    name: "The Mirror",
    title: "The Mirror",
    description: "It doesn't speak. It repeats. Almost perfectly.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#c0c0c0", accent: "#111111" },
  },
  {
    id: "the-journalist",
    name: "The Journalist",
    title: "Mara Voss",
    description: "Everything you say is on the record. Everything.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#2c3e50", accent: "#080a0c" },
  },
];
