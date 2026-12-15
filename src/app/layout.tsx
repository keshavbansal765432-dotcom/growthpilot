import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GrowthPilot — AI growth autopilot",
  description:
    "Explainable lead scoring, a cited growth plan, and real publishing in one growth platform for any size business.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
