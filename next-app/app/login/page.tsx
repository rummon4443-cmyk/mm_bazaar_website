import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";

export const metadata: Metadata = {
  title: "লগইন ও অ্যাকাউন্ট তৈরি",
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return <AuthForm />;
}
