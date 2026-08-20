/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: [
    '@formmemory/types',
    '@formmemory/validation',
    '@formmemory/shared',
  ],
  webpack: (config) => {
    // Required for pdfjs-dist in Next.js / Vercel
    config.resolve.alias.canvas = false;
    config.resolve.alias.encoding = false;
    return config;
  },
};

module.exports = nextConfig;