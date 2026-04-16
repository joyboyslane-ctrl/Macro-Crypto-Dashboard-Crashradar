/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Port is set via npm scripts (-p 3001)
  // Old dashboard stays on localhost:3000
  // This dashboard runs on localhost:3001
};

module.exports = nextConfig;
