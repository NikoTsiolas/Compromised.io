// The share card for one incident (the Home prototype, 2026-12-03; the owner's grilling: a card
// per incident with the brand tile, the verdict and three things to do, made to look good in a
// group chat, that never shows which services the sender uses). A PNG drawn on our server from
// the incident's own public record: nothing about the reader is read, sent or shown. Only the
// brand's Simple Icons mark is drawn (never a hotlinked logo: our server fetches nothing from a
// brand or a publisher); without one, the organisation's name stands on the tile.
//
// Not used as the incident page's link preview: event pages keep no share image (#11) until the
// owner decides otherwise. Readers save or send it from the Share sheet on Home.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { getEvent, isNote, type VerdictLevel } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { resolveLogo } from "@/lib/logos";

const size = { width: 1200, height: 630 };
// the owner's scheme (2026-12-03): black, #3D0000, #950101 and red, with white and greys; the
// verdict told apart by its word and its chip's shape, not by hue alone
const ACTION = "#950101";
const LABEL: Record<VerdictLevel, string> = {
  act_now: "Act now",
  worth_checking: "Worth checking",
  no_action: "No action needed",
  not_enough_known: "Not enough known yet",
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,12}$/.test(id)) return new Response("Not found", { status: 404 });
  const event = await getEvent(id).catch(() => null);
  if (!event) return new Response("Not found", { status: 404 });

  const org = event.affected_organization && event.affected_organization !== "unknown" ? event.affected_organization : null;
  const mark = resolveLogo(event.logo_key, null, org)?.path ?? null;
  const level = event.verdict?.level ?? null;
  const asks = level === "act_now" || level === "worth_checking";
  const words = event.plain_summary ?? event.headline ?? event.title;
  const steps = (event.guidance?.steps ?? []).filter((s) => !isNote(s)).slice(0, 3).map((s) => s.title);
  const logo = `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public", BRAND.logo.light))).toString("base64")}`;
  const lw = 200;
  const lh = Math.round((lw * BRAND.logo.height) / BRAND.logo.width);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#ffffff", color: "#000000", fontFamily: "sans-serif" }}>
        <div style={{ width: 400, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 48, background: "#000000", color: "#ffffff" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            {mark ? (
              <svg viewBox="0 0 24 24" width={120} height={120} fill="#ffffff">
                <path d={mark} />
              </svg>
            ) : null}
            <div style={{ fontSize: org && org.length > 18 ? 40 : 52, fontWeight: 700, lineHeight: 1.1 }}>{org ?? "An incident"}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontSize: 22, opacity: 0.85 }}>For its customers in general</div>
            <div style={{ display: "flex", alignSelf: "flex-start", padding: "10px 20px", borderRadius: 999, background: asks && level === "act_now" ? ACTION : "#000000", color: "#ffffff", border: `3px solid ${asks ? (level === "act_now" ? ACTION : "#ff0000") : "#ffffff"}`, fontSize: 30, fontWeight: 700 }}>
              {level ? LABEL[level] : "Not yet assessed"}
            </div>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "48px 56px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
            <div style={{ fontSize: words.length > 140 ? 30 : 36, fontWeight: 700, lineHeight: 1.25 }}>{words.length > 220 ? `${words.slice(0, 217)}…` : words}</div>
            {steps.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ fontSize: 22, fontWeight: 700, color: "#333333" }}>{steps.length === 1 ? "One thing to do" : `${steps.length === 2 ? "Two" : "Three"} things to do`}</div>
                {steps.map((s, i) => (
                  <div key={i} style={{ display: "flex", gap: 16, fontSize: 25, lineHeight: 1.3 }}>
                    <div style={{ width: 36, height: 36, flex: "none", borderRadius: 10, background: "#000000", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, fontWeight: 700 }}>{i + 1}</div>
                    <div style={{ display: "flex", flex: 1 }}>{s}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not the page */}
          <img src={logo} width={lw} height={lh} alt={BRAND.name} />
        </div>
      </div>
    ),
    { ...size, headers: { "Cache-Control": "public, max-age=300" } },
  );
}
