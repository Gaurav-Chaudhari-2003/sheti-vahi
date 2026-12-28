import type { Metadata, Viewport } from "next";
import { Anek_Devanagari } from "next/font/google";
import { AppBoot } from "@/components/app-boot";
import "./globals.css";

const anek = Anek_Devanagari({ subsets: ["devanagari", "latin"], variable: "--font-anek" });

export const metadata: Metadata = {
  title: "शेती वही",
  description: "प्रत्येक पिकाचा खर्च, दिवस आणि नफा-तोटा फोनवर. नेटवर्कशिवाय चालते.",
  applicationName: "शेती वही",
  appleWebApp: { capable: true, title: "शेती वही" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#17255a", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mr" className={anek.variable}>
      <body>
        <AppBoot />
        <div className="app">{children}</div>
      </body>
    </html>
  );
}
