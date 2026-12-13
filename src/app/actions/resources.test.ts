// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCESS_COOKIE } from "@/lib/session";
import type { ResourceRead } from "@/types/wire";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => revalidatePath(...args),
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === ACCESS_COOKIE ? { name, value: "access-1" } : undefined,
  }),
  headers: async () => new Headers({ "user-agent": "Firefox 140" }),
}));

const { deleteDocument, saveDocument, uploadDocument } =
  await import("./resources");

const json = (body: unknown, status = 200) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });

const refusal = (status: number, code: string, message: string) =>
  json({ error: { code, message } }, status);

const read = (changes: Partial<ResourceRead> = {}): ResourceRead => ({
  id: "res-1",
  title: "The charter",
  description: "How the family governs itself.",
  category: "family_resources",
  featured: false,
  file_name: "charter.pdf",
  file_size: 2_400_000,
  uploaded_by: { id: "u-1", display_name: "Ngabe" },
  created_at: "2026-10-01T09:00:00Z",
  updated_at: "2026-10-01T09:00:00Z",
  ...changes,
});

const pdf = (bytes = 1000, name = "charter.pdf") =>
  new File([new Uint8Array(bytes)], name, { type: "application/pdf" });

function form(fields: Record<string, string | File>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.append(name, value);
  return data;
}

const details = {
  title: "The charter",
  category: "family_resources",
  description: "How the family governs itself.",
  featured: "true",
};

let fetchMock: ReturnType<typeof vi.fn>;

const call = (index = 0) => {
  const [url, init] = fetchMock.mock.calls[index]! as [string, RequestInit];
  return {
    url: String(url),
    method: init.method,
    init,
    body:
      typeof init.body === "string"
        ? (JSON.parse(init.body) as unknown)
        : init.body,
  };
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  revalidatePath.mockReset();
});

describe("the family's documents, against the backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "http://api.test/api/v1");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("uploads the PDF with its details as one form", async () => {
    fetchMock.mockResolvedValueOnce(json(read({ featured: true }), 201));

    const outcome = await uploadDocument(form({ ...details, file: pdf() }));

    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/resources",
      method: "POST",
    });
    const sent = call().body as FormData;
    expect(sent.get("title")).toBe("The charter");
    expect(sent.get("category")).toBe("family_resources");
    expect(sent.get("description")).toBe("How the family governs itself.");
    expect(sent.get("featured")).toBe("true");
    expect((sent.get("file") as File).name).toBe("charter.pdf");
    expect(outcome).toMatchObject({
      ok: true,
      message: "“The charter” is in the family archive.",
      document: { id: "res-1", featured: true, uploadedBy: "Ngabe" },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/resources");
    expect(revalidatePath).toHaveBeenCalledWith("/studio/resources");
  });

  it("leaves an empty description out", async () => {
    fetchMock.mockResolvedValueOnce(json(read({ description: null }), 201));
    await uploadDocument(form({ ...details, description: " ", file: pdf() }));
    expect((call().body as FormData).has("description")).toBe(false);
  });

  it("refuses a missing, foreign or oversized file before asking", async () => {
    expect(await uploadDocument(form(details))).toMatchObject({
      ok: false,
      fields: { file: "Choose the PDF to upload." },
    });
    expect(
      await uploadDocument(
        form({
          ...details,
          file: new File(["x"], "notes.docx", { type: "application/msword" }),
        }),
      ),
    ).toMatchObject({ ok: false, fields: { file: "Choose a PDF." } });
    expect(
      await uploadDocument(
        form({ ...details, file: pdf(4 * 1024 * 1024 + 1) }),
      ),
    ).toMatchObject({ ok: false, fields: { file: "That PDF is over 4 MB." } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("puts the backend's refusal of the file on the file", async () => {
    fetchMock.mockResolvedValueOnce(
      refusal(400, "unsupported_document", "That is not a PDF."),
    );
    expect(
      await uploadDocument(form({ ...details, file: pdf() })),
    ).toMatchObject({
      ok: false,
      fields: { file: "This file is not a PDF the archive can keep." },
    });
  });

  it("sends only the details that changed, and clears an emptied description", async () => {
    fetchMock.mockResolvedValueOnce(json(read({ description: null })));

    const outcome = await saveDocument(
      "res-1",
      form({ title: "The new charter", description: "" }),
    );

    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/resources/res-1",
      method: "PATCH",
      body: { title: "The new charter", description: null },
    });
    expect(outcome).toMatchObject({
      ok: true,
      document: { description: "" },
    });
  });

  it("replaces the PDF before the details, so a refused file changes nothing", async () => {
    fetchMock
      .mockResolvedValueOnce(json(read({ file_name: "new.pdf" })))
      .mockResolvedValueOnce(
        json(read({ file_name: "new.pdf", featured: true })),
      );

    await saveDocument(
      "res-1",
      form({ featured: "true", file: pdf(10, "new.pdf") }),
    );

    expect(call(0)).toMatchObject({
      url: "http://api.test/api/v1/resources/res-1/file",
      method: "PUT",
    });
    expect(call(1)).toMatchObject({
      method: "PATCH",
      body: { featured: true },
    });
  });

  it("says the new PDF was kept when the details are then refused", async () => {
    fetchMock
      .mockResolvedValueOnce(json(read()))
      .mockResolvedValueOnce(refusal(500, "server_error", "Something broke."));

    const outcome = await saveDocument(
      "res-1",
      form({ title: "Renamed", file: pdf() }),
    );

    expect(outcome).toMatchObject({
      ok: false,
      message: expect.stringMatching(/^The new PDF is in the archive/),
    });
    expect(revalidatePath).toHaveBeenCalled();
  });

  it("asks nothing when nothing changed", async () => {
    expect(await saveDocument("res-1", form({}))).toEqual({
      ok: true,
      message: "Nothing had changed.",
      document: null,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("counts a document already gone as deleted", async () => {
    fetchMock.mockResolvedValueOnce(
      refusal(404, "resource_not_found", "No such document."),
    );
    expect(await deleteDocument("res-1")).toMatchObject({
      ok: true,
      message: "The document was deleted.",
    });
    expect(call()).toMatchObject({
      url: "http://api.test/api/v1/resources/res-1",
      method: "DELETE",
    });
  });

  it("says the server could not be reached, not that the file was wrong", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await deleteDocument("res-1")).toMatchObject({
      ok: false,
      message: "We could not reach the server. Try again in a moment.",
    });
  });
});

describe("the family's documents with no backend", () => {
  beforeEach(() => {
    vi.stubEnv("API_URL", "");
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  it("stores nothing in fixture mode, and says so", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(await uploadDocument(form({ ...details, file: pdf() }))).toEqual({
      ok: true,
      message: "This is a sample document, so nothing was stored.",
      document: null,
    });
    expect(await deleteDocument("res-1")).toMatchObject({ ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses in a production build", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await deleteDocument("res-1")).toMatchObject({
      ok: false,
      message: expect.stringMatching(/not connected/),
    });
  });
});
