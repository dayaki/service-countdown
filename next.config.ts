import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The "N" badge Next.js shows in dev mode would sit in the corner of the
  // projected screen during a rehearsal. Production builds never show it.
  devIndicators: false,
};

export default nextConfig;
