import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminLoginForm } from "@/features/auth/components/AdminLoginForm";
import { googleClientId } from "@/lib/google";
import { AuthShell } from "@/features/auth/components/AuthShell";

export const metadata: Metadata = { title: "Admin log in" };

/**
 * The page reads nothing from the request, so it stays prerendered; the
 * Google client ID is read when it is rendered on the server. The form
 * reads ?next= — where the administrator was headed before the gate stopped
 * them — behind the Suspense boundary a client-side read of it requires.
 */
export default function AdminLoginPage() {
  return (
    <AuthShell title={["Dear Admin,", "Welcome back!"]}>
      <Suspense fallback={null}>
        <AdminLoginForm googleClientId={googleClientId()} />
      </Suspense>
    </AuthShell>
  );
}
