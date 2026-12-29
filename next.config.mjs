/** @type {import('next').NextConfig} */
const nextConfig = {
  assetPrefix: "/incidents-static",
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/incidents-static/_next/:path+",
          destination: "/_next/:path+",
        },
      ],
    };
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
