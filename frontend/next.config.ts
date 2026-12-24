import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const origin = (url: string | undefined, fallback: string) => new URL(url || fallback).origin;
const api      = origin(process.env.NEXT_PUBLIC_API_URL, "http://localhost:4000");
const supabase = origin(process.env.NEXT_PUBLIC_SUPABASE_URL, "http://localhost:54321");

// Pages may only talk to our own API and Supabase, so even a script that got in couldn't post the
// journal key anywhere else. Inline scripts stay allowed: a nonce would make every page render per
// request, and the theme script plus Next's own bootstrapping are inline.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`, // React's dev tooling uses eval
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${api} ${supabase}${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options",  value: "nosniff" },
        { key: "X-Frame-Options",         value: "DENY" },
        { key: "Referrer-Policy",         value: "strict-origin-when-cross-origin" },
        // The microphone is for on-device journal dictation.
        { key: "Permissions-Policy",      value: "camera=(), geolocation=(), microphone=(self)" },
      ],
    }];
  },
};

export default nextConfig;
