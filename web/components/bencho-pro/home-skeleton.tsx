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
  return <Skeleton className={cn("skm-bar rounded-[6px]", className)} style={style} />;
}

/** One post: the headline, the meta line, the sentence and the evidence, then the picture. */
function PostBones() {
  return (
    <div className="flex flex-col gap-2.5">
      <Bar className="h-6 w-5/6" />
      <Bar className="h-3.5 w-1/2" />
      <Bar className="mt-1 h-3.5 w-full" />
      <Bar className="h-3.5 w-3/4" />
      <Bar className="mt-2 aspect-[4/3] w-full rounded-[16px] sm:aspect-[3/2]" />
    </div>
  );
}

export function HomeSkeleton() {
  // The first page (#23): the featured incident with Latest beside it, then a row of cards, at
  // the same sizes as the page, so nothing jumps when the content arrives.
  return (
    <div aria-busy="true" aria-label="Loading incidents" className="flex flex-col">
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)] xl:gap-x-16">
        <div className="flex flex-col gap-3">
          <Bar className="aspect-[4/3] w-full rounded-[20px] sm:aspect-[16/10]" />
          <Bar className="mt-1 h-4 w-5/6" />
          <Bar className="h-4 w-2/3" />
        </div>
        <div className="flex flex-col gap-5">
          <Bar className="h-6 w-24" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="grid grid-cols-[96px_minmax(0,1fr)] gap-4">
              <Bar className="aspect-[4/3] w-full rounded-[12px]" />
              <div className="flex flex-col gap-2">
                <Bar className="h-4 w-full" />
                <Bar className="h-3.5 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* the first theme's row, so the footer never shows in the first screen while it loads */}
      <hr className="mt-14 mb-12 border-rule" />
      <Bar className="h-6 w-64" />
      <Bar className="mt-2 h-4 w-96 max-w-full" />
      <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className={i === 1 ? "max-sm:hidden" : i === 2 ? "max-lg:hidden" : undefined}>
            <Bar className="aspect-[3/2] w-full rounded-[16px]" />
            <Bar className="mt-3 h-4 w-5/6" />
            <Bar className="mt-2 h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Results while they load, on search and lookup: the post's own boxes (#19). */
export function FeedRowsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-14">
      {Array.from({ length: count }, (_, i) => i).map((i) => (
        <PostBones key={i} />
      ))}
    </div>
  );
}
