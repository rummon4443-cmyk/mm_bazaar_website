import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/cart/CartProvider";
import { WishlistProvider } from "@/components/wishlist/WishlistProvider";
import { ServiceWorkerRegister } from "@/components/storefront/ServiceWorkerRegister";

export const metadata: Metadata = {
  metadataBase: new URL("https://mm-bazaar.web.app"),
  title: {
    default: "MM BAZAAR | বাংলাদেশের অনলাইন শপ",
    template: "%s | MM BAZAAR",
  },
  description:
    "MM BAZAAR বাংলাদেশের অনলাইন শপ। ফ্যাশন, লাইফস্টাইল, ইলেকট্রনিক্স ও ঘরের প্রয়োজনীয় পণ্য অনলাইনে খুঁজুন।",
  applicationName: "MM BAZAAR",
  icons: {
    icon: [{ url: "/pwa-192x192.png", sizes: "192x192", type: "image/png" }],
    apple: "/apple-touch-icon.png",
  },
  alternates: {
    canonical: "/",
  },
};

export const viewport: Viewport = {
  themeColor: "#062f25",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn">
      <body><ServiceWorkerRegister /><WishlistProvider><CartProvider>{children}</CartProvider></WishlistProvider></body>
    </html>
  );
}
