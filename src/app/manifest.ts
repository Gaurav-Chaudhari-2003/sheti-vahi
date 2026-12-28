import type { MetadataRoute } from "next";

export const dynamic = "force-static";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${base}/`,
    name: "शेती वही",
    short_name: "शेती वही",
    description: "प्रत्येक पिकाचा खर्च, दिवस आणि नफा-तोटा.",
    lang: "mr",
    start_url: `${base}/`,
    scope: `${base}/`,
    display: "standalone",
    background_color: "#17255a",
    theme_color: "#17255a",
    icons: [
      { src: `${base}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${base}/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${base}/icon-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
