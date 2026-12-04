// Home's frame, copied from The New Yorker's web home (the home rebuild, 2026-12-03; the owner:
// "copy it one for one color and all then we'll modify"). Their masthead: 64px, the mark centred,
// at the right two text links, a filled #0879BF button and search, one #E5E5E5 hairline under it.
// No side menu: their navigation is the centred row of sections under the lead story
// (home-experience.tsx), and on phones the site's bottom bar stays. Their footer: #121212, the
// mark, columns of #A2A2A2 links. The mark is Compromised's own, never theirs.
//
// Faces: theirs are licensed (Irvin Heading, Adobe Caslon, Neutraface, Graphik), so the closest
// Google Fonts stand in, chosen against crops of their own rendered text at the measured sizes
// (.scratch/v1/home-rebuild/newyorker/font-match.png).
import { Cinzel, EB_Garamond, Inter, Josefin_Sans } from "next/font/google";
import { Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BottomTabBar } from "@/components/bencho-pro/bottom-tab-bar";
import { ThemeSwitch } from "@/components/bencho-pro/theme-switch";
import { PhoneMenu } from "@/components/shell/phone-menu";
import { Profile } from "@/components/shell/profile";
import { Brand } from "@/components/site/brand";
import { SearchField } from "@/components/site/search-field";
import { BRAND } from "@/lib/brand";
import { THEMES } from "@/lib/nav";

const display = Cinzel({ subsets: ["latin"], weight: ["400"], variable: "--font-ny-display", display: "swap" });
const text = EB_Garamond({ subsets: ["latin"], weight: ["400"], style: ["normal", "italic"], variable: "--font-ny-text", display: "swap" });
const byline = Josefin_Sans({ subsets: ["latin"], weight: ["600"], variable: "--font-ny-byline", display: "swap" });
const ui = Inter({ subsets: ["latin"], weight: ["500"], variable: "--font-ny-ui", display: "swap" });

const FOOTER: { title: string; links: { href: string; label: string }[] }[] = [
  { title: "Sections", links: [{ href: "/everything", label: "Everything" }, ...THEMES.map((t) => ({ href: `/t/${t.id}`, label: t.label }))] },
  {
    title: "More",
    links: [
      { href: "/trends", label: "Trends" },
      { href: "/terminology", label: "Terminology" },
      { href: "/how-we-score", label: "How we score" },
      { href: "/teams", label: "Teams" },
    ],
  },
  {
    title: "You",
    links: [
      { href: "/my-services", label: "My services" },
      { href: "/sign-in", label: "Sign in" },
      { href: "/about", label: "About" },
    ],
  },
];

export function HomeFrame({ status, children }: { status?: ReactNode; children: ReactNode }) {
  return (
    <div className={`${display.variable} ${text.variable} ${byline.variable} ${ui.variable} tny min-h-dvh`} data-slot="home-frame">
      <a href="#main" className="ny-ui sr-only z-50 bg-(--ny-ink) px-4 py-2 text-[12px] text-(--ny-bg) focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to the page
      </a>
      <header className="sticky top-0 z-30 border-b border-(--ny-rule) bg-(--ny-bg)" data-slot="top-bar">
        <div className="grid h-14 grid-cols-[1fr_auto_1fr] items-center gap-2 px-6 max-[359px]:px-3 lg:h-16 lg:px-8">
          <h1 className="sr-only">Home</h1>
          {/* on phones search sits at the left, where their menu button is */}
          <Link href="/search" aria-label="Search" title="Search" className="-ml-1.5 grid size-8 place-items-center justify-self-start md:invisible">
            <Search aria-hidden className="size-[18px]" strokeWidth={1.5} />
          </Link>
          <Brand className="justify-self-center lg:scale-[1.15]" />
          <nav aria-label="Account" className="ny-ui flex items-center gap-4 justify-self-end text-[12px] leading-[15px] text-(--ny-ink)">
            <Link href="/my-services" className="hover:underline max-lg:hidden">
              My services
            </Link>
            <Link href="/sign-in" className="hover:underline max-lg:hidden">
              Sign in
            </Link>
            <a href="#services" className="inline-flex h-[23px] items-center rounded-[3px] bg-(--ny-cta) px-2 text-[12px] whitespace-nowrap text-white max-[479px]:hidden" data-slot="masthead-cta">
              Choose services
            </a>
            <a href="#services" className="inline-flex h-[23px] items-center rounded-[3px] bg-(--ny-cta) px-2 text-[12px] whitespace-nowrap text-white max-[359px]:hidden min-[480px]:hidden">
              Choose
            </a>
            <div className="hidden md:block lg:ml-2">
              <SearchField />
            </div>
          </nav>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <footer className="mt-16 bg-(--ny-footer) text-white" data-slot="ny-footer">
        <div className="px-6 pt-12 pb-28 lg:px-16 lg:pb-12">
          {/* the mark's version for a dark ground */}
          {/* eslint-disable-next-line @next/next/no-img-element -- the site's own small SVG mark */}
          <div className="flex flex-col items-center border-b border-white/20 pb-8 text-center">
            <img src="/brand/logo-dark.svg" alt={BRAND.name} width={150} height={26} className="h-[30px] w-auto" />
            <p className="ny-text mt-2 text-[15px] leading-6 text-(--ny-footer-link)">{BRAND.tagline}</p>
          </div>
          <div className="mt-10 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-8 max-[359px]:grid-cols-[minmax(0,1fr)] sm:grid-cols-3 lg:grid-cols-4">
            {FOOTER.map((col) => (
              <div key={col.title}>
                <p className="ny-ui text-[14px] leading-6 text-white">{col.title}</p>
                <ul className="mt-2">
                  {col.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="ny-ui text-[14px] leading-6 text-(--ny-footer-link) hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="flex flex-col gap-4">
              <ThemeSwitch />
              <div className="ny-ui min-w-0 text-[12px] leading-5 text-(--ny-footer-link) [&_*]:text-(--ny-footer-link) [&_p]:flex-wrap">{status}</div>
            </div>
          </div>
        </div>
      </footer>
      <BottomTabBar current="home" menu={<PhoneMenu current="home" profile={<Profile current="home" />} />} />
    </div>
  );
}
