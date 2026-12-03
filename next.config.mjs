/** @type {import('next').NextConfig} */
const nextConfig = {
  // No usar output: 'export' — los datos se sirven con route handlers.
  reactStrictMode: true,
  // Evitar que `next dev`/`next build` modifiquen el AGENTS.md del proyecto.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
