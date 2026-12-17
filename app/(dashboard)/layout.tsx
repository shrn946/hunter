import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";
import { logout } from "@/lib/auth-actions";
import { STUDIO } from "@/lib/mode";

export default async function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader simple={STUDIO} />
      <main className="flex-1">{children}</main>
      <footer className="flex flex-wrap items-center justify-center gap-4 bg-ink px-5 py-6 text-sm text-slate2">
        <span>Signed in as {user.email}</span>
        <form action={logout}>
          <button type="submit" className="font-semibold text-accent hover:text-white">Sign out</button>
        </form>
      </footer>
    </div>
  );
}
