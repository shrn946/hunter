import { AutoRefresh } from "@/components/build";
import { LocalOnly } from "@/components/studio/shared";
import { publishAction, rebuildAction } from "@/lib/build-actions";
import { STUDIO } from "@/lib/mode";
import { canGenerate, kickOnline } from "@/lib/online";

type Props = { id: string; slug: string; status: string; error: string | null; published: boolean; built: boolean; version: number };

export async function BuildPanel({ id, slug, status, error, published, built, version }: Props) {
  const busy = status === "QUEUED" || status === "BUILDING";
  const can = await canGenerate();
  if (busy && can) kickOnline();
  return (
    <div className="mb-8 border-t-4 border-accent bg-white p-6">
      {busy && <AutoRefresh />}
      <h2 className="text-2xl font-bold tracking-wide text-ink">Generated page</h2>
      <p role="status" className="mt-2 text-sm">
        {status === "QUEUED" && <>Waiting to be built.{STUDIO && <> Keep <code>npm run worker</code> running on your computer.</>}</>}
        {status === "BUILDING" && "Claude is building the page. This can take a few minutes."}
        {status === "DONE" && "Ready to check."}
        {status === "FAILED" && <span className="font-semibold text-red-700">It failed: {error}</span>}
      </p>
      {built && (
        <>
          <iframe key={version} title="Demo preview" src={`/leads/${id}/preview`} sandbox="allow-scripts" className="mt-4 h-[600px] w-full border border-slate2/40" />
          <div className="mt-3 flex flex-wrap items-center gap-4 text-sm">
            <a href={`/leads/${id}/preview`} target="_blank" rel="noreferrer" className="font-semibold text-brand underline">Open full page</a>
            <form action={publishAction.bind(null, id, !published)}>
              <button type="submit" className="btn">{published ? "Unpublish" : "Publish"}</button>
            </form>
            {published && <a href={`/d/${slug}`} target="_blank" rel="noreferrer" className="underline">Public link: /d/{slug}</a>}
          </div>
        </>
      )}
      {!can && !busy && !built && <p className="mt-4"><LocalOnly /></p>}
      {can && !busy && (
        <form action={rebuildAction.bind(null, id)} className="mt-5">
          {built && <textarea name="change" required rows={3} aria-label="What should change" placeholder="What should change?" className="field" />}
          <button type="submit" className="btn mt-3">{built ? "Make changes" : "Try again"}</button>
        </form>
      )}
    </div>
  );
}
