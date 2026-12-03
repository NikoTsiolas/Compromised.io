// A theme (#23): the incidents of one kind, by what a reader should do about them, from the API's
// own list for it. "Scams and warnings" has no sources yet (research is commissioned); its page
// says so plainly.
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { FeedRowsSkeleton } from "@/components/bencho-pro/home-skeleton";
import { PostGrid } from "@/components/posts/post-grid";
import { AppShell } from "@/components/shell/app-shell";
import { listEvents } from "@/lib/api";
import { toFeedItem } from "@/lib/feed";
import { withLogo } from "@/lib/logos";
import { THEMES, themeById } from "@/lib/nav";

// Every real theme is prerendered from generateStaticParams; only an unknown one reads its
// address at request time, to answer 404, so the route may block on it (round 4 audit: Next's
// "params accessed outside of <Suspense>").
export const instant = false;

export function generateStaticParams() {
  return THEMES.map((t) => ({ theme: t.id }));
}

export async function generateMetadata({ params }: PageProps<"/t/[theme]">) {
  const t = themeById((await params).theme);
  return { title: t ? `${t.label} · Compromised` : "Compromised" };
}

export default async function ThemePage({ params }: PageProps<"/t/[theme]">) {
  const t = themeById((await params).theme);
  if (!t) notFound();
  return (
    <AppShell current={`theme:${t.id}`}>
      <Suspense fallback={<FeedRowsSkeleton count={2} />}>
        <ThemeList id={t.id} />
      </Suspense>
    </AppShell>
  );
}

async function ThemeList({ id }: { id: string }) {
  await connection();
  const t = themeById(id)!;
  if (!t.tab) {
    return (
      <PostGrid
        title={t.label}
        purpose={t.purpose}
        items={[]}
        empty="Nothing here yet: the sources for scams and fraud warnings are still being chosen. Warnings will appear here once they are."
      />
    );
  }
  let items;
  try {
    items = (await listEvents(t.tab, undefined, 100)).events.map(toFeedItem).map(withLogo);
  } catch {
    return <p className="py-12 text-[0.9375rem] text-ink-2">Incidents could not be loaded. Please try again in a minute.</p>;
  }
  return <PostGrid title={t.label} purpose={t.purpose} items={items} empty="Nothing here yet." />;
}
