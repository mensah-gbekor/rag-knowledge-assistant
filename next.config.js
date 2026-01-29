/** @type {import('next').NextConfig} */
const nextConfig = {
  // Use Webpack instead of Turbopack for pdf-parse compatibility
  turbopack: {},
  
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

  // Disable TypeScript errors during builds
  typescript: {
    ignoreBuildErrors: true,
  },
};

module.exports = nextConfig;
