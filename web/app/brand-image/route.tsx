// The first page's social image (#18), from the same source as the header's logo slot
// (lib/brand.ts): the brand and the tagline on white. Never a publisher's photo, and only the
// first page uses it: event pages keep no share image (#11). The owner's lockup leads, as drawn.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { BRAND } from "@/lib/brand";

const size = { width: 1200, height: 630 };

export async function GET() {
  const logo = `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public", BRAND.logo.light))).toString("base64")}`;
  const w = 760;
  const h = Math.round((w * BRAND.logo.height) / BRAND.logo.width);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 96,
          background: "#ffffff",
          color: "#111111",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not the page */}
        <img src={logo} width={w} height={h} alt={BRAND.name} />
        <div style={{ marginTop: 40, fontSize: 44, color: "#3a3a38" }}>{BRAND.tagline}</div>
      </div>
    ),
    size,
  );
}
