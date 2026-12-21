import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Xetalabs HRMS Field",
  manifest: "/field.webmanifest",
  appleWebApp: { capable: true, title: "Xeta Field", statusBarStyle: "black" },
  icons: { apple: "/icon-180.png" },
};

export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export default function FieldLayout({ children }: { children: React.ReactNode }) {
  return children;
}
