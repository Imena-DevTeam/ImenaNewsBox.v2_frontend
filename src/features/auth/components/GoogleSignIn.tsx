"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signInWithGoogle } from "@/app/actions/session";
import { ROUTES } from "@/constants/routes";
import { reach } from "@/lib/reach";
import { RETURN_PARAM, safeReturnPath } from "@/lib/session";
import { GoogleButton } from "./GoogleButton";

/**
 * Google's button, and what happens once it answers: the server action,
 * what it said, and where the person goes next. Google takes the place of
 * the emailed code, so a session starts straight away and they land where
 * a code would have taken them.
 *
 * `password` is the administrators' door: Google proves the address and
 * the password proves the administrator, so it is read from the form when
 * Google answers, and asked for first when it is empty.
 */
export function GoogleSignIn({
  clientId,
  password,
  onPasswordMissing,
}: {
  clientId: string | null;
  password?: () => string;
  onPasswordMissing?: () => void;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [state, setState] = useState<
    { busy: true } | { busy: false; failed: string | null }
  >({ busy: false, failed: null });

  const signIn = async (credential: string) => {
    const typed = password?.();
    if (password && !typed) {
      setState({
        busy: false,
        failed:
          "Enter your password first. Administrators sign in with Google and their password.",
      });
      onPasswordMissing?.();
      return;
    }

    setState({ busy: true });
    const outcome = await reach(signInWithGoogle(credential, typed));
    if (!outcome.ok) {
      setState({ busy: false, failed: outcome.message });
      return;
    }
    router.replace(
      safeReturnPath(params.get(RETURN_PARAM)) ?? ROUTES.DASHBOARD,
    );
  };

  return (
    <>
      <GoogleButton clientId={clientId} onCredential={signIn} />
      {state.busy ? (
        <p role="status" className="text-muted text-body mt-3 text-center">
          Signing you in…
        </p>
      ) : state.failed ? (
        <p role="alert" className="text-danger text-body mt-3 text-center">
          {state.failed}
        </p>
      ) : null}
    </>
  );
}
