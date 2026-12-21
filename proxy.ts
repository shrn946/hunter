import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/session";

/** First line of defence. Pages and actions still call requireUser(). */
export async function proxy(request: NextRequest) {
  const signedIn = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (signedIn || request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/unsubscribe" || request.nextUrl.pathname === "/api/cron/scheduled") return NextResponse.next();
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: ["/((?!_next/|d/|demo-icon|icon.svg|logo.svg).*)"] };
