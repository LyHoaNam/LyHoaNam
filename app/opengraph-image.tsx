import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { profile } from "@/content/portfolio";
import { shareImageAlt } from "@/content/site";

export const alt = shareImageAlt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Rendered once at build time; also used as the Twitter image.
export default async function OpenGraphImage() {
  const [font, character] = await Promise.all([
    readFile(join(process.cwd(), "public/fonts/BeVietnamPro-Black.ttf")),
    readFile(join(process.cwd(), "app/og-character.png")),
  ]);
  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", color: "#2d3c59", background: "#faf9ee", fontFamily: "Be Vietnam Pro" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 600, paddingLeft: 64 }}>
        <div style={{ display: "flex", color: "#b03a4b", fontSize: 28 }}>{profile.role}</div>
        <div style={{ display: "flex", flexWrap: "wrap", marginTop: 14, fontSize: 136, lineHeight: 0.9, letterSpacing: -7 }}>{profile.name.toUpperCase()}</div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 28, lineHeight: 1.35, textWrap: "balance" }}>{profile.promise}</div>
      </div>
      <img src={`data:image/png;base64,${character.toString("base64")}`} width={600} height={620} alt="" style={{ marginTop: 5 }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, display: "flex", width: "100%", height: 14, background: "#2d3c59" }} />
    </div>,
    { ...size, fonts: [{ name: "Be Vietnam Pro", data: font, weight: 900 }] },
  );
}
