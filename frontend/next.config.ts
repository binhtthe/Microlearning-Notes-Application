import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
};

export default nextConfig;

// next.config.js
const { i18n } = require('./next-i18next.config');

module.exports = {
  i18n,
  // các config khác nếu có
};
