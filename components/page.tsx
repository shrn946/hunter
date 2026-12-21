export function PageBanner({ title, intro }: { title: string; intro: string }) {
  return (
    <div className="border-t border-white/10 bg-ink">
      <div className="mx-auto max-w-7xl px-5 py-8 md:py-12">
        <h1 className="text-4xl font-extrabold tracking-[0.08em] text-white [overflow-wrap:anywhere] md:text-6xl">{title}</h1>
        <p className="mt-3 max-w-xl text-slate2">{intro}</p>
      </div>
    </div>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="border-t-4 border-brand bg-white px-6 py-14 text-center">
      <h2 className="text-2xl font-bold tracking-wide text-ink">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm">{text}</p>
    </div>
  );
}

export function Section({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-7xl px-4 py-6 sm:px-5 sm:py-10">{children}</div>;
}
