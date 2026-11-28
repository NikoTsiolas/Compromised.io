// The first page while it loads: the same grid and boxes as the real page (the incident log's
// cards and its instruments), so when the content arrives nothing jumps. On shadcn Skeleton.
//
// The bars breathe in colour, not opacity, after the Bencho "Skeleton morph" block (Bencho Pro
// licence, see README.md): "the breath is in the COLOUR, not the opacity, so it can keep going
// on a bar still waiting its turn". Its morph into the content is not used here, because the
// content is streamed in by the server rather than hidden inside the skeleton; the reveal is a
// short view transition instead (app/page.tsx). Breathing stops under reduced motion.
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Bar({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <Skeleton className={cn("skm-bar rounded-[2px]", className)} style={style} />;
}

export function HomeSkeleton() {
  // The incident log (#18): a column of image-first cards with the instruments as a rail beside
  // it on desktop and above it on smaller screens, as the page lays them out.
  const card = "rounded-[16px] border border-rule p-4 sm:p-5";
  return (
    <div aria-busy="true" aria-label="Loading incidents">
      <div className="h-11" />
      <div className="mt-2 grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,680px)_340px] lg:justify-center">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:col-start-2 lg:row-start-1 lg:flex lg:flex-col">
          {[0, 1].map((i) => (
            <div key={i} className={`${card} flex flex-col gap-2`}>
              <Bar className="h-4 w-1/2" />
              <Bar className="h-3.5 w-5/6" />
              <Bar className="mt-4 h-[220px] w-full" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 lg:col-start-1 lg:row-start-1">
          <Bar className="h-5 w-48" />
          {[0, 1].map((i) => (
            <div key={i} className={`${card} flex flex-col gap-3`}>
              <div className="flex items-center gap-3">
                <Bar className="size-10 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Bar className="h-4 w-1/2" />
                  <Bar className="h-3 w-1/3" />
                </div>
              </div>
              <Bar className="aspect-video w-full" />
              <Bar className="h-3.5 w-full" />
              <Bar className="h-3.5 w-5/6" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Feed rows while they load: the same boxes as FeedRow. Also used by the search results. */
export function FeedRowsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => i).map((i) => (
        <div
          key={i}
          className="grid grid-cols-[minmax(0,1fr)_96px] gap-x-4 border-b border-rule py-4 sm:grid-cols-[200px_minmax(0,1fr)] sm:gap-x-6 sm:py-5"
        >
          <Bar className="col-start-2 aspect-[4/3] w-full sm:col-start-1" />
          <div className="col-start-1 row-start-1 flex flex-col gap-2 sm:col-start-2">
            <Bar className="h-3 w-1/4" />
            <Bar className="h-5 w-4/5" />
            <Bar className="h-3 w-1/5" />
            <Bar className="mt-2 h-4 w-full" />
          </div>
        </div>
      ))}
    </>
  );
}
