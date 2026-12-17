/** The email as the reader gets it. Sandboxed with no permissions: it only draws. */
export function EmailPreview({ html }: { html: string }) {
  return <iframe title="Email preview" sandbox="" srcDoc={html} className="h-[640px] w-full border border-slate2/30 bg-mist" />;
}
