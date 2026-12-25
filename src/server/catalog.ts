import { and, count, desc, eq, isNull, or } from "drizzle-orm";
import type { CareerRole, Catalog } from "../lib/career.ts";
import type { Db } from "./db/index.ts";
import { catalogRole, catalogSkill, interview, roleSkill, userRole } from "./db/schema.ts";

const MAX_CUSTOM = 200;

/** The shared catalogue plus this user's own entries. */
export async function getCatalog(db: Db, userId: string): Promise<Catalog> {
  const visible = (column: typeof catalogRole.userId | typeof catalogSkill.userId) => or(isNull(column), eq(column, userId));
  const [roles, skills, links, saved, past] = await Promise.all([
    db.select().from(catalogRole).where(visible(catalogRole.userId)).orderBy(catalogRole.industry, catalogRole.id),
    db.select().from(catalogSkill).where(visible(catalogSkill.userId)).orderBy(catalogSkill.name),
    db.select().from(roleSkill).orderBy(roleSkill.skillId),
    db.select().from(userRole).where(eq(userRole.userId, userId)),
    db.select({ config: interview.config }).from(interview).where(eq(interview.userId, userId)).orderBy(desc(interview.createdAt)).limit(20),
  ]);
  const skillName = new Map(skills.map((s) => [s.id, s.name]));
  // Skills particular to a role are suggested before ones nearly every role shares, such as Git.
  const shared = new Map<number, number>();
  for (const l of links) shared.set(l.skillId, (shared.get(l.skillId) ?? 0) + 1);
  links.sort((a, b) => shared.get(a.skillId)! - shared.get(b.skillId)!);
  return {
    // Industries with no starter role are still offered.
    industries: [...new Set([...roles.map((r) => r.industry), "Other Industries"])],
    roles: roles.map((r) => ({
      name: r.name,
      industry: r.industry,
      // A custom role has no links; the skills saved with it stand in.
      skills: r.userId ? saved.find((s) => s.role === r.name)?.skills.map((s) => s.name) ?? []
        : links.filter((l) => l.roleId === r.id).flatMap((l) => skillName.get(l.skillId) ?? []),
    })),
    skills: [...new Set(skills.map((s) => s.name))],
    recent: [...new Set(past.flatMap((p) => p.config?.role || []))].slice(0, 5),
  };
}

/** Adds what this user typed that the catalogue does not have, for them only. */
export async function rememberCustom(db: Db, userId: string, chosen: Pick<CareerRole, "role" | "industry" | "skills">[]) {
  const catalog = await getCatalog(db, userId);
  const known = (names: string[]) => new Set(names.map((n) => n.toLowerCase()));
  const roles = known(catalog.roles.map((r) => r.name));
  const skills = known(catalog.skills);
  const newRoles = chosen.filter((c) => c.role && !roles.has(c.role.toLowerCase()));
  const newSkills = [...new Set(chosen.flatMap((c) => c.skills.map((s) => s.name)))].filter((s) => !skills.has(s.toLowerCase()));

  // ponytail: a flat cap per user, enough to stop the table being filled by a script.
  const [{ used }] = await db.select({ used: count() }).from(catalogSkill).where(and(eq(catalogSkill.userId, userId)));
  if (newRoles.length) await db.insert(catalogRole).values(newRoles.map((r) => ({ name: r.role, industry: r.industry || "Other Industries", userId }))).onConflictDoNothing();
  if (newSkills.length && used < MAX_CUSTOM) await db.insert(catalogSkill).values(newSkills.map((name) => ({ name, userId }))).onConflictDoNothing();
}
