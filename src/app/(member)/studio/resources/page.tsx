import type { Metadata } from "next";
import { Upload } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { ROUTES } from "@/constants/routes";
import { DocumentsBoard } from "@/features/resources/components/DocumentsBoard";
import { StudioTabs } from "@/features/studio/components/StudioTabs";
import { loadDocuments } from "@/app/(member)/_lib/resources";

export const metadata: Metadata = {
  title: "Manage Resources",
  description: "The family's shared documents.",
};

export default async function StudioResourcesPage() {
  const documents = await loadDocuments();
  const subtitle =
    documents === null
      ? "The family archive could not be reached"
      : `${documents.length} document${documents.length === 1 ? "" : "s"} in the family archive`;

  return (
    <div className="section-enter min-w-0 pb-12">
      <PageHeader title="RESOURCES" />
      <span aria-hidden className="accent-bar bg-brand mt-3" />
      <p className="text-body-sm text-muted mt-2">{subtitle}</p>

      <div className="mt-5 flex justify-end">
        <ButtonLink variant="brand" size="sm" href={ROUTES.STUDIO_RESOURCE_NEW}>
          <Upload aria-hidden className="size-4" />
          Upload a document
        </ButtonLink>
      </div>

      <div className="mt-6">
        <StudioTabs />
      </div>

      <div className="mt-6">
        <DocumentsBoard documents={documents} />
      </div>
    </div>
  );
}
