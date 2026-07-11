import type { NextConfig } from "next";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  turbopack: {
    root: projectRoot,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/api/rpc/:path*",
        destination: "https://rpc.zigscan.net/:path*",
      },
      {
        source: "/api/rest/:path*",
        destination: "https://rest.zigchain-testnet-1.zigchain.org/:path*",
      },
    ];
  },
  env: {
    NEXT_PUBLIC_ZIGCHAIN_RPC:
      process.env.NEXT_PUBLIC_ZIGCHAIN_RPC || "/api/rpc", // Use proxy
    NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID:
      process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID || "zig-test-2",
    NEXT_PUBLIC_CONTRACT_ADDRESS: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS,
    NEXT_PUBLIC_PLATFORM_OWNER:
      process.env.NEXT_PUBLIC_PLATFORM_OWNER ||
      process.env.ADDRESS_PLATFORM_OWNER,
    NEXT_PUBLIC_TREX_FACTORY:
      process.env.NEXT_PUBLIC_TREX_FACTORY ||
      process.env.NEXT_PUBLIC_FACTORY_ADDRESS,
    NEXT_PUBLIC_KYC_ISSUER:
      process.env.NEXT_PUBLIC_KYC_ISSUER || process.env.ADDRESS_KYC_ISSUER,
    NEXT_PUBLIC_IRS_ADDRESS: process.env.NEXT_PUBLIC_IRS_ADDRESS,
    NEXT_PUBLIC_SITE_URL:
      process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  },
};

export default nextConfig;
