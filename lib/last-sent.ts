import { db } from "./db";

/** When each client was last emailed, written for people: "12 Dec 2026". */
export async function lastSentByClient() {
  const sent = await db.emailHistory.groupBy({ by: ["clientId"], where: { status: "ACCEPTED" }, _max: { createdAt: true } });
  return new Map(sent.map((s) => [s.clientId, s._max.createdAt!.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })]));
}
