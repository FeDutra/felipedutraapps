import type { NextConfig } from "next";

  // A private worktree may replace its dependency symlink during an editor install.
  // Resolve every Firebase import to this tree, never the dev runner's cached tree.
const pinDevelopmentFirebase: NonNullable<NextConfig["webpack"]> = (config) => {
    // Evidence is written while a review is running. Watching it creates a
    // log -> HMR -> browser log feedback loop and resets the human's editor.
    const ignored = config.watchOptions?.ignored;
    const evidence = /[\\/](?:proof|reports|logs|\.preview-private)[\\/]/;
    config.watchOptions = {
      ...config.watchOptions,
      ignored: ignored instanceof RegExp
        ? new RegExp(ignored.source + '|' + evidence.source, ignored.flags)
        : [...(Array.isArray(ignored) ? ignored : ignored ? [ignored] : []), '**/proof/**', '**/reports/**', '**/logs/**', '**/.preview-private/**'],
    };
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...config.resolve.alias,
      firebase: require('node:path').resolve(process.cwd(), 'node_modules/firebase'),
      '@firebase': require('node:path').resolve(process.cwd(), 'node_modules/@firebase'),
    };
    return config;
};

const nextConfig: NextConfig = {
  devIndicators: false,
  ...(process.env.NODE_ENV === "development" ? {webpack: pinDevelopmentFirebase} : {}),
  ...(process.env.PULSO_PREVIEW_ORIGIN ? { allowedDevOrigins: [process.env.PULSO_PREVIEW_ORIGIN] } : {}),
  output: 'export',
  trailingSlash: true,
  env: {
    NEXT_PUBLIC_PULSO_BUILD_REVISION:
      process.env.PULSO_BUILD_REVISION || process.env.GITHUB_SHA || 'local',
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
