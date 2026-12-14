"use client";

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  addComment,
  deleteComment,
  editComment,
  setLike,
} from "@/app/actions/reactions";
import { reach } from "@/lib/reach";
import type { BlogComment } from "../comments";

/** Who is reading, so the page knows which comments they may change. */
export interface Reader {
  id: string;
  /** A social media manager or an administrator, who may delete any. */
  moderates: boolean;
}

interface Reactions {
  likes: number;
  liked: boolean;
  /** A like on its way to the server. */
  liking: boolean;
  toggleLike: () => Promise<string | null>;
  comments: BlogComment[];
  /** Each answers null when it worked, or what went wrong. */
  add: (body: string) => Promise<string | null>;
  edit: (id: string, body: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  mayEdit: (comment: BlogComment) => boolean;
  mayRemove: (comment: BlogComment) => boolean;
}

const ReactionsContext = createContext<Reactions | null>(null);

/**
 * A story's likes and comments, shared by the bar under the story (the like
 * button and the comment count) and the comments below it, so the two
 * never disagree. The server sends them with the page; every change goes
 * through a server action and the page shows what the backend answered.
 */
export function ArticleReactions({
  postId,
  slug,
  likes: initialLikes,
  liked: initialLiked,
  comments: initialComments,
  reader,
  children,
}: {
  postId: string;
  slug: string;
  likes: number;
  liked: boolean;
  comments: BlogComment[];
  reader: Reader;
  children: ReactNode;
}) {
  const [likes, setLikes] = useState(initialLikes);
  const [liked, setLiked] = useState(initialLiked);
  const [liking, setLiking] = useState(false);
  const [comments, setComments] = useState(initialComments);
  /* Two quick taps happen before React has drawn the first one: the ref
     knows at once, where the state would not yet. */
  const inFlight = useRef(false);

  const toggleLike = async () => {
    if (inFlight.current) return null;
    inFlight.current = true;
    const next = !liked;
    setLiking(true);
    /* Shown at once; put back if the server says no. */
    setLiked(next);
    setLikes((count) => Math.max(0, count + (next ? 1 : -1)));
    const outcome = await reach(setLike(postId, slug, next));
    inFlight.current = false;
    setLiking(false);
    if (!outcome.ok) {
      setLiked(!next);
      setLikes((count) => Math.max(0, count + (next ? -1 : 1)));
      return outcome.message;
    }
    setLiked(outcome.likedByMe);
    if (outcome.likes !== null) setLikes(outcome.likes);
    return null;
  };

  const add = async (body: string) => {
    const outcome = await reach(addComment(postId, slug, body));
    if (!outcome.ok) return outcome.message;
    setComments((all) => [...all, outcome.comment]);
    return null;
  };

  const edit = async (id: string, body: string) => {
    const outcome = await reach(editComment(id, slug, body));
    if (!outcome.ok) return outcome.message;
    setComments((all) =>
      all.map((comment) =>
        comment.id === id
          ? /* The posting time stays the first one. */
            { ...outcome.comment, postedAt: comment.postedAt }
          : comment,
      ),
    );
    return null;
  };

  const remove = async (id: string) => {
    const outcome = await reach(deleteComment(id, slug));
    if (!outcome.ok) return outcome.message;
    setComments((all) => all.filter((comment) => comment.id !== id));
    return null;
  };

  return (
    <ReactionsContext.Provider
      value={{
        likes,
        liked,
        liking,
        toggleLike,
        comments,
        add,
        edit,
        remove,
        mayEdit: (comment) => comment.authorId === reader.id,
        mayRemove: (comment) =>
          comment.authorId === reader.id || reader.moderates,
      }}
    >
      {children}
    </ReactionsContext.Provider>
  );
}

export function useArticleReactions(): Reactions {
  const value = useContext(ReactionsContext);
  if (!value) {
    throw new Error("useArticleReactions needs <ArticleReactions> around it");
  }
  return value;
}
