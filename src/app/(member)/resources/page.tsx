import type { Metadata } from "next";
import { FamilyTagline } from "@/components/layout/FamilyTagline";
import { PageHeader } from "@/components/layout/PageHeader";
import { ResourcesBrowser } from "@/features/resources/components/ResourcesBrowser";
import { loadDocuments } from "@/app/(member)/_lib/resources";

export const metadata: Metadata = {
  title: "Family Resources",
  description:
    "Knowledge we share: official chapter oversight records, guides, and educational materials.",
};

export default async function ResourcesPage() {
  const documents = await loadDocuments();
  return (
    <div className="min-w-0 pb-12">
      {/* Top Header with title, notification bell, and user avatar */}
      <PageHeader title="RESOURCES" />

      {/* Subhead strictly matching design */}
      <div className="mt-6 text-center md:mt-8">
        <h2 className="font-heading text-brand text-h3 sm:text-h1-m md:text-h1 font-bold tracking-tight">
          Knowledge We Share
        </h2>
        <div
          aria-hidden="true"
          className="bg-brand mx-auto mt-2 h-1 w-12 rounded-full"
        />
      </div>

      {/* The documents, from the backend (`GET /resources`) */}
      <ResourcesBrowser documents={documents} />

      {/* Family Closing Tagline */}
      <FamilyTagline className="mt-16 md:mt-24" />
    </div>
  );
}
