import { z } from "zod";

export const proficiencies = ["Beginner", "Intermediate", "Advanced"] as const;
export const MAX_ROLES = 5;
export const MAX_ROLE_SKILLS = 30;

/** Names typed by users end up in prompts and lists: letters, numbers and the punctuation job titles use. */
export const NAME_PATTERN = /^[\p{L}\p{M}\p{N} .+#&/()'’,_-]+$/u;
export const nameSchema = z.string().trim().min(1).max(60).regex(NAME_PATTERN);
export const industrySchema = nameSchema.or(z.literal(""));

export const skillsSchema = z.array(z.object({ name: nameSchema, level: z.enum(proficiencies), primary: z.boolean() }).strict()).max(MAX_ROLE_SKILLS);
export const rolesSchema = z.array(z.object({ role: nameSchema, industry: industrySchema, skills: skillsSchema, isPrimary: z.boolean() }).strict()).max(MAX_ROLES);

export type ChosenSkill = z.infer<typeof skillsSchema>[number];
export type CareerRole = z.infer<typeof rolesSchema>[number];
export type Catalog = { industries: string[]; roles: { name: string; industry: string; skills: string[] }[]; skills: string[]; recent: string[] };
