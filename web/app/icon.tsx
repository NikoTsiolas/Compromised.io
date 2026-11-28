// The favicon (#18), from the same source as the header's logo slot (lib/brand.ts): the owner's
// mark once it is set there, until then the wordmark's first letter, ink on white. Do not design
// a logo here.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { ImageResponse } from "next/og";

import { BRAND } from "@/lib/brand";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const mark = BRAND.mark
    ? `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public", BRAND.mark.src))).toString("base64")}`
    : null;
  return new ImageResponse(
    mark ? (
       
      <img src={mark} width={64} height={64} alt="" />
    ) : (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#111111",
          color: "#ffffff",
          fontSize: 44,
          fontWeight: 700,
          borderRadius: 14,
        }}
      >
        {BRAND.name[0]}
      </div>
    ),
    size,
  );
}
