// Home while it loads (Figma concept A): the silhouette of what is coming at its sizes, so nothing
// jumps when it arrives: the strip, the lead's words and rounded picture, then three cards. Still
// bars on the concept's neutral area; nothing moves.
function Bar({ className }: { className: string }) {
  return <span aria-hidden className={`block bg-(--qz-pic) ${className}`} />;
}

export function HomeLoading() {
  return (
    <div aria-busy="true" aria-label="Loading incidents" className="flex flex-col pb-16">
      <div className="h-[43px] border-b border-(--qz-rule)" />
      <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 sm:px-6 lg:px-12 xl:px-14 lg:pt-[86px]">
        <div className="flex flex-col gap-4">
          <Bar className="h-6 w-24 rounded-full" />
          <Bar className="h-12 w-full rounded-[6px]" />
          <Bar className="h-12 w-4/5 rounded-[6px]" />
          <Bar className="mt-6 h-5 w-3/4 rounded-[4px]" />
        </div>
        <Bar className="aspect-[1.91/1] w-full rounded-[14px]" />
      </div>
      <div className="mx-auto mt-16 grid w-full max-w-[1440px] gap-8 px-4 sm:grid-cols-3 sm:px-6 lg:px-12 xl:px-14">
        {[0, 1, 2].map((i) => (
          <Bar key={i} className="aspect-[384/250] w-full rounded-[12px]" />
        ))}
      </div>
    </div>
  );
}
