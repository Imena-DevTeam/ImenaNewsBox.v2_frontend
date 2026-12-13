"use client";

import Image from "next/image";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { AuthButton } from "./AuthButton";

/**
 * "Continue with Google".
 *
 * The button is Google's own (Google Identity Services): it is the only way
 * to be handed the signed ID token `POST /auth/google` checks, so it cannot
 * be a button of ours with Google's logo on it. It is drawn in the outline
 * theme with "Continue with Google", which is the design's button.
 *
 * Without a client ID (fixture mode, or GOOGLE_CLIENT_ID not set) or when
 * Google's script cannot load, the design's button stays, disabled, and
 * says why: a control that cannot do its job does not pretend to.
 */
export function GoogleButton({
  clientId,
  onCredential,
}: {
  clientId: string | null;
  /** Google's signed ID token, once the person has chosen an account. */
  onCredential: (credential: string) => void;
}) {
  const [script, setScript] = useState<"loading" | "ready" | "failed">(
    "loading",
  );
  const slot = useRef<HTMLDivElement>(null);
  const handler = useRef(onCredential);

  useEffect(() => {
    handler.current = onCredential;
  });

  useEffect(() => {
    const google = window.google?.accounts.id;
    const parent = slot.current;
    if (script !== "ready" || !clientId || !google || !parent) return;
    google.initialize({
      client_id: clientId,
      callback: (response) => handler.current(response.credential),
      ux_mode: "popup",
      context: "signin",
      itp_support: true,
    });
    google.renderButton(parent, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "center",
      /* Google draws between 200 and 400 pixels wide. */
      width: Math.max(200, Math.min(400, parent.offsetWidth)),
    });
  }, [script, clientId]);

  if (!clientId || script === "failed") {
    return (
      <Unavailable
        reason={
          clientId
            ? "Google sign-in could not load. Use your family name above."
            : "Google sign-in is not connected yet. Use your family name above."
        }
      />
    );
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => setScript("ready")}
        onError={() => setScript("failed")}
      />
      {/* The height of the design's button, so nothing moves when Google's
          arrives. */}
      <div
        ref={slot}
        className="flex h-12 w-full items-center justify-center"
      />
    </>
  );
}

function Unavailable({ reason }: { reason: string }) {
  return (
    <div>
      <AuthButton
        variant="outline"
        disabled
        aria-describedby="google-unavailable"
        className="gap-3"
      >
        <Image src="/icons/google.svg" alt="" width={20} height={20} />
        Continue with Google
      </AuthButton>
      <p
        id="google-unavailable"
        className="text-muted text-body-sm mt-2 text-center"
      >
        {reason}
      </p>
    </div>
  );
}
