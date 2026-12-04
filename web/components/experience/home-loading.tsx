// Home while it loads (the home rebuild, 2026-12-03): the silhouette of the page that is coming, at
// its sizes, so nothing jumps when the content arrives: the globe's circle, the reader's heading
// and a row of logo discs, the count, then the featured picture's frame. Still bars, no shimmer
// or breathing (nothing on Home loops but the globe).
function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`skm-bar block ${className}`} />;
}

export function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading incidents" className="flex flex-col gap-16 sm:gap-24">
      <div className="grid grid-cols-2 items-center gap-x-6 gap-y-10 lg:mr-12 lg:grid-cols-[minmax(0,3fr)_minmax(0,6fr)_minmax(0,2.4fr)] lg:gap-x-12">
        <div className="col-span-2 flex flex-col gap-4 lg:order-2 lg:col-span-1">
          <Bar className="h-11 w-3/4 rounded-[4px]" />
          <Bar className="h-4 w-2/3 rounded-[4px]" />
          <Bar className="mt-2 h-11 w-full rounded-[4px]" />
          <div className="grid grid-cols-4 gap-4 sm:grid-cols-8">
            {Array.from({ length: 8 }, (_, i) => (
              <Bar key={i} className="mx-auto size-14 rounded-full" />
            ))}
          </div>
        </div>
        <div className="flex justify-center lg:order-1">
          <Bar className="size-[148px] rounded-full sm:size-[236px]" />
        </div>
        <div className="flex flex-col gap-3 lg:order-3">
          <Bar className="h-4 w-20 rounded-[4px]" />
          <Bar className="h-16 w-24 rounded-[4px]" />
        </div>
      </div>
      <Bar className="-mt-4 h-[min(68vh,600px)] min-h-[440px] rounded-[6px] sm:-mt-10 lg:mr-12" />
    </div>
  );
}
