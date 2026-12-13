import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PageHeader";
import { NewDocument } from "@/features/resources/components/NewDocument";
import { StudioTabs } from "@/features/studio/components/StudioTabs";

export const metadata: Metadata = {
  title: "Upload a Document",
  description: "Share a PDF with the whole family.",
};

export default function NewDocumentPage() {
  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="UPLOAD A DOCUMENT" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">
        Every member can read it once it is uploaded.
      </p>

      <div className="mt-6">
        <StudioTabs />
      </div>

      <div className="mt-8 max-w-xl">
        <NewDocument />
      </div>
    </div>
  );
}
