import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Autenticação por sessão e RLS requerem renderização dinâmica por requisição */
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
