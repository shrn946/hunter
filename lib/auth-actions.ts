"use server";

import bcrypt from "bcryptjs";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_SECONDS, signSession } from "@/lib/session";

const Credentials = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email().max(190)),
  password: z.string().min(1).max(200),
});

const WINDOW_MS = 15 * 60 * 1000;
/** Compared against when the email is unknown, so both cases take the same time. */
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 12);

export async function login(_: unknown, formData: FormData) {
  const parsed = Credentials.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter your email and password." };
  const { email, password } = parsed.data;

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const since = new Date(Date.now() - WINDOW_MS);
  const [fromHere, total] = await Promise.all([
    db.loginAttempt.count({ where: { email, ip, createdAt: { gte: since } } }),
    db.loginAttempt.count({ where: { email, createdAt: { gte: since } } }),
  ]);
  // The address header can be faked, so there is also a cap for the email as a whole.
  if (fromHere >= 5 || total >= 30) return { error: "Too many attempts. Try again in 15 minutes." };

  // Recorded before the password check, so parallel guesses count too.
  await db.loginAttempt.create({ data: { email, ip } });

  const user = await db.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !ok) return { error: "Wrong email or password." };

  await db.loginAttempt.deleteMany({ where: { email } });
  await db.activityLog.create({ data: { userId: user.id, action: "login" } });
  (await cookies()).set(SESSION_COOKIE, await signSession(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
