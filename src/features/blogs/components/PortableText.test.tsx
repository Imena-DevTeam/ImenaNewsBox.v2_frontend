import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { readBody } from "../portable-text";
import { PortableText } from "./PortableText";

const span = (text: string, marks: string[] = []) => ({
  _type: "span",
  text,
  marks,
});

function show(raw: unknown[]) {
  return render(<PortableText blocks={readBody(raw)} />);
}

describe("PortableText", () => {
  it("puts the body's headings under the page's title", () => {
    show([
      { _type: "block", style: "h1", children: [span("First part")] },
      { _type: "block", style: "h2", children: [span("A smaller part")] },
    ]);
    expect(
      screen.getByRole("heading", { level: 2, name: "First part" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "A smaller part" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  });

  it("draws the marks", () => {
    const { container } = show([
      {
        _type: "block",
        children: [
          span("bold", ["strong"]),
          span("italic", ["em"]),
          span("code", ["code"]),
          span("gone", ["strike-through"]),
          span("both", ["strong", "em"]),
        ],
      },
    ]);
    expect(container.querySelector("strong")).toHaveTextContent("bold");
    expect(container.querySelector("em")).toHaveTextContent("italic");
    expect(container.querySelector("code")).toHaveTextContent("code");
    expect(container.querySelector("s")).toHaveTextContent("gone");
    expect(container.querySelector("em strong, strong em")).toHaveTextContent(
      "both",
    );
  });

  it("opens a web link in a new tab without handing it this page, and a mail link in place", () => {
    show([
      {
        _type: "block",
        markDefs: [
          { _type: "link", _key: "w", href: "https://example.com" },
          { _type: "link", _key: "m", href: "mailto:family@example.com" },
        ],
        children: [span("the web", ["w"]), span(" or write", ["m"])],
      },
    ]);
    const web = screen.getByRole("link", { name: "the web" });
    expect(web).toHaveAttribute("href", "https://example.com");
    expect(web).toHaveAttribute("target", "_blank");
    expect(web).toHaveAttribute("rel", "noopener noreferrer");
    const mail = screen.getByRole("link", { name: "or write" });
    expect(mail).not.toHaveAttribute("target");
  });

  it("draws a quote, and lists inside lists", () => {
    const { container } = show([
      { _type: "block", style: "blockquote", children: [span("Said once.")] },
      { _type: "block", listItem: "number", level: 1, children: [span("one")] },
      {
        _type: "block",
        listItem: "bullet",
        level: 2,
        children: [span("inner")],
      },
      { _type: "block", listItem: "number", level: 1, children: [span("two")] },
    ]);
    expect(container.querySelector("blockquote")).toHaveTextContent(
      "Said once.",
    );
    const outer = container.querySelector(":scope > div > ol")!;
    expect(outer.children).toHaveLength(2);
    expect(outer.querySelector("li ul li")).toHaveTextContent("inner");
  });
});
