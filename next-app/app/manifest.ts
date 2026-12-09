import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "MM BAZAAR",
    short_name: "MM BAZAAR",
    description: "MM BAZAAR-এ ফ্যাশন, লাইফস্টাইল ও ঘরের প্রয়োজনীয় পণ্য অনলাইনে খুঁজুন এবং আপনার পছন্দের পণ্য অর্ডার করুন।",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAFAF8",
    theme_color: "#062F25",
    icons: [
      { src: "/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
