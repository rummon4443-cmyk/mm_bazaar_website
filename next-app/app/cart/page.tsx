import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = {
  title: "শপিং কার্ট",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return <CartView />;
}
