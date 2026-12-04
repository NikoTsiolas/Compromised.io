// The picture for an incident with no photo and no logo (#23, the owner, 2026-12-02: "better
// images for when there is none"): a quiet geometric motif for its kind of event, drawn in hairline
// ink at low contrast behind the name. Four families, each a plain shape with a meaning a reader
// can learn: records (a breach, a claim, a supply-chain attack: a ruled ledger, a few records
// drawn out), blocks (ransomware, an attack: a grid of blocks, some locked solid), flaws (a flaw, its
// exploitation, a patch: a field of points, one ringed), and reading (research, commentary,
// announcements, law and policy: rings from one point, something looked into). Nothing in them
// may read as a loading skeleton: hairlines edge to edge, never rounded bars. Which records show,
// which blocks fill, which point is ringed and where the rings start come from the incident's id,
// so a tile is the same on every visit and two incidents side by side differ. No stock art, no
// gradients, no glow.
import { BookOpen, Bug, Crosshair, DatabaseZap, Download, Megaphone, PackageX, ServerCrash, ShieldX, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Family = "records" | "blocks" | "flaws" | "reading";

const FAMILY: Record<string, Family> = {
  breach: "records",
  attacker_claim: "blocks",
  supply_chain: "records",
  ransomware: "blocks",
  attack: "blocks",
  vulnerability: "flaws",
  exploitation: "flaws",
  patch_release: "flaws",
};

export function motifFamily(eventType: string | null | undefined): Family {
  return (eventType && FAMILY[eventType]) || "reading";
}

/** A small, stable number from the incident's id (FNV-1a). */
function seed(id: string): number {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** A stable pseudo-random sequence from the seed (mulberry32). */
function sequence(start: number) {
  let a = start;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function TypeMotif({ id, eventType, className }: { id: string; eventType?: string | null; className?: string }) {
  const family = motifFamily(eventType);
  const next = sequence(seed(id));
  return (
    <svg
      aria-hidden
      data-motif={family}
      viewBox="0 0 120 90"
      preserveAspectRatio="xMidYMid slice"
      className={cn("pointer-events-none absolute inset-0 size-full text-ink", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={0.5}
      strokeOpacity={0.16}
    >
      {family === "records" &&
        // a ledger ruled edge to edge, a few records drawn out of it
        Array.from({ length: 12 }, (_, i) => {
          const y = 4 + i * 7.5;
          const taken = next() < 0.3;
          const x = 6 + next() * 70;
          return (
            <g key={i}>
              <line x1={0} x2={120} y1={y} y2={y} />
              {taken && <line x1={x} x2={x + 10 + next() * 26} y1={y} y2={y} strokeOpacity={0.5} strokeWidth={1.4} />}
            </g>
          );
        })}
      {family === "blocks" &&
        Array.from({ length: 6 * 8 }, (_, i) => {
          const col = i % 8;
          const row = Math.floor(i / 8);
          const solid = next() < 0.18;
          return (
            <rect
              key={i}
              x={6 + col * 14}
              y={3 + row * 14}
              width={10}
              height={10}
              rx={1.5}
              fill="currentColor"
              fillOpacity={solid ? 0.1 : 0}
            />
          );
        })}
      {family === "flaws" &&
        (() => {
          const ring = Math.floor(next() * 9 * 7);
          return Array.from({ length: 9 * 7 }, (_, i) => {
            const cx = 12 + (i % 9) * 12;
            const cy = 9 + Math.floor(i / 9) * 12;
            return i === ring ? (
              <g key={i}>
                <circle cx={cx} cy={cy} r={1.4} fill="currentColor" fillOpacity={0.45} stroke="none" />
                <circle cx={cx} cy={cy} r={5} strokeOpacity={0.45} />
              </g>
            ) : (
              <circle key={i} cx={cx} cy={cy} r={1} fill="currentColor" fillOpacity={0.14} stroke="none" />
            );
          });
        })()}
      {family === "reading" &&
        // rings from one point, as a lens or a ripple: something looked into
        (() => {
          const cx = 20 + next() * 80;
          const cy = 15 + next() * 60;
          return Array.from({ length: 14 }, (_, i) => <circle key={i} cx={cx} cy={cy} r={6 + i * 7} strokeOpacity={0.11} />);
        })()}
    </svg>
  );
}

/* ── The mark (2026-12-03, round 4 audit) ──────────────────────────────────
   A tile with no logo carries one large mark for its kind of incident, drawn in white straight on
   the tile's solid ground (components/posts/post-picture.tsx), over the kind's plain name. One
   mark per kind a reader can learn, none of them a padlock (the owner's list of AI-looking
   things). TypeMotif above is kept for the sample preview only. */
const KIND_MARK: Record<string, LucideIcon> = {
  breach: DatabaseZap,
  attacker_claim: Megaphone,
  supply_chain: PackageX,
  ransomware: ServerCrash,
  attack: ShieldX,
  vulnerability: Bug,
  exploitation: Crosshair,
  patch_release: Download,
};

export function TypeMark({ eventType, size, className }: { eventType?: string | null; size: "large" | "small"; className?: string }) {
  const Icon = (eventType && KIND_MARK[eventType]) || BookOpen;
  return (
    <Icon
      aria-hidden
      data-motif={motifFamily(eventType)}
      className={cn("flex-none text-white", size === "large" ? "size-[26cqh] max-h-20 max-w-20" : "size-[34cqh] max-h-10 max-w-10", className)}
      strokeWidth={1.75}
    />
  );
}
