// The event page while it loads: the same boxes as the page (the header's lines and picture, the
// key facts row, the tab strip and the overview's two columns), in the first page's still bars, so
// nothing jumps when the content arrives.
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Bar({ className }: { className?: string }) {
  return <Skeleton className={cn("skm-bar rounded-[2px]", className)} />;
}

export function EventSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the event">
      <div className="grid grid-cols-1 gap-x-12 gap-y-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="max-w-[820px]">
          <Bar className="h-3.5 w-1/3" />
          <Bar className="mt-4 h-9 w-5/6" />
          <Bar className="mt-3 h-9 w-2/3" />
          <Bar className="mt-5 h-4 w-1/2" />
          <Bar className="mt-7 h-11 w-64 rounded-full" />
        </div>
        <Bar className="aspect-[16/9] w-full rounded-[16px] max-xl:hidden" />
      </div>
      <div className="mt-8 grid grid-cols-2 gap-6 border-y border-rule py-4 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex flex-col gap-2">
            <Bar className="h-3 w-20" />
            <Bar className="h-4 w-24" />
          </div>
        ))}
      </div>
      <div className="mt-10 flex gap-7 border-b border-rule pb-3">
        <Bar className="h-4 w-16" />
        <Bar className="h-4 w-16" />
      </div>
      <div className="mt-8 grid grid-cols-1 gap-x-16 gap-y-3 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex flex-col gap-3">
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-5/6" />
          <Bar className="h-4 w-2/3" />
        </div>
        <div className="flex flex-col gap-3 max-lg:hidden">
          <Bar className="h-4 w-1/2" />
          <Bar className="h-4 w-3/4" />
        </div>
      </div>
    </div>
  );
}
