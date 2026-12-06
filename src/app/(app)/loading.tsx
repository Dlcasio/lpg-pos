// Gives every page inside (app) its own <Suspense> boundary.
// Next.js 16 (Cache Components) requires this for pages that read
// the signed-in user. It also shows while a page is loading.
export default function Loading() {
    return (
      <div className="mx-auto max-w-6xl space-y-4" aria-busy="true">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-neutral-200" />
        <div className="h-4 w-64 animate-pulse rounded-lg bg-neutral-200" />
        <div className="grid gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-2xl bg-neutral-200"
            />
          ))}
        </div>
      </div>
    );
  }