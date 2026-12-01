import type { Metadata } from "next";
import "@/styles/admin.css";

export const metadata: Metadata = {
  title: "SmartQR Attendance - Admin Panel",
  description: "Administrative Console for QR Attendance & Geo-Fencing",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
          crossOrigin=""
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

