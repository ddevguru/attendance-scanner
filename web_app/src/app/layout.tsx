import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: "SmartQR Attendance - User Portal",
  description: "QR-Based Smart Attendance & Geo-Fencing User Application",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="appShell">{children}</div>
      </body>
    </html>
  );
}

