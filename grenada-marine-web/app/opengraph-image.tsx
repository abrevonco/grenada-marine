import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { site } from "@/content/site";

/*
 * Social share card, rendered once at build time. Photo and fonts live in
 * assets/og/ because next/og cannot decode WebP or WOFF2.
 */
export const alt =
  "Grenada Marine — boatyard at St. David's Harbour, Grenada. A yacht lifted in the 70-ton Travelift.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const asset = (file: string) => readFile(join(process.cwd(), "assets/og", file));

const [manrope, plexMono, photo] = await Promise.all([
  asset("manrope-600.woff"),
  asset("plex-mono-500.woff"),
  asset("travelift.jpg"),
]);
const photoSrc = `data:image/jpeg;base64,${photo.toString("base64")}`;

export default function OpenGraphImage() {

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#102d46" }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 540,
          padding: "56px 40px 48px 56px",
          color: "#f6f5f0",
        }}
      >
        <div
          style={{
            display: "flex",
            fontFamily: "Plex Mono",
            fontSize: 17,
            letterSpacing: 2.5,
            color: "#d5a75c",
          }}
        >
          ST. DAVID&apos;S HARBOUR · GRENADA
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ width: 56, height: 3, background: "#d5a75c", marginBottom: 28 }} />
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontFamily: "Manrope",
              fontSize: 54,
              lineHeight: 1.04,
              letterSpacing: -2,
            }}
          >
            <span>Your vessel.</span>
            <span>In capable hands.</span>
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 26,
              fontFamily: "Manrope",
              fontSize: 22,
              lineHeight: 1.4,
              color: "rgba(246,245,240,0.78)",
            }}
          >
            Haul-out, storage and in-house trades.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            borderTop: "1px solid rgba(246,245,240,0.2)",
            paddingTop: 20,
          }}
        >
          <span style={{ fontFamily: "Manrope", fontSize: 26, letterSpacing: -0.5, whiteSpace: "nowrap" }}>
            Grenada Marine
          </span>
          <span
            style={{
              fontFamily: "Plex Mono",
              fontSize: 14,
              whiteSpace: "nowrap",
              color: "rgba(246,245,240,0.65)",
            }}
          >
            {site.coordinates.display}
          </span>
        </div>
      </div>

      <div style={{ display: "flex", position: "relative", width: 660, height: 630 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og renders plain img */}
        <img src={photoSrc} width={660} height={630} alt="" style={{ objectFit: "cover" }} />
        <div
          style={{
            display: "flex",
            position: "absolute",
            right: 20,
            bottom: 16,
            fontFamily: "Plex Mono",
            fontSize: 12,
            color: "rgba(255,255,255,0.8)",
          }}
        >
          Photo © Samira Sab—
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Manrope", data: manrope, weight: 600, style: "normal" },
        { name: "Plex Mono", data: plexMono, weight: 500, style: "normal" },
      ],
    },
  );
}
