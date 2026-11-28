// The first page while it loads: the same grid and boxes as the real page (the incident log's
// three instruments, then its cards), so when the content arrives nothing jumps. On shadcn
// Skeleton.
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
  // The incident log (#18): the band of three instruments, then the grid of cards.
  return (
    <div aria-busy="true" aria-label="Loading incidents">
      <div className="h-11 border-b border-rule" />
      <div className="grid grid-cols-1 gap-y-8 border-b border-rule pt-6 pb-8 sm:pt-8 md:grid-cols-2 md:gap-x-8 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Bar className="h-4 w-1/2" />
            <Bar className="h-3.5 w-5/6" />
            <Bar className="h-3.5 w-2/3" />
            <Bar className="mt-4 h-[220px] w-full" />
          </div>
        ))}
      </div>
      <Bar className="mt-8 h-5 w-48" />
      <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Bar className="aspect-[16/10] w-full" />
            <Bar className="mt-2 h-4 w-3/4" />
            <Bar className="h-3 w-1/2" />
            <Bar className="mt-1 h-3.5 w-full" />
            <Bar className="h-3.5 w-5/6" />
          </div>
        ))}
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
