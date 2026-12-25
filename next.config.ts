import type { NextConfig } from "next";

const securityHeaders = [
  // Stops other sites from showing the app in a frame and tricking clicks.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app uses none of these, so no script may ask for them either.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  // For a year, always use HTTPS for this address. Browsers ignore it on plain
  // HTTP, so it changes nothing on your own computer.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

// An API answer or a downloaded file is never a page: it may load and run nothing.
const apiHeaders = [
  {
    key: "Content-Security-Policy",
    value: "default-src 'none'; frame-ancestors 'none'",
  },
];

const nextConfig: NextConfig = {
  // Builds a small server with only the files it needs, for the Docker image.
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // Next.js keeps the body of a request to a page in memory for src/proxy.ts,
    // up to 10 MB unless told otherwise. Pages take none; only the APIs do.
    proxyClientMaxBodySize: "64kb",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Pages get theirs in src/proxy.ts.
      { source: "/api/:path*", headers: apiHeaders },
    ];
  },
};

export default nextConfig;
