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
  // The incident log (#18, #19, restructured 2026-12-01): the same shell as the page (the
  // filters, the centre column with the title, the calendar and the posts, words first, then the
  // overview without frames), so nothing jumps when the content arrives.
  return (
    <div
      aria-busy="true"
      aria-label="Loading incidents"
      className="grid grid-cols-1 gap-x-8 gap-y-4 pt-8 lg:grid-cols-[200px_minmax(0,1fr)_300px] xl:grid-cols-[220px_minmax(0,1fr)_340px] xl:gap-x-12"
    >
      <div className="hidden flex-col gap-3 lg:flex">
        {[0, 1, 2, 3].map((i) => (
          <Bar key={i} className="h-4 w-2/3" />
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-3">
        <Bar className="h-9 w-3/4" />
        <Bar className="h-4 w-1/3" />
        <Bar className="h-3.5 w-5/6" />
        <Bar className="mt-8 h-4 w-40" />
        <Bar className="h-[140px] w-full" />
        <Bar className="mt-8 h-6 w-48" />
        {[0, 1].map((i) => (
          <div key={i} className="mt-6">
            <PostBones />
          </div>
        ))}
      </div>
      <div className="hidden flex-col gap-3 lg:flex">
        <Bar className="h-4 w-2/3" />
        <Bar className="h-3.5 w-5/6" />
        <Bar className="mt-3 aspect-square w-[220px] self-center rounded-full" />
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
