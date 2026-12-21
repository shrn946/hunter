import { ImageResponse } from "next/og";

/** The tab icon of every demo page: a green "C". */
export function GET() {
  return new ImageResponse(
    (
      <div style={{ fontSize: 24, background: "#16a34a", width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "white", borderRadius: "20%", fontWeight: 900 }}>
        C
      </div>
    ),
    { width: 32, height: 32 },
  );
}
