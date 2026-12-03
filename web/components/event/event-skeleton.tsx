// The event page while it loads: the same boxes as the page (the header's lines and picture, the
// verdict line and the steps beside the side column), in the first page's still bars, so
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
      {/* the verdict line, between its rules */}
      <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-3 border-t-[3px] border-b border-t-rule border-b-rule pt-6 pb-7 md:grid-cols-[240px_minmax(0,1fr)]">
        <div className="flex items-center gap-3.5">
          <Bar className="size-10 rounded-[10px]" />
          <Bar className="h-7 w-40" />
        </div>
        <div className="flex flex-col gap-3">
          <Bar className="h-5 w-full" />
          <Bar className="h-5 w-2/3" />
        </div>
      </div>
      <div className="mt-10 grid grid-cols-1 gap-x-16 gap-y-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex max-w-[760px] flex-col gap-5">
          <Bar className="h-6 w-32" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="grid grid-cols-[28px_minmax(0,1fr)] gap-x-4 border-t border-rule pt-5 first:border-t-0">
              <Bar className="size-6 rounded-[7px]" />
              <div className="flex flex-col gap-2.5">
                <Bar className="h-4 w-2/3" />
                <Bar className="h-4 w-full" />
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 max-lg:hidden">
          <Bar className="h-4 w-1/2" />
          <Bar className="h-4 w-3/4" />
        </div>
      </div>
    </div>
  );
}
