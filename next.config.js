/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['pdf-parse'],
  
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals.push({
        'pdf-parse': 'commonjs pdf-parse',
      });
    }
    config.resolve.alias.canvas = false;
    return config;
  },

  // Disable ESLint during builds (optional, speeds up deployment)
  eslint: {
    ignoreDuringBuilds: true,
  },

  // Disable TypeScript errors during builds (optional)
  typescript: {
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;
