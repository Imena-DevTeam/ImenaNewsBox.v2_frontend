"use client";

import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/Toaster";
import { ROUTES } from "@/constants/routes";
import { DocumentForm } from "./DocumentForm";

/** The upload page's form: once the backend has the document, back to the
    list, which now holds it. */
export function NewDocument() {
  const router = useRouter();
  const toast = useToast();
  return (
    <DocumentForm
      onDone={(_saved, message) => {
        toast({ message });
        router.push(ROUTES.STUDIO_RESOURCES);
      }}
    />
  );
}
