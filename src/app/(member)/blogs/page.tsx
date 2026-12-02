import type { Metadata } from "next";
import { BlogsHome } from "@/features/blogs/components/BlogsHome";
import { loadPosts } from "../_lib/posts";

export const metadata: Metadata = {
  title: "Blogs",
  description:
    "Stories, reflections and news written by members of the family.",
};

export default async function MemberBlogsPage() {
  return <BlogsHome posts={await loadPosts()} />;
}
