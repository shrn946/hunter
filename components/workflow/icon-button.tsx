// An icon with its name shown on hover or keyboard focus. A link when `href` is given, otherwise a button.
type Props = { label: string; children: React.ReactNode; onClick?: () => void; href?: string; disabled?: boolean; active?: boolean; highlight?: boolean; small?: boolean; align?: "left" | "right" };

export function IconButton({ label, children, onClick, href, disabled, active, highlight, small, align = "right" }: Props) {
  const style = `inline-flex items-center justify-center transition-colors ${small ? "size-7 text-slate2 hover:text-brand" : `size-9 border ${highlight ? "border-amber-500 bg-amber-400 text-ink hover:bg-amber-500" : `border-brand ${active ? "bg-brand text-white" : "text-brand hover:bg-brand hover:text-white"}`}`} ${disabled ? "cursor-not-allowed opacity-40" : ""}`;
  return (
    <span className="group relative inline-flex">
      {href && !disabled ? (
        <a href={href} target="_blank" rel="noreferrer" aria-label={label} className={style}>{children}</a>
      ) : (
        // aria-disabled rather than disabled, so the hover text still explains why.
        <button type="button" aria-label={label} aria-disabled={disabled} aria-pressed={active} onClick={disabled ? undefined : onClick} className={style}>{children}</button>
      )}
      <span role="tooltip" className={`pointer-events-none absolute bottom-full z-20 mb-1 hidden w-max max-w-72 break-all bg-ink px-2 py-1 text-xs font-semibold normal-case text-white group-focus-within:block group-hover:block ${align === "right" ? "right-0" : "left-0"}`}>{label}</span>
    </span>
  );
}
