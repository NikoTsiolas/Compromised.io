// Home while it loads (the home rebuild, 2026-12-03): the silhouette of the page that is coming,
// at its sizes, so nothing jumps when the content arrives: the dateline's rules, the three
// instrument columns (the globe's circle, the reader's heading and logo discs, the count), then
// the featured picture and its headline. Still bars, no shimmer (nothing on Home loops but the
// globe).
function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`skm-bar block ${className}`} />;
}

export function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading incidents" className="flex flex-col gap-14 sm:gap-20">
      <div className="-mb-6 border-y border-rule py-3 sm:-mb-10">
        <Bar className="h-3 w-40" />
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_minmax(0,2.5fr)] lg:gap-0">
        <div className="col-span-2 flex flex-col gap-4 lg:order-2 lg:col-span-1 lg:border-x lg:border-rule lg:px-10">
          <Bar className="h-10 w-2/3" />
          <Bar className="h-4 w-3/4" />
          <Bar className="mt-2 h-11 w-full" />
          <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
            {Array.from({ length: 8 }, (_, i) => (
              <Bar key={i} className="mx-auto size-14 rounded-full" />
            ))}
          </div>
        </div>
        <div className="flex justify-center lg:order-1 lg:pr-10">
          <Bar className="size-[140px] rounded-full sm:size-[208px]" />
        </div>
        <div className="flex flex-col gap-3 lg:order-3 lg:pl-10">
          <Bar className="h-4 w-20" />
          <Bar className="h-16 w-24" />
        </div>
      </div>
      <div className="grid gap-6 border-t border-rule pt-8 sm:pt-10 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:gap-8">
        <Bar className="aspect-[4/3] w-full md:aspect-auto md:min-h-[420px]" />
        <div className="flex flex-col gap-3">
          <Bar className="h-12 w-full" />
          <Bar className="h-12 w-4/5" />
          <Bar className="mt-3 h-4 w-full" />
          <Bar className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}
