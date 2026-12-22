/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  webpack: (config, { dev }) => {
    if (dev) {
      // Prevent OneDrive file-locking from corrupting .next/server/vendor-chunks/*.js
      config.cache = false;
    }
    return config;
  },
};

export default nextConfig;
