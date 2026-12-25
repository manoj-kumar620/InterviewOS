export const skillLevels = ["Strong", "Working", "Basic"] as const;
export const skillCategories = ["Language", "Framework", "Tool", "Platform", "Domain", "Soft skill"] as const;
export const MAX_SKILLS = 50;

export type Skill = { name: string; category: (typeof skillCategories)[number]; level: (typeof skillLevels)[number]; evidence: string };
