// One scheduled email per lead, kept as a Setting row. Used by the page and the scheduler.
export const SCHEDULE = "schedule:";
export const scheduleKey = (demoId: string) => SCHEDULE + demoId;
export const CRON_KEY = "cron-token";

export type ScheduleStatus = "SCHEDULED" | "SENDING" | "SENT" | "FAILED" | "CANCELLED";
export const SCHEDULE_LABEL: Record<ScheduleStatus, string> = { SCHEDULED: "Scheduled", SENDING: "Sending", SENT: "Sent", FAILED: "Failed", CANCELLED: "Cancelled" };

export type FollowUp = { days: number; subject: string; body: string };
/** Days after the email before: the first, second and third follow-up. */
export const FOLLOW_UP_DAYS = [4, 4, 4];
export const stepName = (step = 0) => (step ? `Follow-up ${step}` : "First email");
/** A lead at one of these stages has answered, so nothing more is sent by itself. */
export const ANSWERED = ["RESPONDED", "INTERESTED", "CONVERTED", "REJECTED"];

export type Schedule = {
  demoId: string; userId: string;
  to: string[]; subject: string; body: string; withDemo: boolean;
  /** When to send, and when this message was saved. Both UTC (ISO 8601). */
  at: string; created: string;
  /** The recipient's time zone (IANA name). When set, every send of this sequence goes out at 9:00 AM there, daylight saving included. */
  localZone?: string;
  status: ScheduleStatus;
  /** Addresses that already have it: never sent to again. */
  sent: string[];
  error?: string; claimedAt?: string;
  /** Still to come, each this many days after the one before it. `step`: 0 is the first email. */
  followUps?: FollowUp[]; step?: number;
  /** The follow-ups are all sent: anything more is written and sent by you. */
  byHand?: boolean;
  /** Held back because the client got in touch: nothing is sent until you resume. */
  paused?: boolean;
  log: { at: string; text: string }[];
};

export const logged = (s: Schedule, text: string) => [...s.log, { at: new Date().toISOString(), text }].slice(-12);
