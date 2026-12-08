/** Placeholder shown by loading.tsx while a page waits for the database. */
export function PageSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="กำลังโหลด" className="flex animate-pulse flex-col gap-6">
      <div className="h-9 w-48 rounded-xl bg-page/70" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-24 rounded-2xl bg-page/50" />
      ))}
      <span className="sr-only">กำลังโหลด…</span>
    </div>
  );
}
