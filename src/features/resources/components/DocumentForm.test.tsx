import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const actions = vi.hoisted(() => ({
  uploadDocument: vi.fn(),
  saveDocument: vi.fn(),
  deleteDocument: vi.fn(),
}));
vi.mock("@/app/actions/resources", () => actions);

const { DocumentForm } = await import("./DocumentForm");

const choose = (file: File) =>
  fireEvent.change(
    document.querySelector('input[type="file"]') as HTMLInputElement,
    { target: { files: [file] } },
  );

const pdf = (bytes: number, name = "charter.pdf", type = "application/pdf") =>
  new File([new Uint8Array(bytes)], name, { type });

describe("DocumentForm", () => {
  it("refuses a file that is not a PDF, or is over 4 MB, and sends nothing", async () => {
    render(<DocumentForm onDone={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "The charter" },
    });

    choose(pdf(10, "notes.docx", "application/msword"));
    expect(screen.getByRole("alert").textContent).toBe("Choose a PDF.");

    choose(pdf(4 * 1024 * 1024 + 1));
    expect(screen.getByRole("alert").textContent).toBe(
      "That PDF is over 4 MB.",
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Upload the document" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Choose the PDF to upload.",
      ),
    );
    expect(actions.uploadDocument).not.toHaveBeenCalled();
  });

  it("sends a correction with only what changed", async () => {
    actions.saveDocument.mockResolvedValueOnce({
      ok: true,
      message: "Your changes are in the family archive.",
      document: null,
    });
    const onDone = vi.fn();
    render(
      <DocumentForm
        onDone={onDone}
        document={{
          id: "res-1",
          title: "The charter",
          description: "Old words",
          category: "guides",
          featured: false,
          fileName: "charter.pdf",
          fileSize: 1000,
          uploadedBy: null,
          publishedAt: "2026-10-01T09:00:00Z",
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "The new charter" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(onDone).toHaveBeenCalledWith(
        null,
        "Your changes are in the family archive.",
      ),
    );
    const [id, sent] = actions.saveDocument.mock.calls[0]! as [
      string,
      FormData,
    ];
    expect(id).toBe("res-1");
    expect([...sent.keys()]).toEqual(["title"]);
    expect(sent.get("title")).toBe("The new charter");
  });
});
