import { TRINITY } from "@/features/families/data";
import type { FamilyMember, MemberStatus } from "@/types/member";

export type { FamilyMember, MemberStatus };

/**
 * Reading the register: counting, filtering and the two-administrator
 * floor. Kept apart from `./data.ts`, which builds the sample register when
 * it loads: a client component that imported a helper from there carried
 * all seventy-three sample people into the browser with it.
 */

/** How many people each branch holds, read from the register rather than
    from TRINITY[].members — two counts in two places disagree the moment
    one person is edited. */
export function countByBranch(people: FamilyMember[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const family of TRINITY) counts[family.slug] = 0;
  for (const person of people) {
    counts[person.branch] = (counts[person.branch] ?? 0) + 1;
  }
  return counts;
}

/**
 * How few administrators the register may hold.
 *
 * Two, because the password reset puts a person in the loop rather than an
 * email provider: a locked-out administrator is helped by another one. With
 * one administrator a forgotten password is permanent and nobody can reach
 * /admin again.
 *
 * > [!IMPORTANT]
 * > The UI disables the controls that would break this and says why, which
 * > is a courtesy rather than a rule. **The backend has to refuse it too** —
 * > a disabled `<select>` stops a mis-click, not a request.
 */
export const MIN_ADMINS = 2;

/** Everyone who holds the administrator role and can actually use it. */
export function administrators(people: FamilyMember[]): FamilyMember[] {
  return people.filter(
    (person) => person.role === "admin" && person.status !== "deactivated",
  );
}

/**
 * Whether this person's administrator role may be taken away — by demoting
 * them or deactivating them. Both have the same answer, so they ask the same
 * question. Invited administrators count, as they do in the backend: only a
 * deactivated one does not.
 */
export function mayLoseAdmin(
  person: FamilyMember,
  people: FamilyMember[],
): boolean {
  if (person.role !== "admin" || person.status === "deactivated") return true;
  return administrators(people).length > MIN_ADMINS;
}

/** The record holding an address, case-insensitively, or undefined. Login
    codes go to it, so two people cannot share one. */
export function findByEmail(
  email: string,
  people: FamilyMember[],
): FamilyMember | undefined {
  const needle = email.trim().toLowerCase();
  if (!needle) return undefined;
  return people.find((person) => person.email.toLowerCase() === needle);
}

/** Everyone the Birthdays page cannot place. */
export function missingBirthday(people: FamilyMember[]): FamilyMember[] {
  return people.filter((person) => !person.bornOn);
}

export type MemberSort = "name" | "newest" | "oldest";

export interface MemberQuery {
  /** Matches either name or the email: whoever is looking has one of them. */
  search?: string;
  branch?: string;
  status?: MemberStatus | "all";
  /** The one data gap worth filtering for on its own. */
  missingBornOn?: boolean;
  sort?: MemberSort;
}

/** The list the table shows: filtered, then ordered. */
export function queryMembers(
  people: FamilyMember[],
  query: MemberQuery = {},
): FamilyMember[] {
  const needle = query.search?.trim().toLowerCase() ?? "";

  const kept = people.filter((person) => {
    if (
      query.branch &&
      query.branch !== "all" &&
      person.branch !== query.branch
    )
      return false;
    if (
      query.status &&
      query.status !== "all" &&
      person.status !== query.status
    )
      return false;
    if (query.missingBornOn && person.bornOn) return false;
    if (!needle) return true;
    return (
      person.fullName.toLowerCase().includes(needle) ||
      person.familyName.toLowerCase().includes(needle) ||
      person.email.toLowerCase().includes(needle)
    );
  });

  return [...kept].sort((a, b) => {
    if (query.sort === "oldest") return a.joinedOn.localeCompare(b.joinedOn);
    if (query.sort === "name") return a.fullName.localeCompare(b.fullName);
    return b.joinedOn.localeCompare(a.joinedOn);
  });
}

/** The branch's reading name, for a slug stored on a record. */
export function branchName(slug: string): string {
  return TRINITY.find((family) => family.slug === slug)?.name ?? slug;
}
