// Where the organisation is based, beside the picture (v1 layouts, #29): the dot globe facing the
// country the API states for it, the point marked in the verdict's colour, the place named in
// text. Only a stated country, never a guess, an attacker's location or a line between places.
// With no country, or one with no point on our map, nothing is drawn.
import { DotGlobe } from "@/components/bencho-pro/dot-globe";
import type { VerdictLevel } from "@/lib/api";
import { COUNTRY_POINTS } from "@/lib/country-points";
import { cn } from "@/lib/utils";

export function PlaceGlobe({
  country,
  organisation,
  level,
  size = 168,
  className,
}: {
  country: { code: string; name: string } | null | undefined;
  organisation: string | null | undefined;
  level?: VerdictLevel | null;
  size?: number;
  className?: string;
}) {
  const point = country ? COUNTRY_POINTS[country.code] : undefined;
  if (!country || !point) return null;
  const who = organisation ? `, where ${organisation} is based` : "";
  return (
    <figure className={cn("place-globe flex items-center gap-4", className)} data-level={level ?? undefined} data-slot="place">
      <DotGlobe lat={point[0]} lon={point[1]} size={size} label={`Globe showing ${country.name}${who}`} />
      <figcaption className="min-w-0 text-[14px] leading-5 text-ink-2">
        <span className="block text-[12px] leading-4 text-ink-3">Based in</span>
        <span className="font-bold text-ink">{country.name}</span>
        {organisation && <span className="block text-[13px] leading-[18px] text-ink-3">{organisation}</span>}
      </figcaption>
    </figure>
  );
}
