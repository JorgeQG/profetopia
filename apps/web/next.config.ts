import type { NextConfig } from "next";

// Fotos de los profesores: solo el bucket público provider-photos del proyecto Supabase.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  images: {
    remotePatterns: supabaseUrl ? [new URL(`${supabaseUrl}/storage/v1/object/public/provider-photos/**`)] : [],
  },
  partialPrefetching: true,
  // Los paquetes del monorepo se publican como TypeScript fuente.
  transpilePackages: ["@profetopia/shared"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
