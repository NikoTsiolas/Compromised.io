"use client";
// The way back from an inner page (the owner, 2026-12-02: "add good back buttons and such for the
// sections back"). One control in the top bar beside the menu icon (since 2026-12-03): on a phone
// a round icon like the bar's others, from md the arrow and the name of where it leads.
//
// It is the browser's own Back whenever the reader came here from within the site, so it lands
// on the list they were in at their scroll position, and the browser's Back button and this one
// never disagree. With no such history (a shared link, a new tab) it is a plain link to the
// page's parent. One level, so no breadcrumb.
//
// The trail of pages a reader moved through is kept per tab (sessionStorage) to name the
// destination: a page change by the browser's Back or Forward (popstate) moves along it, any
// other page change adds to it, and a change of the address on the same page (a tab on an
// incident, Everything's order) replaces its last step, as those changes replace history too.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

import { themeById, type Place } from "@/lib/nav";

type Step = { path: string; url: string };
const KEY = "compromised:trail";

let popped = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => (popped = true));

function readTrail(): Step[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    const trail = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(trail) ? (trail as Step[]) : [];
  } catch {
    return [];
  }
}

function writeTrail(trail: Step[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(trail.slice(-50)));
  } catch {
    // private window or storage blocked: the control falls back to the parent link
  }
}

/** What a page is called on the way back to it. */
export function placeName(path: string): string {
  if (path === "/") return "Home";
  if (path.startsWith("/events/")) return "Previous incident";
  if (path.startsWith("/teams/") && path !== "/teams/confirm") return "Team";
  if (path.startsWith("/t/")) return themeById(path.slice(3))?.label ?? "Theme";
  const names: Record<string, string> = {
    "/everything": "Everything",
    "/my-services": "My services",
    "/services": "Your services",
    "/teams": "Teams",
    "/trends": "Trends",
    "/terminology": "Terminology",
    "/about": "About",
    "/how-we-score": "How we score",
    "/search": "Search",
    "/lookup": "Lookup",
    "/sign-in": "Sign in",
  };
  return names[path] ?? "Home";
}

/** Where a page leads back to when the reader arrived on it from outside the site. */
export function parentOf(path: string): string {
  if (path === "/sign-in/link") return "/sign-in";
  if (path === "/everything") return "/everything";
  if (path.startsWith("/teams/") && path !== "/teams/confirm") return "/teams";
  if (path === "/teams") return "/my-services";
  return "/";
}

/** Pages with nowhere to go back to: the first page and Everything unfiltered. */
function isTop(path: string, search: string) {
  return path === "/" || (path === "/everything" && search === "");
}

const shape =
  "flex h-10 items-center justify-self-start rounded-full text-ink transition-colors duration-(--motion-fast) hover:bg-(--c-pic) max-md:size-10 pointer-coarse:max-md:size-11 max-md:justify-center md:gap-1 md:pr-3.5 md:pl-2";

function Back({ href, name, onBack }: { href: string; name: string; onBack?: () => void }) {
  return (
    <Link
      href={href}
      data-slot="back"
      aria-label={`Back to ${name}`}
      onClick={
        onBack &&
        ((e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          e.preventDefault();
          onBack();
        })
      }
      className={shape}
    >
      <ChevronLeft aria-hidden className="size-[18px]" strokeWidth={1.75} />
      <span aria-hidden className="text-[0.875rem] leading-5 font-medium max-md:hidden">
        {name}
      </span>
    </Link>
  );
}

function Tracked() {
  const path = usePathname();
  const params = useSearchParams();
  const search = params.toString();
  const router = useRouter();
  const [previous, setPrevious] = useState<Step | null>(null);

  useEffect(() => {
    const url = path + (search ? `?${search}` : "");
    const trail = readTrail();
    if (popped) {
      // the browser's Back or Forward: step to this page if the trail holds it
      popped = false;
      let at = -1;
      for (let i = trail.length - 1; i >= 0; i--)
        if (trail[i].path === path) {
          at = i;
          break;
        }
      if (at >= 0) trail.splice(at + 1);
      else trail.push({ path, url });
    } else if (trail.at(-1)?.path === path) trail[trail.length - 1] = { path, url };
    else trail.push({ path, url });
    trail[trail.length - 1] = { path, url };
    writeTrail(trail);
    // a tab opened from a link copies the trail but not the history behind it
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the trail lives outside React
    setPrevious(trail.length > 1 && window.history.length > 1 ? trail[trail.length - 2] : null);
  }, [path, search]);

  if (isTop(path, search)) return <span aria-hidden />;
  if (previous) return <Back href={previous.url} name={placeName(previous.path)} onBack={() => router.back()} />;
  const parent = parentOf(path);
  return <Back href={parent} name={placeName(parent)} />;
}

/** Before the address is known on the client (and for a reader with no script): the parent
 * link, from the page's place in the menu, so it renders without reading the address. */
function Untracked({ top }: { top: boolean }) {
  if (top) return <span aria-hidden />;
  return <Back href="/" name="Home" />;
}

export function BackLink({ current }: { current?: Place }) {
  return (
    <Suspense fallback={<Untracked top={current === "home" || current === "everything"} />}>
      <Tracked />
    </Suspense>
  );
}
