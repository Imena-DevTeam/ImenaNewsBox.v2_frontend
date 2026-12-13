import { expect } from "@playwright/test";
import { env } from "./env";

/**
 * The emails the backend sent, read from Mailpit's API. Each test asks for
 * the newest message to an address with a subject, sent after a moment it
 * names, so an older code is never typed by mistake.
 */
interface Summary {
  ID: string;
  To: { Address: string }[];
  Subject: string;
  Created: string;
}

async function newest(
  to: string,
  subject: string,
  since: number,
): Promise<string | null> {
  const list = (await (
    await fetch(`${env.mailpit}/api/v1/messages?limit=50`)
  ).json()) as { messages: Summary[] };
  const found = list.messages.find(
    (one) =>
      one.Subject === subject &&
      Date.parse(one.Created) >= since &&
      one.To.some((who) => who.Address.toLowerCase() === to.toLowerCase()),
  );
  if (!found) return null;
  const message = (await (
    await fetch(`${env.mailpit}/api/v1/message/${found.ID}`)
  ).json()) as { Text: string };
  return message.Text;
}

/** Waits for the email and returns its text. */
export async function mailTo(
  to: string,
  subject: string,
  since: number,
): Promise<string> {
  let text: string | null = null;
  await expect
    .poll(
      async () => {
        text = await newest(to, subject, since);
        return text !== null;
      },
      { timeout: 60_000, intervals: [500, 1000, 2000] },
    )
    .toBe(true);
  return text!;
}

export const LOGIN_SUBJECT = "Your Imena NewsBox login code";
export const INVITED_SUBJECT = "You're invited to Imena NewsBox";

export async function loginCode(to: string, since: number): Promise<string> {
  const text = await mailTo(to, LOGIN_SUBJECT, since);
  const code = /\b(\d{5})\b/.exec(text)?.[1];
  if (!code) throw new Error("The login email holds no five-digit code");
  return code;
}

/** The invitation's link, pointing at this site. */
export async function invitationLink(
  to: string,
  since: number,
): Promise<string> {
  const text = await mailTo(to, INVITED_SUBJECT, since);
  const link = /(https?:\/\/\S+\/invitation#token=\S+)/.exec(text)?.[1];
  if (!link) throw new Error("The invitation email holds no link");
  return link;
}
