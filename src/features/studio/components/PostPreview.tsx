import { Photo as Image } from "@/components/ui/Photo";
import { PortableText } from "@/features/blogs/components/PortableText";
import type { PostCover, TextBlock } from "@/types/post";
import { reading } from "../writing";

/**
 * What the family will see: the words as the blocks they become, drawn by
 * the same renderer the story page uses, so a heading, a list or a link
 * looks here as it will there.
 *
 * It is deliberately not `ArticleDetailView`: that renders the author, likes
 * and comments of a published story, none of which exist while a post is
 * being written.
 */
export function PostPreview({
  title,
  category,
  summary,
  blocks,
  cover,
}: {
  title: string;
  category: string;
  summary: string;
  blocks: TextBlock[];
  /** A chosen file's object URL, or the post's own cover. */
  cover: PostCover | null;
}) {
  const counted = reading(blocks);
  const local = typeof cover?.src === "string" && cover.src.startsWith("blob:");

  return (
    <article className="min-w-0">
      {category.trim() ? (
        <p className="text-caption text-brand font-semibold tracking-widest uppercase">
          {category}
        </p>
      ) : null}

      <h1 className="text-h2-m md:text-h2 text-member-ink mt-3 text-balance">
        {title.trim() || "Untitled"}
      </h1>

      <p className="text-caption text-muted mt-3">
        {counted.minutes > 0
          ? `${counted.minutes} min read`
          : "Nothing to read yet"}
      </p>

      {cover ? (
        <Image
          src={cover.src}
          alt={cover.alt}
          width={960}
          height={540}
          /* A chosen file has no intrinsic size and never reaches the
             optimiser. */
          unoptimized={local}
          style={
            cover.position ? { objectPosition: cover.position } : undefined
          }
          className="mt-6 h-64 w-full rounded-lg object-cover md:h-80"
        />
      ) : (
        <p className="border-member-border bg-member-panel text-body-sm text-muted mt-6 rounded-lg border border-dashed px-5 py-10 text-center">
          No cover photograph yet. The blog leads every story with one.
        </p>
      )}

      {summary.trim() ? (
        <p className="text-body text-member-ink mt-6 max-w-prose font-medium italic">
          {summary}
        </p>
      ) : null}

      {blocks.length > 0 ? (
        <PortableText
          blocks={blocks}
          className="text-body sm:text-body-lg text-member-ink/80 mt-6 max-w-prose space-y-5 font-normal"
        />
      ) : (
        <p className="text-body text-muted mt-6">
          Nothing written yet. A blank line starts a new paragraph.
        </p>
      )}
    </article>
  );
}
