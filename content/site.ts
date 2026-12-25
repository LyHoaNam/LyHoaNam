const configured = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);

// Undefined until a real domain is configured, so no canonical or sitemap URL can point at localhost.
export const siteUrl = configured ? configured.replace(/\/+$/, "") : undefined;
export const metadataBase = new URL(siteUrl ?? "http://localhost:3000");

export const siteTitle = "Ly Hoa Nam — Senior Engineer · Full-stack & AI";
export const siteDescription =
  "Ly Hoa Nam is a full-stack and AI engineer in Ho Chi Minh City with 7+ years in IT: Go backends, React and Next.js apps, AI agent evals and MCP tools.";
export const shareImageAlt = "Ly Hoa Nam as a 3D cartoon with glasses, working on a laptop, with the logos of Claude, TypeScript, Go, Next.js, n8n, Vue, SQL and React.";
