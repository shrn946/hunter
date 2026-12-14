import type { Metadata } from "next";
import { Table } from "@/components/list";
import { EmptyState, PageBanner, Section } from "@/components/page";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage() {
  await requireUser();
  const rows = await db.activityLog.findMany({ include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 100 });

  return (
    <>
      <PageBanner title="Activity" intro="The last 100 things that happened." />
      <Section>
        {rows.length === 0 ? (
          <EmptyState title="Nothing here yet" text="Activity history will be listed here." />
        ) : (
          <Table head={["When (UTC)", "Who", "What", "Record"]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                <td>{r.user?.email}</td>
                <td>{r.action}</td>
                <td>{(r.detail as { name?: string } | null)?.name}</td>
              </tr>
            ))}
          </Table>
        )}
      </Section>
    </>
  );
}
