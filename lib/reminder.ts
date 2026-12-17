// The reminder email. It is edited in Settings and kept in the database, so the live site sends the same words.
export type Reminder = { subject: string; body: string };

export const REMINDER_KEY = "reminder";
/** Typed in the text where the business name goes; each business gets its own. */
export const BUSINESS = "{business}";

export const DEFAULT_REMINDER: Reminder = {
  subject: `A reminder for ${BUSINESS}`,
  body: `Hello ${BUSINESS} team,\n\nI wrote to you a little while ago about your website. Did you get a chance to look? I am happy to answer questions or change anything.`,
};

export function savedReminder(value: string | undefined): Reminder {
  return value ? (JSON.parse(value) as Reminder) : DEFAULT_REMINDER;
}

export function fillReminder({ subject, body }: Reminder, business: string): Reminder {
  const fill = (text: string) => text.split(BUSINESS).join(business);
  return { subject: fill(subject).slice(0, 190), body: fill(body) };
}
