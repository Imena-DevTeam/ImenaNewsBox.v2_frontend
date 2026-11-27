/** Somebody on either end of a wish, as every member sees them. */
export interface WishPerson {
  id: string;
  name: string;
  /** A portrait's address, or empty. */
  photo: string;
}

/**
 * One birthday wish (`WishRead`). `year` is the year of the birthday it was
 * sent for, never a year of birth.
 */
export interface Wish {
  id: string;
  from: WishPerson;
  to: WishPerson;
  year: number;
  message: string;
  /** ISO. */
  sentAt: string;
  /** Whether its sender changed it after sending. */
  edited: boolean;
}

/** The signed-in person's wishes: the first page of each list, newest
    first, and how many there are in all. */
export interface MyWishes {
  received: Wish[];
  receivedTotal: number;
  sent: Wish[];
  sentTotal: number;
}
