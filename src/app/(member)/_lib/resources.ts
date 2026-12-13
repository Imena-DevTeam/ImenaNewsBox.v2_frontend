import { cache } from "react";
import { SAMPLE_DOCUMENTS } from "@/features/resources/data";
import type { FamilyDocument } from "@/features/resources/types";
import { documentFromRead } from "@/features/resources/wire";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { resourcesService } from "@/services/resources.service";

/**
 * The family's documents (`GET /resources`), read on the server.
 * **Server-only.**
 */

/** The backend's largest page. */
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/** Every document, newest first, or null when the backend cannot be asked,
    so the page says so rather than showing an empty shelf. */
export const loadDocuments = cache(
  async (): Promise<FamilyDocument[] | null> => {
    const mode = authMode();
    if (mode === "fixture") return SAMPLE_DOCUMENTS;
    if (mode === "off") return [];

    try {
      const auth = await apiAuth();
      const documents: FamilyDocument[] = [];
      for (let page = 1; page <= MAX_PAGES; page++) {
        const batch = await resourcesService.list(
          { page, limit: PAGE_SIZE },
          auth,
        );
        documents.push(...batch.items.map(documentFromRead));
        if (documents.length >= batch.total || batch.items.length < PAGE_SIZE) {
          break;
        }
      }
      return documents;
    } catch {
      return null;
    }
  },
);
