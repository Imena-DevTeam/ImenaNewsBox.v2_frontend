import type { UserPublicRead, WishRead } from "@/types/wire";
import type { Wish, WishPerson } from "@/types/wish";

function personOf(user: UserPublicRead): WishPerson {
  return {
    id: user.id,
    name: user.display_name,
    photo: user.photo_url ?? "",
  };
}

/** The backend's wish, as the lists render it. Both timestamps are set by
    the database in one transaction, so they only differ after an edit. */
export function wishFromRead(read: WishRead): Wish {
  return {
    id: read.id,
    from: personOf(read.sender),
    to: personOf(read.recipient),
    year: read.year,
    message: read.message,
    sentAt: read.created_at,
    edited: read.updated_at !== read.created_at,
  };
}
