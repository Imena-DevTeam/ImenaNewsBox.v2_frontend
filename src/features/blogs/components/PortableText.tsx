import { Fragment, type ReactNode } from "react";
import type { TextBlock, TextMark, TextSpan } from "@/types/post";
import {
  groupLists,
  type BodyNode,
  type ListItemNode,
  type ListNode,
} from "../portable-text";

/**
 * A post's words, from the blocks `readBody` keeps.
 *
 * The page's title is its only `h1`, so the body's headings sit one level
 * under it: a writer's Heading 1 is the story's first section, not a second
 * title.
 */

const WRAPPERS: Record<TextMark, (children: ReactNode) => ReactNode> = {
  strong: (children) => <strong className="font-semibold">{children}</strong>,
  em: (children) => <em>{children}</em>,
  code: (children) => (
    <code className="bg-member-tint text-member-ink text-body-sm rounded-sm px-1 py-0.5 font-mono">
      {children}
    </code>
  ),
  underline: (children) => <span className="underline">{children}</span>,
  "strike-through": (children) => <s>{children}</s>,
};

/** A line break the writer made inside a paragraph stays one. */
function lines(text: string): ReactNode {
  if (!text.includes("\n")) return text;
  return text.split("\n").map((line, index) => (
    <Fragment key={index}>
      {index > 0 ? <br /> : null}
      {line}
    </Fragment>
  ));
}

function Span({ span }: { span: TextSpan }) {
  let content: ReactNode = lines(span.text);
  for (const mark of span.marks) content = WRAPPERS[mark](content);
  if (!span.href) return content;
  const external = !span.href.startsWith("mailto:");
  return (
    <a
      href={span.href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="text-brand hover:text-brand-hover underline underline-offset-2"
    >
      {content}
    </a>
  );
}

function Spans({ spans }: { spans: TextSpan[] }) {
  return spans.map((span, index) => <Span key={index} span={span} />);
}

const HEADING = "font-heading text-member-ink pt-4 leading-tight font-bold";

function Block({ block }: { block: TextBlock }) {
  const words = <Spans spans={block.spans} />;
  switch (block.style) {
    case "h1":
      return <h2 className={`${HEADING} text-h3-m sm:text-h3`}>{words}</h2>;
    case "h2":
      return <h3 className={`${HEADING} text-h4-m sm:text-h4`}>{words}</h3>;
    case "h3":
      return <h4 className={`${HEADING} text-h4-m`}>{words}</h4>;
    case "h4":
      return <h5 className={`${HEADING} text-body-lg`}>{words}</h5>;
    case "h5":
    case "h6":
      return <h6 className={`${HEADING} text-body`}>{words}</h6>;
    case "blockquote":
      return (
        <blockquote className="border-brand/40 text-member-ink border-l-4 pl-4 italic">
          {words}
        </blockquote>
      );
    default:
      return <p>{words}</p>;
  }
}

function Item({ item }: { item: ListItemNode }) {
  return (
    <li className="pl-1">
      <Spans spans={item.spans} />
      {item.lists.map((list) => (
        <List key={list.key} list={list} nested />
      ))}
    </li>
  );
}

function List({ list, nested = false }: { list: ListNode; nested?: boolean }) {
  const Tag = list.type === "number" ? "ol" : "ul";
  return (
    <Tag
      className={`${list.type === "number" ? "list-decimal" : "list-disc"} space-y-2 pl-6 ${nested ? "mt-2" : ""}`}
    >
      {list.items.map((item) => (
        <Item key={item.key} item={item} />
      ))}
    </Tag>
  );
}

function Node({ node }: { node: BodyNode }) {
  return node.kind === "list" ? (
    <List list={node} />
  ) : (
    <Block block={node.block} />
  );
}

export function PortableText({
  blocks,
  className,
}: {
  blocks: TextBlock[];
  className?: string;
}) {
  return (
    <div className={className}>
      {groupLists(blocks).map((node) => (
        <Node
          key={node.kind === "list" ? node.key : node.block.key}
          node={node}
        />
      ))}
    </div>
  );
}
