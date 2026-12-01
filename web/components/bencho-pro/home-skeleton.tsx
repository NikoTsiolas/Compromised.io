// The first page while it loads: the same grid and boxes as the real page (the incident log's
// posts and its instruments), so when the content arrives nothing jumps. On shadcn Skeleton.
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
  // The incident log (#18, #19): the same shell as the page (the sidebar, the centre column with
  // the title, the calendar and the posts at the card's own 3:2, 4:5 on phones, and the
  // instruments), so nothing jumps when the content arrives.
  const widget = "rounded-[16px] border border-rule p-5";
  return (
    <div
      aria-busy="true"
      aria-label="Loading incidents"
      className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 lg:grid-cols-[220px_minmax(0,1fr)_300px] xl:grid-cols-[240px_minmax(0,1fr)_340px] xl:gap-x-10"
    >
      <div className="hidden flex-col gap-2 lg:flex">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Bar key={i} className="h-9 w-full rounded-full" />
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <Bar className="h-9 w-3/4" />
        <Bar className="h-4 w-5/6" />
        <Bar className="mt-8 h-4 w-40" />
        <Bar className="h-[140px] w-full" />
        <Bar className="mt-8 h-5 w-48" />
        {[0, 1].map((i) => (
          <div key={i} className="mt-4 flex flex-col gap-3">
            <Bar className="aspect-[4/5] w-full rounded-[20px] sm:aspect-[3/2]" />
            <Bar className="h-3.5 w-1/2" />
            <Bar className="h-3.5 w-5/6" />
          </div>
        ))}
      </div>
      <div className="hidden flex-col gap-4 lg:flex">
        {[0, 1].map((i) => (
          <div key={i} className={`${widget} flex flex-col gap-2`}>
            <Bar className="h-4 w-1/2" />
            <Bar className="h-3.5 w-5/6" />
            <Bar className="mt-4 h-[200px] w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Results while they load, on search and lookup: the post card's own boxes (#19). */
export function FeedRowsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-12">
      {Array.from({ length: count }, (_, i) => i).map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <Bar className="aspect-[4/5] w-full rounded-[20px] sm:aspect-[3/2]" />
          <Bar className="h-3.5 w-1/2" />
          <Bar className="h-3.5 w-5/6" />
        </div>
      ))}
    </div>
  );
}
