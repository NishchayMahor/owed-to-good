import { ImageResponse } from "next/og";

export const alt =
  "Owed to Good: $16.9M matched to 6,900+ California nonprofits. Free. Official records. Not affiliated with the State.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The social preview. Its figures are fixed text, rounded so a small weekly change keeps them true. */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: 80,
          background: "#101713",
          color: "#faf8f4",
        }}
      >
        <div style={{ display: "flex", fontSize: 44, color: "#8fd0ad" }}>Owed to Good</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 200, lineHeight: 1 }}>$16.9M</div>
          <div style={{ display: "flex", fontSize: 52, marginTop: 24 }}>
            matched to 6,900+ California nonprofits
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: "#b9c4bd" }}>
          Free. Official records. Not affiliated with the State.
        </div>
      </div>
    ),
    size,
  );
}
