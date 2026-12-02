import type { Article } from "@/types/post";
import { PortableText } from "./PortableText";

/**
 * The headline, the summary as the lead, and the story, at a width that is
 * comfortable to read.
 */
export function ArticleBody({ article }: { article: Article }) {
  return (
    <div className="mt-8 sm:mt-10">
      <h1 className="font-heading text-member-ink text-h4-m sm:text-h3 lg:text-h2 leading-tight font-bold tracking-tight uppercase">
        {article.title}
      </h1>

      <div className="mt-6 max-w-3xl">
        {article.summary ? (
          <p className="border-brand text-member-ink text-body-lg sm:text-h4 border-l-4 py-0.5 pl-4 font-medium italic">
            {article.summary}
          </p>
        ) : null}

        <PortableText
          blocks={article.body}
          className="text-body sm:text-body-lg text-member-ink/80 mt-6 space-y-5 font-normal"
        />
      </div>
    </div>
  );
}
