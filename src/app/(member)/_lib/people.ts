import { cache } from "react";
import { FAMILY_REGISTER, sampleDirectory } from "@/features/members/data";
import { personFromPublic } from "@/features/members/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { usersService } from "@/services/users.service";
import { ApiError } from "@/types/api";
import type {
  DirectoryEntry,
  FamilyMember,
  PublicPerson,
} from "@/types/member";

/** The backend's largest page. */
const PAGE_SIZE = 100;
const MAX_PAGES = 50;

function samplePerson(person: FamilyMember): PublicPerson {
  const [, month, day] = person.bornOn.split("-").map(Number);
  return {
    id: person.id,
    fullName: person.fullName,
    familyName: person.familyName,
    branch: person.branch,
    promotion: person.promotion,
    birthday: month && day ? { month, day } : null,
    photo: person.photo,
    bio: "",
  };
}

/**
 * Every active member, as members see each other (`GET /users`), every page
 * of it. Deactivated people are not in it. The search palette and the
 * birthdays page both read it, and `cache` makes that one walk a request.
 *
 * Throws when the backend cannot be asked: each reader decides what that
 * means for its page.
 */
export const loadPeople = cache(async (): Promise<PublicPerson[]> => {
  const mode = authMode();
  if (mode === "fixture") {
    return FAMILY_REGISTER.filter((one) => one.status !== "deactivated").map(
      samplePerson,
    );
  }
  if (mode === "off") return [];

  const auth = await apiAuth();
  const people: PublicPerson[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await usersService.directory(
      { page, limit: PAGE_SIZE },
      auth,
    );
    people.push(...batch.items.map(personFromPublic));
    if (people.length >= batch.total || batch.items.length < PAGE_SIZE) break;
  }
  return people;
});

/**
 * The directory, for the search palette. The palette is a convenience, so a
 * backend that cannot be asked leaves it without people rather than
 * breaking the page around it.
 */
export const loadDirectory = cache(async (): Promise<DirectoryEntry[]> => {
  if (authMode() === "fixture") return sampleDirectory();
  try {
    return (await loadPeople()).map((one) => ({
      id: one.id,
      name: one.fullName,
      branch: one.branch,
    }));
  } catch {
    return [];
  }
});

/**
 * One relative, as every member sees them. Null for nobody, and for
 * somebody who has been deactivated: the backend answers both with 404
 * `user_not_found`, and an id that is not an id at all with 422.
 *
 * A backend that cannot be reached is neither, so that throws, and the
 * page's error boundary says so.
 */
export const loadPerson = cache(
  async (id: string): Promise<PublicPerson | null> => {
    const mode = authMode();
    if (mode === "fixture") {
      const person = FAMILY_REGISTER.find((one) => one.id === id);
      return person && person.status !== "deactivated"
        ? samplePerson(person)
        : null;
    }
    if (mode === "off") return null;

    try {
      return personFromPublic(await usersService.member(id, await apiAuth()));
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 404 || error.status === 422)
      ) {
        return null;
      }
      throw error;
    }
  },
);
