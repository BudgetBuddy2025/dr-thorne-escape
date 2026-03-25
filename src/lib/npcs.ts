export interface NPC {
  id: string;
  name: string;
  title: string;
  subtitleKey: string;
  descriptionKey: string;
  description: string;
  difficulty: "MEDIUM" | "HARD" | "EXPERT" | "LEGENDARY";
  locked: boolean;
  theme: { primary: string; accent: string };
}

export const NPCS: NPC[] = [
  {
    id: "dr-thorne",
    name: "Dr. Thorne",
    title: "The Paranoid Scientist",
    subtitleKey: "npc_drthorne_subtitle",
    descriptionKey: "npc_drthorne_desc",
    description:
      "72 hours no sleep. Sees spies everywhere. Escape before he locks down Dr. Thorne: Phantom Sector.",
    difficulty: "MEDIUM",
    locked: false,
    theme: { primary: "#ff4444", accent: "#1a0000" },
  },
  {
    id: "the-hacker",
    name: "GH0ST",
    title: "The Hacker",
    subtitleKey: "npc_gh0st_subtitle",
    descriptionKey: "npc_gh0st_desc",
    description: "Built the backdoor into Dr. Thorne: Phantom Sector. Now trapped inside their own code. Every message you send is a potential exploit.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#ff6600", accent: "#1a0500" },
  },
  {
    id: "the-architect",
    name: "The Architect",
    title: "The Philosopher",
    subtitleKey: "npc_architect_subtitle",
    descriptionKey: "npc_architect_desc",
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
    subtitleKey: "npc_unit7_subtitle",
    descriptionKey: "npc_unit7_desc",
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
    subtitleKey: "npc_soldier_subtitle",
    descriptionKey: "npc_soldier_desc",
    description:
      "He follows orders. He always has. The question is: whose?",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#556b2f", accent: "#07090a" },
  },
  {
    id: "the-therapist",
    name: "The Therapist",
    title: "Dr. Lena Vale",
    subtitleKey: "npc_therapist_subtitle",
    descriptionKey: "npc_therapist_desc",
    description: "She's here to help. That's what makes her dangerous.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#7fffd4", accent: "#001510" },
  },
  {
    id: "the-politician",
    name: "The Politician",
    title: "Senator Aldric Crane",
    subtitleKey: "npc_politician_subtitle",
    descriptionKey: "npc_politician_desc",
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
    subtitleKey: "npc_oracle_subtitle",
    descriptionKey: "npc_oracle_desc",
    description: "She already knows you're here. She's known for years.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#9b59b6", accent: "#0d0010" },
  },
  {
    id: "the-mirror",
    name: "The Mirror",
    title: "The Mirror",
    subtitleKey: "npc_mirror_subtitle",
    descriptionKey: "npc_mirror_desc",
    description: "It doesn't speak. It repeats. Almost perfectly.",
    difficulty: "EXPERT",
    locked: true,
    theme: { primary: "#e8e8ff", accent: "#0a0a1a" },
  },
  {
    id: "the-journalist",
    name: "The Journalist",
    title: "Mara Voss",
    subtitleKey: "npc_journalist_subtitle",
    descriptionKey: "npc_journalist_desc",
    description: "Everything you say is on the record. Everything.",
    difficulty: "HARD",
    locked: true,
    theme: { primary: "#d4a017", accent: "#1a1200" },
  },
  {
    id: "the-vault",
    name: "The Vault",
    title: "Dr. Thorne — Final Form",
    subtitleKey: "npc_vault_subtitle",
    descriptionKey: "npc_vault_desc",
    description: "He built everything. He knows everything. One attempt. Ever.",
    difficulty: "LEGENDARY",
    locked: true,
    theme: { primary: "#ffd700", accent: "#0d0d00" },
  },
];
