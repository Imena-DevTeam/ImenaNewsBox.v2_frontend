import type { FamilyDocument } from "./types";

/**
 * Sample documents, for fixture mode (no `API_URL`). They all open the one
 * sample PDF in `public/documents`, and none of them can be changed.
 */
export const SAMPLE_PDF = "/documents/sample-resource.pdf";

export const SAMPLE_DOCUMENTS: FamilyDocument[] = [
  {
    id: "res-1",
    title: "IMENA Family Constitution & Operational Charter",
    description:
      "Fundamental principles, governing values, and chapter bylaws established across all university promotions since 1996.",
    category: "documents",
    featured: true,
    fileName: "imena-family-constitution-charter.pdf",
    fileSize: 2516582,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-10-01T09:00:00.000Z",
  },
  {
    id: "res-2",
    title: "2024 Financial Oversight & Annual Transparency Audit",
    description:
      "Complete accounting of mutual aid disbursements, student bursaries, emergency funds, and reunion contributions.",
    category: "documents",
    featured: false,
    fileName: "financial-oversight-audit-2024.pdf",
    fileSize: 1887436,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-09-01T09:00:00.000Z",
  },
  {
    id: "res-3",
    title: "Mentorship & Career Transition Manual for University Graduates",
    description:
      "Practical guidelines prepared by elders to support new graduates in navigating career entry, job searches, and professional ethics.",
    category: "guides",
    featured: false,
    fileName: "mentorship-career-transition-manual.pdf",
    fileSize: 3250585,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-08-01T09:00:00.000Z",
  },
  {
    id: "res-4",
    title: "Annual Family Gazette: Generation of Hope (Edition 14)",
    description:
      "Memories, promotion milestones, member wedding announcements, achievements, and memorial reflections from the past year.",
    category: "educational_materials",
    featured: false,
    fileName: "annual-family-gazette-edition-14.pdf",
    fileSize: 4404019,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-07-01T09:00:00.000Z",
  },
  {
    id: "res-5",
    title: "Complete Lineage Archive: Founding to Present",
    description:
      "Comprehensive registry of family members, generational trees, and branch affiliations across all university promotions.",
    category: "family_resources",
    featured: false,
    fileName: "complete-lineage-archive-1996-2026.pdf",
    fileSize: 5242880,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-06-01T09:00:00.000Z",
  },
  {
    id: "res-6",
    title: "Subfamily Branch Allocation & Governance Guidelines",
    description:
      "Protocols for welcoming new student members into Sanctuary, Light, Wihogora, and Hope subfamilies.",
    category: "guides",
    featured: false,
    fileName: "subfamily-branch-allocation-guidelines.pdf",
    fileSize: 1572864,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-05-01T09:00:00.000Z",
  },
  {
    id: "res-7",
    title: "2023 Community Mutual Assistance & Solidarity Fund Report",
    description:
      "Historical breakdown of mutual support funds distributed during academic sessions and medical family emergencies.",
    category: "documents",
    featured: false,
    fileName: "community-mutual-assistance-fund-2023.pdf",
    fileSize: 2202009,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-04-01T09:00:00.000Z",
  },
  {
    id: "res-8",
    title: "Annual Gazette: Voices of Resilience (Edition 13)",
    description:
      "Testimonies and oral histories recounting student resilience at the National University of Rwanda during founding years.",
    category: "educational_materials",
    featured: false,
    fileName: "annual-gazette-voices-of-resilience-13.pdf",
    fileSize: 3984588,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-03-01T09:00:00.000Z",
  },
  {
    id: "res-9",
    title: "Higher Education Scholarship & Fellowship Handbook",
    description:
      "Application procedures and elder recommendation criteria for postgraduate and international study opportunities.",
    category: "guides",
    featured: false,
    fileName: "scholarship-fellowship-handbook.pdf",
    fileSize: 2097152,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-02-01T09:00:00.000Z",
  },
  {
    id: "res-10",
    title: "Tree of Memory: Commemorative Registry & Heritage Sites",
    description:
      "Historical archival documentation preserving memorial sites, remembrance vigils, and national heritage commemorations.",
    category: "family_resources",
    featured: false,
    fileName: "tree-of-memory-commemorative-registry.pdf",
    fileSize: 3040870,
    uploadedBy: "Ngabe Uwase",
    publishedAt: "2026-01-01T09:00:00.000Z",
  },
];

export function sampleDocument(id: string): FamilyDocument | null {
  return SAMPLE_DOCUMENTS.find((one) => one.id === id) ?? null;
}
