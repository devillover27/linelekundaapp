import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: __dirname,
  // Same origin for the browser, so the login cookie stays HttpOnly and SameSite=Strict.
  // In production Nginx sends /api straight to the backend.
  rewrites: async () => [
    { source: "/api/:path*", destination: `${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8100"}/api/:path*` },
  ],
};

export default config;
