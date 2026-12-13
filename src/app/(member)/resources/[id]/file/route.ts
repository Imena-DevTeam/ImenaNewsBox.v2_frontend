import { NextResponse, type NextRequest } from "next/server";
import { SAMPLE_PDF, sampleDocument } from "@/features/resources/data";
import { apiAuth } from "@/lib/api-auth";
import { authMode } from "@/lib/auth-mode";
import { resourcesService } from "@/services/resources.service";
import { ApiError } from "@/types/api";

/**
 * A family document's PDF, streamed through this server.
 *
 * The backend sends a file only to a request carrying the access token, and
 * the browser never holds one (CLAUDE.md §23), so the viewer's `<iframe>`
 * and the download link point here. Nothing is kept: the bytes pass through
 * as they arrive, and the browser is told not to store them, because a
 * document must stop being readable when its reader is signed out.
 *
 * `?download=1` asks the browser to save the file rather than show it.
 * The middleware has already turned away anybody signed out.
 */
/* Not `content-length`: fetch undoes a compressed body and keeps the
   header, so a passed-on length could promise bytes that never come. */
const PASSED_ON = ["content-type", "content-disposition"];

function refusal(status: number, message: string) {
  return new NextResponse(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const download = request.nextUrl.searchParams.has("download");

  const mode = authMode();
  if (mode === "off") return refusal(404, "Documents are not connected yet.");
  if (mode === "fixture") {
    /* Every sample opens the one sample PDF, a public file. */
    return sampleDocument(id)
      ? NextResponse.redirect(new URL(SAMPLE_PDF, request.url))
      : refusal(404, "There is no such document.");
  }

  try {
    const upstream = await resourcesService.file(id, await apiAuth(), download);
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of PASSED_ON) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new NextResponse(upstream.body, { status: 200, headers });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status === 0) {
      return refusal(502, "We could not reach the server. Try again.");
    }
    if (error.status === 404 || error.status === 422) {
      return refusal(404, "This document is not in the archive any more.");
    }
    if (error.isSessionOver) {
      return refusal(401, "Your session has ended. Log in again.");
    }
    return refusal(error.status, error.message);
  }
}
