import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  
  // Production optimizations
  compress: true,
  poweredByHeader: false,
  
  // Image optimization
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    formats: ['image/avif', 'image/webp'],
  },
  
  // Environment variables
  env: {
    NEXT_PUBLIC_ZIGCHAIN_RPC: process.env.NEXT_PUBLIC_ZIGCHAIN_RPC || 'https://zigchain-rpc.yourdomain.com',
    NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID: process.env.NEXT_PUBLIC_ZIGCHAIN_CHAIN_ID || 'zigchain-testnet-1',
    NEXT_PUBLIC_CONTRACT_ADDRESS: process.env.NEXT_PUBLIC_CONTRACT_ADDRESS,
    NEXT_PUBLIC_PLATFORM_OWNER: process.env.NEXT_PUBLIC_PLATFORM_OWNER || process.env.ADDRESS_PLATFORM_OWNER,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
  },
  
  // Experimental features for better performance
  experimental: {
    optimizePackageImports: ['@cosmjs/cosmwasm-stargate', '@cosmjs/proto-signing', 'lucide-react'],
  },
};

export default nextConfig;
