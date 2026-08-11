/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Transpile shared packages from the monorepo
  transpilePackages: ['@formmemory/types', '@formmemory/shared', '@formmemory/validation'],
};

module.exports = nextConfig;