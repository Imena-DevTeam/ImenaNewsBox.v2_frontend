"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { VerifyForm } from "@/features/auth/components/VerifyForm";
import { ROUTES } from "@/constants/routes";
import { RETURN_PARAM, safeReturnPath } from "@/lib/session";

/**
 * Reads the address and the destination out of the query string.
 *
 * Done here rather than on the page so the page itself touches nothing from
 * the request and can be prerendered: it was the one route still rendered per
 * visit. VerifyForm is a client component already, so this moves nothing
 * extra across the boundary.
 *
 * > [!IMPORTANT]
 * > **Nothing here decides what you are.** This screen read `?role=` until
 * > 12 Nov 2026 and handed it to the action that signed the session, so
 * > typing /verify?role=admin and any five digits made you an administrator.
 * > The role now lives in a signed, httpOnly cookie the login step set, and
 * > startMemberSession reads it there. `from` below chooses a back link.
 */
export function VerifyPanel() {
  const params = useSearchParams();
  const email = params.get("email") ?? undefined;

  /* Only ever a path on this site (lib/session.ts says why a string check
     is not enough). */
  const returnTo = safeReturnPath(params.get(RETURN_PARAM)) ?? undefined;

  /* Which login sent you here, so "back" returns to the door you came
     through. Cosmetic: a social media manager comes through the member login,
     and so does everybody whose breadcrumb is missing or made up. */
  const back =
    params.get("from") === "admin" ? ROUTES.ADMIN_LOGIN : ROUTES.LOGIN;

  return (
    <>
      {/* 36px hit target around the 14px arrow, offset so the arrow keeps
          its design position. */}
      <Link
        href={back}
        aria-label="Back to log in"
        className="group transition-base hover:border-member-ink hover:bg-member-ink -my-2.75 -ml-1.25 inline-flex size-9 items-center justify-center self-start rounded-full border border-transparent"
      >
        <Image
          src="/icons/arrow-left.svg"
          alt=""
          width={14}
          height={14}
          className="transition-base group-hover:invert"
        />
      </Link>

      <div className="pb-auth-lg flex flex-1 items-center">
        <VerifyForm email={email} returnTo={returnTo} back={back} />
      </div>
    </>
  );
}
