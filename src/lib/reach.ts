/**
 * A server action's answer, or a plain refusal when the call itself failed.
 *
 * Every action in `app/actions` answers rather than throws: a refusal is
 * `{ ok: false, message }`. But the call can still reject on the way: the
 * device went offline, the request was larger than the host carries, or the
 * site was deployed again under a page that was already open and the action
 * it names is gone. A rejection left alone is worse than a refusal in every
 * caller: a form that says nothing, a button stuck on "Saving…", and inside
 * `startTransition` the whole page replaced by the error screen, with what
 * was typed lost.
 *
 * So every call from the browser goes through here, and a rejection becomes
 * one more refusal the caller already knows how to show.
 *
 * The second parameter is a check, not an argument: it makes this a type
 * error for an action whose refusal needs more than a message (the
 * invitation's `invalid`), because a made-up refusal would lie about it.
 */
export const UNREACHED =
  "That did not go through. Check your connection and try again.";

type Refusal = { ok: false; message: string };

export async function reach<T extends { ok: boolean }>(
  call: Promise<T>,
  ..._fits: Refusal extends T ? [] : [never]
): Promise<T> {
  try {
    return await call;
  } catch {
    /* Safe: the check above refuses any T a Refusal is not one of. */
    const refusal: Refusal = { ok: false, message: UNREACHED };
    return refusal as unknown as T;
  }
}
