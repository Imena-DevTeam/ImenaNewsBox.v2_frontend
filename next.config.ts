import type { NextConfig } from "next";

/** A week fresh, then served stale for a month while it refreshes behind you. */
const ASSET_CACHE = "public, max-age=604800, stale-while-revalidate=2592000";

/* Sent with every response.

   The policy only says who may frame a page, where a form may post, and
   what <base> and plugins may do. It does not restrict scripts or styles:
   Next's hydration scripts are inline, so a script-src without nonces
   breaks every page, and nonces need middleware on every request, which
   would stop the public pages being prerendered. That is a separate
   decision.

   'self', not 'none', for framing: the document viewer shows a resource
   PDF in an <iframe> from this site. */
const SECURITY_HEADERS = [
  {
    key: "Content-Security-Policy",
    value: [
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
  // For browsers that predate frame-ancestors.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,

  /* No `X-Powered-By: Next.js` on every answer: it tells nobody anything
     they need. */
  poweredByHeader: false,

  /* This folder, said outright. Next otherwise takes the nearest lockfile
     above it for the workspace root, and a pnpm-lock.yaml in the home folder
     made it watch the whole of it: compiles slow enough for the Playwright
     suite to time out. */
  turbopack: { root: process.cwd() },

  experimental: {
    /* How long the client router may reuse a page it has already fetched
       before going back to the server. The public pages are prerendered,
       so holding them makes going back and forth through the site
       immediate.

       The member pages are rendered per request from the backend
       (`(member)/layout.tsx` is force-dynamic), so their figure stays
       short, and every server action revalidates what it changed. */
    staleTimes: { static: 600, dynamic: 30 },

    /* Photographs and documents go through server actions, whose body is
       1 MB by default. Each is refused above 4 MB before it is sent, and on
       Vercel a request carries at most 4.5 MB whatever this says. */
    serverActions: { bodySizeLimit: "4.5mb" },
  },

  images: {
    /* Optimised output is content-addressed, so it can be held for a long
       time. The default is 60 seconds, which has every visitor re-optimising
       the same photographs. */
    minimumCacheTTL: 31536000,

    // Add the media/CDN hosts the backend serves images from.
    remotePatterns: [
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "cdn.21st.dev" },
      { protocol: "https", hostname: "cdn.sanity.io" },
    ],
  },

  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        /* Files under public/ are the one thing Next cannot fingerprint, so
           without a rule the browser revalidates every photograph on every
           navigation. Build output under /_next/static already carries an
           immutable hash and needs nothing here. */
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: ASSET_CACHE }],
      },
      {
        source: "/icons/:path*",
        headers: [{ key: "Cache-Control", value: ASSET_CACHE }],
      },
      {
        source: "/videos/:path*",
        headers: [{ key: "Cache-Control", value: ASSET_CACHE }],
      },
    ];
  },
};

export default nextConfig;
