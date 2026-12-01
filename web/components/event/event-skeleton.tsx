// The event page while it loads: the same column and boxes as the page (the post card at its
// head, 3:2 or 4:5 on phones, then the record's rows), in the first page's still bars, so nothing
// jumps when the content arrives.
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Bar({ className }: { className?: string }) {
  return <Skeleton className={cn("skm-bar rounded-[2px]", className)} />;
}

export function EventSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the event" className="mx-auto max-w-[880px]">
      <Bar className="h-9 w-5/6" />
      <Bar className="mt-3 h-3.5 w-1/2" />
      <Bar className="mt-3 h-3.5 w-2/3" />
      <Bar className="mt-4 aspect-[4/3] w-full rounded-[16px] sm:aspect-[3/2]" />
      <div className="mt-10 flex flex-col gap-3 border-t border-rule pt-6 md:pl-[220px]">
        <Bar className="h-4 w-full" />
        <Bar className="h-4 w-5/6" />
      </div>
    </div>
  );
}
