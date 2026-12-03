"use client";

// Offers to add the watch list this browser kept before signing in (lib/watchlist.ts) to the
// account, in one request (#24). Offered on the first visit after signing in, when this browser
// watches something.
import { command } from "@/components/log/controls";
import { useWatchlist } from "@/lib/watchlist";

const MAX_IMPORT = 50;

export function ImportWatchlist({ csrf, offered }: { csrf: string; offered: boolean }) {
  const names = useWatchlist().slice(0, MAX_IMPORT);
  if (!offered || names.length === 0) return null;
  return (
    <form method="post" action="/api/account/import" className="mt-6 flex max-w-[64ch] flex-col gap-3 border-y border-rule py-5">
      <input type="hidden" name="csrf" value={csrf} />
      {names.map((name) => (
        <input key={name} type="hidden" name="names" value={name} />
      ))}
      <p className="text-[0.9375rem] leading-[1.375rem] text-ink-2">
        This browser was watching {names.join(", ")}. Add {names.length === 1 ? "it" : "them"} to your
        services so every device you sign in on keeps the list.
      </p>
      <button type="submit" className={`${command} self-start`}>
        Add {names.length === 1 ? "it" : "them"} to My services
      </button>
    </form>
  );
}
