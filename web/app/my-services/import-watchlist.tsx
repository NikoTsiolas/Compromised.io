"use client";

// Offers to add the watch list this browser kept before signing in (lib/watchlist.ts) to the
// account, in one request (PLUMBING, #24). Shown after the first sign-in.
import { useWatchlist } from "@/lib/watchlist";

const MAX_IMPORT = 50;

export function ImportWatchlist({ csrf }: { csrf: string }) {
  const names = useWatchlist().slice(0, MAX_IMPORT);
  if (names.length === 0) return null;
  return (
    <form method="post" action="/api/account/import">
      <input type="hidden" name="csrf" value={csrf} />
      {names.map((name) => (
        <input key={name} type="hidden" name="names" value={name} />
      ))}
      <p>
        This browser is watching {names.length} {names.length === 1 ? "name" : "names"}:{" "}
        {names.join(", ")}.
      </p>
      <button type="submit">Add them to My services</button>
    </form>
  );
}
