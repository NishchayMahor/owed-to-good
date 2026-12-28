import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Owed to Good",
  description: "Matching California nonprofits to unclaimed property held by the State Controller.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
