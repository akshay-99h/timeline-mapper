import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy",
  description: "Roamline processes location files locally. Map providers receive tile requests for areas shown in the app.",
  alternates: { canonical: "/privacy" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
