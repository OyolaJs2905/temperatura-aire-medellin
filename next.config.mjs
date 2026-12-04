/** @type {import('next').NextConfig} */
const nextConfig = {
  // No usar output: 'export' — los datos se sirven con route handlers.
  reactStrictMode: true,
  // Los route handlers leen los JSON de data/ con fs en tiempo de ejecución.
  // En Vercel (funciones serverless) esos archivos no se incluyen a menos que
  // se declaren aquí, o las rutas responderían 503 en producción.
  outputFileTracingIncludes: {
    "/api/**": ["./data/generated/**", "./data/backup/**"],
  },
  // Permite que `next dev` acepte peticiones desde el túnel (Cloudflare) y desde
  // la IP de la red local. Sin esto, Next responde "Unauthorized" (que el túnel
  // reporta como 403) a cualquier host que no sea localhost.
  allowedDevOrigins: [
    "*.trycloudflare.com",
    "*.loca.lt",
    "192.168.1.1",
  ],
  // Evitar que `next dev`/`next build` modifiquen el AGENTS.md del proyecto.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

export default nextConfig;
