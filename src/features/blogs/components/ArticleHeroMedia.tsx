import { placeholderFor } from "@/types/media";
import { Photo as Image } from "@/components/ui/Photo";
import { imenaCrest } from "@/lib/images";
import { coverTransitionName } from "@/lib/transition-names";
import type { Article } from "@/types/post";

/**
 * The picture the story opens on: its cover when it has one, otherwise the
 * family crest on a soft lavender wash, so the page never opens on an empty
 * grey box.
 */
export function ArticleHeroMedia({ article }: { article: Article }) {
  const frame =
    "border-member-border shadow-member relative aspect-video w-full overflow-hidden rounded-lg border sm:rounded-lg md:aspect-2/1";
  const { cover } = article;

  if (cover) {
    return (
      <div
        className={`${frame} group bg-member-tint`}
        style={{ viewTransitionName: coverTransitionName(article.slug) }}
      >
        <Image
          src={cover.src}
          alt={cover.alt}
          fill
          priority
          placeholder={placeholderFor(cover.src)}
          sizes="(min-width: 1024px) 896px, 100vw"
          style={{ objectPosition: cover.position }}
          className="object-cover transition-transform duration-500 group-hover:scale-102 motion-reduce:transition-none"
        />
      </div>
    );
  }

  return (
    <div className={`${frame} bg-member-tint`}>
      <Image
        src={imenaCrest}
        alt="IMENA family crest"
        priority
        sizes="(min-width: 768px) 16rem, 10rem"
        className="absolute top-1/2 left-1/2 h-auto w-40 -translate-x-1/2 -translate-y-1/2 md:w-64"
      />
    </div>
  );
}
