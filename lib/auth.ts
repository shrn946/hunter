import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { readSession, SESSION_COOKIE } from "@/lib/session";

export async function getUser() {
  const id = await readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!id) return null;
  return db.user.findUnique({ where: { id }, select: { id: true, email: true, name: true } });
}

/** Call in every protected page, action and route handler. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/login");
  return user;
}
