import type { NextConfig } from "next";
import path from "path";

/** @type {import('next').NextConfig} */
const nextConfig: NextConfig = {
  // Standard Next.js configuration
  reactStrictMode: true,
  // Keep the default output directory
  distDir: '.next',
  // Add webpack configuration for path aliases
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@app': path.resolve(__dirname, './src/app')
    };
    return config;
  }
};

export default nextConfig;
